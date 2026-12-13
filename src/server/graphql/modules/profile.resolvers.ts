import { z } from "zod";
import { CORE_VALUE_LABEL, LIFESTYLE_FIELDS, MAX_INTERESTS_PER_TOPIC, PROFILE_PROMPTS, type Intention } from "@/lib/constants";
import {
  discoveryPreferencesSchema,
  energyLevelsSchema,
  intentionSchema,
  profileUpdateSchema,
  promptAnswerSchema,
} from "@/lib/validation";
import type { Queryable } from "@/server/db";
import { ACHIEVEMENTS } from "@/server/domain/achievements";
import {
  ARCHETYPES,
  computeLoveDna,
  DIMENSIONS,
  type Archetype,
  type LoveDnaAnswer as DnaAnswer,
  type LoveDnaQuestion as DnaQuestion,
} from "@/server/domain/loveDna";
import { screenText } from "@/server/domain/moderation";
import { toIsoDate } from "@/server/domain/streaks";
import { selectDailyQuestions, VIBE_COOLDOWN_DAYS } from "@/server/domain/vibeCheck";
import { audit, notify, publishNotificationsSince } from "@/server/services/activityLog";
import { mapStreak, recordStreak } from "@/server/services/engagement";
import { avatarSeedFor, confirmUpload, createUploadTarget, deleteMedia, mediaUrl } from "@/server/services/storage";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { badInput, guard, notFound } from "../errors";
import type { LoveDnaResult, Resolvers, UpdateProfileInput } from "../generated/resolvers-types";
import type { LoveDnaResultModel, ProfileModel } from "../models";
import { PROFILE_COLUMNS } from "../models";
import { enforce } from "../rateLimit";
import { assertUuid, parseInput, relativeActivity } from "../util";
import { mapPreference, mapPrivacy, PRIVACY_COLUMNS } from "./shared";

const DIMENSION_LABEL: Record<string, string> = {
  ROMANCE: "Romance",
  ADVENTURE: "Adventure",
  INTENTION: "Intentionality",
  SOCIAL: "Social energy",
  CALM: "Calm & comfort",
  FREEDOM: "Independence",
  DEPTH: "Deep conversation",
};

const POSE_HINTS = [
  "Hold up two fingers next to your face",
  "Touch your ear with your left hand",
  "Give a thumbs up next to your chin",
  "Cover one eye with your hand",
];

const PROFILE_FIELD_COLUMNS: Record<keyof z.infer<typeof profileUpdateSchema>, string> = {
  displayName: "display_name",
  bio: "bio",
  gender: "gender",
  genderLabel: "gender_label",
  pronouns: "pronouns",
  city: "city",
  region: "region",
  countryCode: "country_code",
  occupation: "occupation",
  education: "education",
  communicationStyle: "communication_style",
  loveLanguages: "love_languages",
  coreValues: "core_values",
  favouriteActivities: "favourite_activities",
  lifestyle: "lifestyle",
  datingEnabled: "dating_enabled",
  friendshipEnabled: "friendship_enabled",
};

function normaliseProfileInput(input: UpdateProfileInput) {
  const raw: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) if (v !== undefined) raw[k] = v;
  if (Array.isArray(input.lifestyle)) {
    const allowed = Object.keys(LIFESTYLE_FIELDS);
    raw.lifestyle = Object.fromEntries(input.lifestyle.filter((e) => allowed.includes(e.key)).map((e) => [e.key, e.value]));
  }
  if (Array.isArray(input.coreValues)) raw.coreValues = input.coreValues.filter((v) => v in CORE_VALUE_LABEL);
  const values = parseInput(profileUpdateSchema, raw);
  if (values.bio) {
    const screen = screenText(values.bio);
    if (screen.verdict === "BLOCK") throw badInput("Your bio looks like spam. Please remove repeated links or contact details.");
  }
  return values;
}

async function applyProfileUpdate(q: Queryable, userId: string, values: z.infer<typeof profileUpdateSchema>) {
  const sets: string[] = [];
  const params: unknown[] = [userId];
  for (const [key, column] of Object.entries(PROFILE_FIELD_COLUMNS) as [keyof typeof PROFILE_FIELD_COLUMNS, string][]) {
    const value = values[key];
    if (value === undefined) continue;
    params.push(column === "lifestyle" ? JSON.stringify(value) : value);
    const cast = column === "lifestyle" ? "::jsonb" : ["love_languages", "core_values", "favourite_activities"].includes(column) ? "::text[]" : "";
    sets.push(`${column} = $${params.length}${cast}`);
  }
  if (sets.length === 0) return;
  await q.query(`update public.profiles set ${sets.join(", ")} where user_id = $1`, params);
  // Keep current_mode consistent with the modes that are switched on.
  await q.query(
    `update public.profiles set current_mode = case
        when dating_enabled and friendship_enabled then current_mode
        when dating_enabled then 'DATING' when friendship_enabled then 'FRIENDSHIP' else current_mode end
     where user_id = $1`,
    [userId],
  );
}

async function replaceIntentions(q: Queryable, userId: string, intentions: Intention[], energy: number[]) {
  await q.query(`delete from public.dating_intentions where user_id = $1`, [userId]);
  for (const i of new Set(intentions)) await q.query(`insert into public.dating_intentions (user_id, intention) values ($1, $2)`, [userId, i]);
  await q.query(`update public.profiles set energy_levels = $2::smallint[] where user_id = $1`, [userId, [...new Set(energy)].sort((a, b) => a - b)]);
}

async function replaceInterests(q: Queryable, userId: string, interestIds: string[]) {
  const ids = [...new Set(interestIds.map((id) => assertUuid(id, "interest")))];
  const crowded = await q.one<{ category: string }>(
    `select category from public.interests where id = any($1::uuid[]) group by category having count(*) > $2 limit 1`,
    [ids, MAX_INTERESTS_PER_TOPIC],
  );
  if (crowded) throw badInput(`Pick up to ${MAX_INTERESTS_PER_TOPIC} in each topic (${crowded.category} has more).`);
  await q.query(`delete from public.user_interests where user_id = $1`, [userId]);
  if (ids.length) {
    await q.query(
      `insert into public.user_interests (user_id, interest_id) select $1, id from public.interests where id = any($2::uuid[])`,
      [userId, ids],
    );
  }
}

async function replacePrompts(q: Queryable, userId: string, prompts: { key: string; answer: string }[]) {
  // Every prompt in the catalogue may be answered, once each.
  if (prompts.length > PROFILE_PROMPTS.length) throw badInput("Answer each prompt only once.");
  const parsed = prompts.map((p) => parseInput(promptAnswerSchema, p)).filter((p) => PROFILE_PROMPTS.some((t) => t.key === p.key));
  const valid = [...new Map(parsed.map((p) => [p.key, p])).values()];
  for (const p of valid) {
    if (screenText(p.answer).verdict === "BLOCK") throw badInput("One of your prompt answers looks like spam.");
  }
  await q.query(`delete from public.profile_prompts where user_id = $1`, [userId]);
  for (const [i, p] of valid.entries()) {
    await q.query(`insert into public.profile_prompts (user_id, prompt_key, answer, position) values ($1, $2, $3, $4)`, [userId, p.key, p.answer, i]);
  }
}

async function upsertPreferences(q: Queryable, userId: string, input: unknown) {
  const p = parseInput(discoveryPreferencesSchema, input);
  await q.query(
    `insert into public.user_preferences (user_id, mode, discoverable, min_age, max_age, genders, max_distance_km, same_country_only, acceptable_intentions)
     values ($1,$2,$3,$4,$5,$6::text[],$7,$8,$9::text[])
     on conflict (user_id, mode) do update set discoverable = excluded.discoverable, min_age = excluded.min_age, max_age = excluded.max_age,
       genders = excluded.genders, max_distance_km = excluded.max_distance_km, same_country_only = excluded.same_country_only,
       acceptable_intentions = excluded.acceptable_intentions`,
    [userId, p.mode, p.discoverable, p.minAge, p.maxAge, p.genders, p.maxDistanceKm, p.sameCountryOnly, p.acceptableIntentions],
  );
  return p;
}

async function myProfile(ctx: GraphQLContext, userId: string): Promise<ProfileModel> {
  const row = await ctx.db.asUser(userId, (q) => q.one<ProfileModel>(`select ${PROFILE_COLUMNS} from public.profiles where user_id = $1`, [userId]));
  if (!row) throw notFound("Your profile");
  ctx.loaders.profile.clear(userId).prime(userId, row);
  return row;
}

async function loadDnaQuestions(q: Queryable): Promise<(DnaQuestion & { section: string; prompt: string; position: number })[]> {
  return q.query(`select id, key, section, prompt, kind, options, position from public.love_dna_questions where active order by position`);
}

const dnaAnswerInput = z.object({
  questionId: z.string().uuid(),
  value: z.string().max(40).nullish(),
  values: z.array(z.string().max(40)).max(5).nullish(),
  scale: z.number().int().min(1).max(5).nullish(),
});

export const profileResolvers: Resolvers = {
  Profile: {
    id: (p) => p.user_id,
    displayName: (p) => p.display_name,
    age: async (p, _a, ctx) => {
      const facts = await ctx.loaders.publicFacts.load(p.user_id);
      if (!facts) return null;
      return facts.show_age || ctx.viewer?.id === p.user_id ? facts.age : null;
    },
    // Day and month only, and only when the person chose to show it. Their own profile shows what others see.
    birthday: async (p, _a, ctx) => {
      const facts = await ctx.loaders.publicFacts.load(p.user_id);
      return facts?.show_birthday ? facts.birthday : null;
    },
    city: async (p, _a, ctx) => {
      if (ctx.viewer?.id === p.user_id) return p.city;
      const facts = await ctx.loaders.publicFacts.load(p.user_id);
      return facts?.show_city ? p.city : null;
    },
    countryCode: (p) => p.country_code,
    genderLabel: (p) => p.gender_label,
    photos: (p, _a, ctx) => ctx.loaders.photos.load(p.user_id),
    avatarSeed: async (p, _a, ctx) => {
      const photos = await ctx.loaders.photos.load(p.user_id);
      return avatarSeedFor(p.user_id, photos[0]?.storage_path);
    },
    interests: (p, _a, ctx) => ctx.loaders.interests.load(p.user_id),
    intentions: async (p, _a, ctx) => (await ctx.loaders.intentions.load(p.user_id)).map((r) => r.intention as Intention),
    energyLevels: (p) => p.energy_levels,
    datingEnabled: (p) => p.dating_enabled,
    friendshipEnabled: (p) => p.friendship_enabled,
    currentMode: (p) => p.current_mode,
    communicationStyle: (p) => p.communication_style,
    loveLanguages: (p) => p.love_languages,
    coreValues: (p) => p.core_values,
    favouriteActivities: (p) => p.favourite_activities,
    lifestyle: (p) => Object.entries(p.lifestyle ?? {}).map(([key, value]) => ({ key, value: String(value) })),
    prompts: async (p, _a, ctx) =>
      (await ctx.loaders.prompts.load(p.user_id)).map((r) => ({
        key: r.prompt_key,
        prompt: PROFILE_PROMPTS.find((t) => t.key === r.prompt_key)?.prompt ?? r.prompt_key,
        answer: r.answer,
      })),
    loveDna: (p, _a, ctx) => ctx.loaders.loveDna.load(p.user_id),
    vibeAnswers: async (p, { limit }, ctx) => {
      if (!ctx.viewer) return [];
      const n = Math.min(Math.max(limit ?? 6, 1), 20);
      const rows = await ctx.db.asUser(ctx.viewer.id, (q) =>
        q.query<{ id: string; prompt: string; option_a: string; option_b: string; category: string; choice: "A" | "B"; answered_on: string }>(
          `select distinct on (v.question_id) q.id, q.prompt, q.option_a, q.option_b, q.category, v.choice, v.answered_on
           from public.vibe_answers v join public.vibe_questions q on q.id = v.question_id
           where v.user_id = $1 order by v.question_id, v.answered_on desc`,
          [p.user_id],
        ),
      );
      return rows
        .sort((a, b) => b.answered_on.localeCompare(a.answered_on))
        .slice(0, n)
        .map((r) => ({ question: { id: r.id, prompt: r.prompt, option_a: r.option_a, option_b: r.option_b, category: r.category }, choice: r.choice, answeredOn: r.answered_on }));
    },
    isPhotoVerified: (p) => p.is_photo_verified,
    badges: async (p, _a, ctx) =>
      (await ctx.loaders.badges.load(p.user_id)).map((b) => ({
        key: b.badge_key,
        title: ACHIEVEMENTS.find((a) => a.key === b.badge_key)?.title ?? b.badge_key,
        awardedAt: b.awarded_at,
      })),
    likeCount: async (p, _a, ctx) => (await ctx.loaders.profileTallies.load(p.user_id)).likes,
    likedByViewer: async (p, _a, ctx) => (await ctx.loaders.profileTallies.load(p.user_id)).likedByViewer,
    giftsReceivedCount: async (p, _a, ctx) => (await ctx.loaders.profileTallies.load(p.user_id)).gifts,
    lastActiveLabel: async (p, _a, ctx) => {
      const facts = await ctx.loaders.publicFacts.load(p.user_id);
      if (!facts || !facts.show_online_status) return null;
      return relativeActivity(facts.last_active_at);
    },
    isMe: (p, _a, ctx) => ctx.viewer?.id === p.user_id,
    relationship: async (p, _a, ctx) => {
      const viewer = ctx.viewer;
      if (!viewer || viewer.id === p.user_id) return null;
      return ctx.db.asService(async (q) => {
        const likes = await q.query<{ from_user: string; mode: "DATING" | "FRIENDSHIP" }>(
          `select from_user, mode from public.likes where (from_user = $1 and to_user = $2) or (from_user = $2 and to_user = $1)`,
          [viewer.id, p.user_id],
        );
        const match = await q.one<{ id: string; mode: "DATING" | "FRIENDSHIP"; conversation_id: string | null }>(
          `select id, mode, conversation_id from public.matches where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid)
           and ended_at is null order by (mode = 'DATING') desc limit 1`,
          [viewer.id, p.user_id],
        );
        const blocked = await q.one(`select 1 from public.blocks where blocker_id = $1 and blocked_id = $2`, [viewer.id, p.user_id]);
        return {
          likedByMe: likes.filter((l) => l.from_user === viewer.id).map((l) => l.mode),
          likesMe: likes.filter((l) => l.from_user === p.user_id).map((l) => l.mode),
          matchId: match?.id ?? null,
          matchMode: match?.mode ?? null,
          conversationId: match?.conversation_id ?? null,
          blockedByMe: Boolean(blocked),
        };
      });
    },
  },

  Photo: {
    url: (p) => mediaUrl(p.storage_path),
    avatarSeed: (p) => avatarSeedFor(p.user_id, p.storage_path),
    moderationStatus: (p) => p.moderation_status,
  },

  LoveDnaResult: {
    archetype: (r) => r.archetype as LoveDnaResult["archetype"],
    title: (r) => ARCHETYPES[r.archetype as Archetype]?.title ?? r.archetype,
    tagline: (r) => ARCHETYPES[r.archetype as Archetype]?.tagline ?? "",
    dimensions: (r) => DIMENSIONS.map((d) => ({ key: d, label: DIMENSION_LABEL[d], score: Math.round(Number(r.dimensions[d] ?? 0)) })),
    loveLanguages: (r) => r.love_languages,
    communicationStyle: (r) => (r.communication_style as LoveDnaResult["communicationStyle"]) ?? null,
    shareUrl: (r, _a, ctx) => (ctx.viewer?.id === r.user_id ? `${ctx.env.APP_URL}/dna/${r.share_slug}` : null),
    computedAt: (r) => r.computed_at,
  },

  VibeQuestion: {
    optionA: (q) => q.option_a,
    optionB: (q) => q.option_b,
    myChoice: async (q, _a, ctx) => {
      if (!ctx.viewer) return null;
      const row = await ctx.db.asUser(ctx.viewer.id, (db) =>
        db.one<{ choice: "A" | "B" }>(
          `select choice from public.vibe_answers where user_id = auth.uid() and question_id = $1 order by answered_on desc limit 1`,
          [q.id],
        ),
      );
      return row?.choice ?? null;
    },
    stats: async (q, _a, ctx) => {
      if (!ctx.viewer) return null;
      const viewerId = ctx.viewer.id;
      return ctx.db.asService(async (db) => {
        const answered = await db.one(`select 1 from public.vibe_answers where user_id = $1 and question_id = $2`, [viewerId, q.id]);
        if (!answered) return null;
        const s = await db.one<{ total: number; a: number }>(
          `select count(*)::int as total, count(*) filter (where choice = 'A')::int as a from public.vibe_answers where question_id = $1`,
          [q.id],
        );
        const total = s?.total ?? 0;
        const percentA = total ? Math.round(((s?.a ?? 0) / total) * 100) : 50;
        return { totalAnswers: total, percentA, percentB: 100 - percentA };
      });
    },
  },

  Query: {
    locationSharing: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const row = await ctx.db.asService((q) => q.one<{ shared: boolean }>(`select (approx_lat is not null and approx_lng is not null) as shared from public.profiles where user_id = $1`, [viewer.id]));
        return row?.shared ?? false;
      }),

    profile: async (_p, { id }, ctx) => {
      requireViewer(ctx);
      return ctx.loaders.profile.load(assertUuid(id, "profile id"));
    },
    interests: (_p, _a, ctx) =>
      ctx.db.asService((q) => q.query(`select id, slug, name, category, icon from public.interests order by category, name`)),
    profilePromptCatalogue: () => PROFILE_PROMPTS,
    myVerification: async (_p, _a, ctx) => {
      const viewer = requireViewer(ctx, { allowRestricted: true });
      const rows = await ctx.db.asService((q) =>
        q.query<{ kind: string; status: string; pose_hint: string | null; review_note: string | null; created_at: Date; submitted: boolean }>(
          `select kind, status, pose_hint, review_note, created_at, (evidence_path is not null) as submitted from public.verification_records
           where user_id = $1 and kind = 'PHOTO' order by created_at desc limit 5`,
          [viewer.id],
        ),
      );
      return rows.map((r) => ({ kind: r.kind, status: r.status, poseHint: r.pose_hint, reviewNote: r.review_note, selfieSubmitted: r.submitted, createdAt: r.created_at }));
    },
    loveDnaQuestions: async (_p, _a, ctx) => {
      requireViewer(ctx);
      const rows = await ctx.db.asService(loadDnaQuestions);
      return rows.map((r) => {
        const o = r.options;
        return {
          id: r.id,
          key: r.key,
          section: r.section,
          prompt: r.prompt,
          kind: r.kind,
          choices: "choices" in o ? o.choices.map((c) => ({ value: c.value, label: c.label })) : [],
          max: "choices" in o ? (o.max ?? (r.kind === "MULTI" ? 3 : 1)) : null,
          minLabel: "minLabel" in o ? o.minLabel : null,
          maxLabel: "maxLabel" in o ? o.maxLabel : null,
        };
      });
    },
    myLoveDna: (_p, _a, ctx) => ctx.loaders.loveDna.load(requireViewer(ctx).id),
    myLoveDnaAnswers: async (_p, _a, ctx) => {
      const viewer = requireViewer(ctx);
      const rows = await ctx.db.asUser(viewer.id, (q) =>
        q.query<{ question_id: string; answer: DnaAnswer }>(`select question_id, answer from public.love_dna_answers where user_id = $1`, [viewer.id]),
      );
      return rows.map((r) => ({ questionId: r.question_id, value: r.answer.value ?? null, values: r.answer.values ?? null, scale: r.answer.scale ?? null }));
    },
    publicLoveDna: async (_p, { slug }, ctx) => {
      if (!/^[a-z0-9-]{3,80}$/i.test(slug)) return null;
      const row = await ctx.db.asService((q) =>
        q.one<LoveDnaResultModel & { display_name: string }>(
          `select r.user_id, r.archetype, r.dimensions, r.love_languages, r.communication_style, r.summary, r.share_slug, r.computed_at, p.display_name
           from public.love_dna_results r
           join public.privacy_settings ps on ps.user_id = r.user_id and ps.share_love_dna_publicly
           join public.profiles p on p.user_id = r.user_id
           join public.users u on u.id = r.user_id and u.status = 'ACTIVE'
           where r.share_slug = $1`,
          [slug],
        ),
      );
      if (!row) return null;
      const { display_name, ...result } = row;
      return { displayName: display_name, avatarSeed: row.user_id, result };
    },
    dailyVibeCheck: async (_p, _a, ctx) => {
      const viewer = requireViewer(ctx);
      const today = toIsoDate(new Date());
      const { questions, answeredToday, streakRow, enabled } = await ctx.db.asUser(viewer.id, async (q) => {
        const all = await q.query<{ id: string; prompt: string; option_a: string; option_b: string; category: string }>(
          `select id, prompt, option_a, option_b, category from public.vibe_questions where active`,
        );
        const recent = await q.query<{ question_id: string }>(
          `select question_id from public.vibe_answers where user_id = $1 and answered_on < $2::date and answered_on >= $2::date - $3::int`,
          [viewer.id, today, VIBE_COOLDOWN_DAYS],
        );
        const todays = await q.query<{ question_id: string }>(`select question_id from public.vibe_answers where user_id = $1 and answered_on = $2::date`, [
          viewer.id,
          today,
        ]);
        const ids = selectDailyQuestions(all.map((r) => r.id), new Set(recent.map((r) => r.question_id)), viewer.id, today);
        const streak = await q.one<{ current_count: number; longest_count: number; last_activity_on: string | null }>(
          `select current_count, longest_count, last_activity_on from public.streaks where user_id = $1 and kind = 'VIBE_CHECK' and match_id is null`,
          [viewer.id],
        );
        const privacy = await q.one<{ streaks_enabled: boolean }>(`select streaks_enabled from public.privacy_settings where user_id = $1`, [viewer.id]);
        return {
          questions: ids.map((id) => all.find((r) => r.id === id)!).filter(Boolean),
          answeredToday: new Set(todays.map((r) => r.question_id)),
          streakRow: streak,
          enabled: privacy?.streaks_enabled ?? true,
        };
      });
      return {
        date: today,
        questions,
        completed: questions.length > 0 && questions.every((qq) => answeredToday.has(qq.id)),
        streak: enabled ? mapStreak("VIBE_CHECK", streakRow) : null,
      };
    },
  },

  Mutation: {
    setMyLocation: (_p, { latitude, longitude }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw badInput("That location isn't valid.");
        // Rounded to two decimals (about 1 km): enough to find people nearby, never a street address.
        await ctx.db.asService((q) =>
          q.query(`update public.profiles set approx_lat = round($2::numeric, 2), approx_lng = round($3::numeric, 2) where user_id = $1`, [viewer.id, latitude, longitude]),
        );
        ctx.loaders.profile.clear(viewer.id);
        return true;
      }),

    clearMyLocation: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asService((q) => q.query(`update public.profiles set approx_lat = null, approx_lng = null where user_id = $1`, [viewer.id]));
        ctx.loaders.profile.clear(viewer.id);
        return true;
      }),

    completeOnboarding: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const profile = normaliseProfileInput(input.profile);
        const intentions = parseInput(z.array(intentionSchema).min(1, "Choose what you're looking for").max(1, "Choose just one"), input.intentions);
        const energy = parseInput(energyLevelsSchema, input.energyLevels);
        if (profile.datingEnabled === false && profile.friendshipEnabled === false) {
          throw badInput("Switch on at least one mode: dating, or friendship & activities.");
        }
        if (!profile.city) throw badInput("Add your city so we can show you people and activities nearby.");
        await ctx.db.asUser(viewer.id, async (q) => {
          await applyProfileUpdate(q, viewer.id, profile);
          await q.query(
            `update public.profiles set current_mode = case when dating_enabled and friendship_enabled then 'COMBINED'
               when dating_enabled then 'DATING' else 'FRIENDSHIP' end where user_id = $1`,
            [viewer.id],
          );
          await replaceIntentions(q, viewer.id, intentions, energy);
          await replaceInterests(q, viewer.id, input.interestIds);
          await replacePrompts(q, viewer.id, input.prompts);
          if (input.datingPreferences) await upsertPreferences(q, viewer.id, input.datingPreferences);
          if (input.friendshipPreferences) await upsertPreferences(q, viewer.id, input.friendshipPreferences);
          await q.query(
            `update public.user_preferences up set discoverable = case when up.mode = 'DATING' then p.dating_enabled and up.discoverable
               else p.friendship_enabled and up.discoverable end
             from public.profiles p where p.user_id = up.user_id and up.user_id = $1`,
            [viewer.id],
          );
        });
        await ctx.db.asService(async (q) => {
          await q.query(`update public.users set onboarding_completed_at = coalesce(onboarding_completed_at, now()) where id = $1`, [viewer.id]);
          await audit(q, { actorId: viewer.id, action: "profile.onboarding_completed" });
        });
        ctx.loaders.profile.clear(viewer.id);
        const refreshed = await ctx.db.asService((q) => q.one<{ onboarding_completed_at: Date }>(`select onboarding_completed_at from public.users where id = $1`, [viewer.id]));
        ctx.viewer = { ...viewer, onboarding_completed_at: refreshed!.onboarding_completed_at };
        return ctx.viewer;
      }),

    updateProfile: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const values = normaliseProfileInput(input);
        await ctx.db.asUser(viewer.id, async (q) => {
          await applyProfileUpdate(q, viewer.id, values);
          if (values.datingEnabled !== undefined) {
            await q.query(`update public.user_preferences set discoverable = $2 where user_id = $1 and mode = 'DATING'`, [viewer.id, values.datingEnabled]);
          }
          if (values.friendshipEnabled !== undefined) {
            await q.query(`update public.user_preferences set discoverable = $2 where user_id = $1 and mode = 'FRIENDSHIP'`, [viewer.id, values.friendshipEnabled]);
          }
        });
        return myProfile(ctx, viewer.id);
      }),

    setIntentions: (_p, { intentions, energyLevels }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const list = parseInput(z.array(intentionSchema).min(1, "Choose one").max(1, "Choose just one"), intentions);
        const energy = parseInput(energyLevelsSchema, energyLevels);
        await ctx.db.asUser(viewer.id, (q) => replaceIntentions(q, viewer.id, list, energy));
        ctx.loaders.intentions.clear(viewer.id);
        return myProfile(ctx, viewer.id);
      }),

    setProfileLike: (_p, { profileId, liked }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("like", viewer.id);
        const target = assertUuid(profileId, "profile id");
        if (target === viewer.id) throw badInput("You can't like your own profile.");
        const profile = await ctx.loaders.profile.load(target);
        if (!profile) throw notFound("That profile");
        const since = new Date(Date.now() - 1000);
        const added = await ctx.db.asUser(viewer.id, async (q) => {
          if (!liked) {
            await q.query(`delete from public.profile_likes where liker_id = $1 and profile_id = $2`, [viewer.id, target]);
            return false;
          }
          return (await q.query(`insert into public.profile_likes (liker_id, profile_id) values ($1, $2) on conflict do nothing returning 1`, [viewer.id, target])).length > 0;
        });
        if (added) {
          await ctx.db.asService(async (q) => {
            // Liking, unliking and liking again doesn't send a second notification.
            const told = await q.one(`select 1 from public.notifications where user_id = $1 and kind = 'PROFILE_LIKE' and data->>'from' = $2 and created_at > now() - interval '7 days'`, [target, viewer.id]);
            if (told) return;
            const me = await q.one<{ display_name: string }>(`select display_name from public.profiles where user_id = $1`, [viewer.id]);
            await notify(q, { userId: target, kind: "PROFILE_LIKE", title: `${me?.display_name ?? "Someone"} liked your profile`, link: `/app/profile/${viewer.id}`, data: { from: viewer.id } });
          });
          await publishNotificationsSince(ctx.db, ctx.pubsub, [target], since);
        }
        ctx.loaders.profileTallies.clear(target);
        return profile;
      }),

    setInterests: (_p, { interestIds }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asUser(viewer.id, (q) => replaceInterests(q, viewer.id, interestIds));
        ctx.loaders.interests.clear(viewer.id);
        return myProfile(ctx, viewer.id);
      }),

    upsertPrompts: (_p, { prompts }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asUser(viewer.id, (q) => replacePrompts(q, viewer.id, prompts));
        ctx.loaders.prompts.clear(viewer.id);
        return myProfile(ctx, viewer.id);
      }),

    switchMode: (_p, { mode }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asUser(viewer.id, async (q) => {
          const p = await q.one<{ dating_enabled: boolean; friendship_enabled: boolean }>(
            `select dating_enabled, friendship_enabled from public.profiles where user_id = $1`,
            [viewer.id],
          );
          if (!p) throw notFound("Your profile");
          if ((mode === "DATING" || mode === "COMBINED") && !p.dating_enabled) {
            await q.query(`update public.profiles set dating_enabled = true where user_id = $1`, [viewer.id]);
            await q.query(`update public.user_preferences set discoverable = true where user_id = $1 and mode = 'DATING'`, [viewer.id]);
          }
          if ((mode === "FRIENDSHIP" || mode === "COMBINED") && !p.friendship_enabled) {
            await q.query(`update public.profiles set friendship_enabled = true where user_id = $1`, [viewer.id]);
            await q.query(`update public.user_preferences set discoverable = true where user_id = $1 and mode = 'FRIENDSHIP'`, [viewer.id]);
          }
          await q.query(`update public.profiles set current_mode = $2 where user_id = $1`, [viewer.id, mode]);
        });
        ctx.loaders.profile.clear(viewer.id);
        return viewer;
      }),

    createUpload: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("upload", viewer.id);
        const target = await createUploadTarget({ userId: viewer.id, purpose: input.purpose, contentType: input.contentType, sizeBytes: input.sizeBytes });
        return {
          uploadUrl: target.uploadUrl,
          method: target.method,
          headers: Object.entries(target.headers).map(([name, value]) => ({ name, value })),
          token: target.token,
          maxBytes: target.maxBytes,
          expiresAt: target.expiresAt,
        };
      }),

    uploadProfilePhoto: (_p, { uploadToken }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const { path } = await confirmUpload(uploadToken, viewer.id, ["PROFILE_PHOTO"]);
        const photo = await ctx.db.asUser(viewer.id, async (q) => {
          const count = await q.one<{ n: number }>(`select count(*)::int as n from public.profile_photos where user_id = $1 and deleted_at is null`, [viewer.id]);
          if ((count?.n ?? 0) >= 6) throw badInput("You can have up to 6 photos. Remove one to add another.");
          return q.one<{ id: string; user_id: string; storage_path: string; position: number; moderation_status: "PENDING" | "APPROVED" | "REJECTED" }>(
            `insert into public.profile_photos (user_id, storage_path, position) values ($1, $2, greatest($3::int, (select coalesce(max(position) + 1, 0) from public.profile_photos where user_id = $1 and deleted_at is null)))
             returning id, user_id, storage_path, position, moderation_status`,
            [viewer.id, path, count?.n ?? 0],
          );
        });
        // Photos are visible immediately and remain subject to reports and moderator review.
        await ctx.db.asService(async (q) => {
          await q.query(`update public.profile_photos set moderation_status = 'APPROVED' where id = $1`, [photo!.id]);
          await audit(q, { actorId: viewer.id, action: "profile.photo_uploaded", targetType: "photo", targetId: photo!.id });
        });
        ctx.loaders.photos.clear(viewer.id);
        return { ...photo!, moderation_status: "APPROVED" as const };
      }),

    removeProfilePhoto: (_p, { photoId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<{ storage_path: string }>(`update public.profile_photos set deleted_at = now() where id = $1 and user_id = $2 and deleted_at is null returning storage_path`, [
            assertUuid(photoId, "photo id"),
            viewer.id,
          ]),
        );
        if (rows.length === 0) throw notFound("That photo");
        ctx.loaders.photos.clear(viewer.id);
        await deleteMedia(rows.map((r) => r.storage_path));
        return true;
      }),

    reorderProfilePhotos: (_p, { photoIds }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asUser(viewer.id, async (q) => {
          for (const [i, id] of photoIds.entries()) {
            await q.query(`update public.profile_photos set position = $3 where id = $1 and user_id = $2`, [assertUuid(id, "photo id"), viewer.id, i]);
          }
        });
        ctx.loaders.photos.clear(viewer.id);
        return ctx.loaders.photos.load(viewer.id);
      }),

    updateProfileVisibility: (_p, { visibility }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        const row = await ctx.db.asUser(viewer.id, (q) =>
          q.one<Parameters<typeof mapPrivacy>[0] & Record<string, unknown>>(
            `update public.privacy_settings set profile_visibility = $2 where user_id = $1 returning ${PRIVACY_COLUMNS}`,
            [viewer.id, visibility],
          ),
        );
        return mapPrivacy(row!);
      }),

    updateDatingPreferences: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const p = await ctx.db.asUser(viewer.id, (q) => upsertPreferences(q, viewer.id, input));
        return mapPreference({
          mode: p.mode,
          discoverable: p.discoverable,
          min_age: p.minAge,
          max_age: p.maxAge,
          genders: p.genders,
          max_distance_km: p.maxDistanceKm,
          same_country_only: p.sameCountryOnly,
          acceptable_intentions: p.acceptableIntentions,
        });
      }),

    requestPhotoVerification: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const row = await ctx.db.asService(async (q) => {
          const pending = await q.one<{ kind: string; status: string; pose_hint: string | null; review_note: string | null; created_at: Date; submitted: boolean }>(
            `select kind, status, pose_hint, review_note, created_at, (evidence_path is not null) as submitted from public.verification_records
             where user_id = $1 and kind = 'PHOTO' and status = 'PENDING' order by created_at desc limit 1`,
            [viewer.id],
          );
          if (pending) return pending;
          const pose = POSE_HINTS[Math.floor(Math.random() * POSE_HINTS.length)];
          return q.one<{ kind: string; status: string; pose_hint: string | null; review_note: string | null; created_at: Date; submitted: boolean }>(
            `insert into public.verification_records (user_id, kind, pose_hint) values ($1, 'PHOTO', $2)
             returning kind, status, pose_hint, review_note, created_at, false as submitted`,
            [viewer.id, pose],
          );
        });
        return { kind: row!.kind, status: row!.status, poseHint: row!.pose_hint, reviewNote: row!.review_note, selfieSubmitted: row!.submitted, createdAt: row!.created_at };
      }),

    submitPhotoVerification: (_p, { uploadToken }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const { path } = await confirmUpload(uploadToken, viewer.id, ["VERIFICATION"]);
        const since = new Date(Date.now() - 1000);
        let staffIds: string[] = [];
        const row = await ctx.db.asService(async (q) => {
          const first = await q.one<{ first: boolean }>(
            `select (evidence_path is null) as first from public.verification_records where user_id = $1 and kind = 'PHOTO' and status = 'PENDING' order by created_at desc limit 1`,
            [viewer.id],
          );
          const updated = await q.one<{ kind: string; status: string; pose_hint: string | null; review_note: string | null; created_at: Date }>(
            `update public.verification_records set evidence_path = $2
             where id = (select id from public.verification_records where user_id = $1 and kind = 'PHOTO' and status = 'PENDING' order by created_at desc limit 1)
             returning kind, status, pose_hint, review_note, created_at`,
            [viewer.id, path],
          );
          if (!updated) throw badInput("Start photo verification first to get your pose instructions.");
          await audit(q, { actorId: viewer.id, action: "verification.photo_submitted" });
          // Tell the moderators and admins a selfie is waiting (once per request, not per retry).
          if (first?.first) {
            const who = await q.one<{ name: string | null }>(`select display_name as name from public.profiles where user_id = $1`, [viewer.id]);
            const staff = await q.query<{ id: string }>(`select id from public.users where role in ('ADMIN', 'MODERATOR') and status = 'ACTIVE' and deleted_at is null and id <> $1`, [viewer.id]);
            for (const s of staff) {
              await notify(q, { userId: s.id, kind: "ADMIN_VERIFICATION", title: "New photo verification to review", body: `${who?.name ?? "A member"} sent a selfie.`, link: "/admin/verifications" });
            }
            staffIds = staff.map((s) => s.id);
          }
          return updated;
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, staffIds, since, viewer.id);
        return { kind: row.kind, status: row.status, poseHint: row.pose_hint, reviewNote: row.review_note, selfieSubmitted: true, createdAt: row.created_at };
      }),

    submitLoveDnaAnswers: (_p, { answers }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const parsed = answers.map((a) => parseInput(dnaAnswerInput, a));
        await ctx.db.asUser(viewer.id, async (q) => {
          const questions = await loadDnaQuestions(q);
          for (const a of parsed) {
            const question = questions.find((qq) => qq.id === a.questionId);
            if (!question) throw badInput("Unknown Love DNA question.");
            const o = question.options;
            let answer: DnaAnswer;
            if (question.kind === "SCALE") {
              if (!a.scale) throw badInput(`Choose a value for “${question.prompt}”.`);
              answer = { scale: a.scale };
            } else if (question.kind === "MULTI" && "choices" in o) {
              const values = (a.values ?? []).filter((v) => o.choices.some((c) => c.value === v));
              if (values.length === 0) throw badInput(`Pick at least one option for “${question.prompt}”.`);
              answer = { values: values.slice(0, o.max ?? 3) };
            } else if ("choices" in o) {
              if (!a.value || !o.choices.some((c) => c.value === a.value)) throw badInput(`Pick an option for “${question.prompt}”.`);
              answer = { value: a.value };
            } else continue;
            await q.query(
              `insert into public.love_dna_answers (user_id, question_id, answer) values ($1, $2, $3::jsonb)
               on conflict (user_id, question_id) do update set answer = excluded.answer, updated_at = now()`,
              [viewer.id, question.id, JSON.stringify(answer)],
            );
          }
        });
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<{ question_id: string; answer: DnaAnswer }>(`select question_id, answer from public.love_dna_answers where user_id = $1`, [viewer.id]),
        );
        return rows.map((r) => ({ questionId: r.question_id, value: r.answer.value ?? null, values: r.answer.values ?? null, scale: r.answer.scale ?? null }));
      }),

    calculateLoveDna: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const { questions, answers } = await ctx.db.asUser(viewer.id, async (q) => ({
          questions: await loadDnaQuestions(q),
          answers: await q.query<{ question_id: string; answer: DnaAnswer }>(`select question_id, answer from public.love_dna_answers where user_id = $1`, [viewer.id]),
        }));
        const map = new Map(answers.map((a) => [a.question_id, a.answer]));
        const result = computeLoveDna(questions, map);
        if (result.answeredCount < questions.length) {
          throw badInput(`Answer all ${questions.length} questions to see your Love DNA (you've answered ${result.answeredCount}).`);
        }
        const row = await ctx.db.asService(async (q) => {
          const saved = await q.one<LoveDnaResultModel>(
            `insert into public.love_dna_results (user_id, archetype, dimensions, love_languages, communication_style, summary, share_slug)
             values ($1, $2, $3::jsonb, $4::text[], $5, $6, $7)
             on conflict (user_id) do update set archetype = excluded.archetype, dimensions = excluded.dimensions,
               love_languages = excluded.love_languages, communication_style = excluded.communication_style,
               summary = excluded.summary, computed_at = now()
             returning user_id, archetype, dimensions, love_languages, communication_style, summary, share_slug, computed_at`,
            [viewer.id, result.archetype, JSON.stringify(result.dimensions), result.loveLanguages, result.communicationStyle, result.summary, `dna-${viewer.id.slice(0, 8)}-${Date.now().toString(36)}`],
          );
          // Fill profile gaps from the user's own answers (never overwrite choices they made).
          await q.query(
            `update public.profiles set
               love_languages = case when cardinality(love_languages) = 0 then $2::text[] else love_languages end,
               core_values = case when cardinality(core_values) = 0 then $3::text[] else core_values end,
               communication_style = coalesce(communication_style, $4)
             where user_id = $1`,
            [viewer.id, result.loveLanguages, result.coreValues, result.communicationStyle],
          );
          return saved;
        });
        ctx.loaders.loveDna.clear(viewer.id);
        return row!;
      }),

    updateLoveDnaPrivacy: (_p, { visibility, sharePublicly }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const row = await ctx.db.asUser(viewer.id, (q) =>
          q.one<Parameters<typeof mapPrivacy>[0] & Record<string, unknown>>(
            `update public.privacy_settings set love_dna_visibility = $2, share_love_dna_publicly = $3 where user_id = $1 returning ${PRIVACY_COLUMNS}`,
            [viewer.id, visibility, sharePublicly],
          ),
        );
        return mapPrivacy(row!);
      }),

    answerVibeCheck: (_p, { questionId, choice }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const today = toIsoDate(new Date());
        const question = await ctx.db.asUser(viewer.id, async (q) => {
          const qq = await q.one<{ id: string; prompt: string; option_a: string; option_b: string; category: string }>(
            `select id, prompt, option_a, option_b, category from public.vibe_questions where id = $1 and active`,
            [assertUuid(questionId, "question id")],
          );
          if (!qq) throw notFound("That question");
          await q.query(
            `insert into public.vibe_answers (user_id, question_id, choice, answered_on) values ($1, $2, $3, $4::date)
             on conflict (user_id, question_id, answered_on) do update set choice = excluded.choice`,
            [viewer.id, qq.id, choice, today],
          );
          return qq;
        });
        const result = await recordStreak(ctx.db, viewer.id, "VIBE_CHECK");
        return { question, streak: result?.streak ?? null, reward: result?.reward ?? null };
      }),
  },
};

