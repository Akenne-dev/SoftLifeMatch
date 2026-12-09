import type { ConnectionMode } from "@/lib/constants";
import { compareLoveDna, type Archetype, type DimensionScores } from "@/server/domain/loveDna";
import { scoreCompatibility } from "@/server/domain/compatibility";
import { screenText } from "@/server/domain/moderation";
import { pickDailyConnection } from "@/server/domain/ranking";
import { toIsoDate } from "@/server/domain/streaks";
import { publishNotificationsSince } from "@/server/services/activityLog";
import { discoverForMode, loadCompatProfiles, mergeModes, recordImpressions, strengthLabel, toCard, withOpenModes } from "@/server/services/discovery";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { AppError, badInput, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { DiscoveryCardModel, LikeModel, MatchModel } from "../models";
import { enforce } from "../rateLimit";
import { assertUuid, clampFirst, decodeCursor, paginate } from "../util";
import { loadJourney } from "./journey.resolvers";

async function currentMode(ctx: GraphQLContext, userId: string) {
  const p = await ctx.loaders.profile.load(userId);
  return { mode: p?.current_mode ?? "FRIENDSHIP", dating: p?.dating_enabled ?? false, friendship: p?.friendship_enabled ?? true };
}

async function discover(ctx: GraphQLContext, viewerId: string, mode: "DATING" | "FRIENDSHIP" | "COMBINED", limit: number, filters?: Parameters<typeof discoverForMode>[3]["filters"]) {
  if (mode === "COMBINED") {
    const [dating, friendship] = await Promise.all([
      discoverForMode(ctx.db, viewerId, "DATING", { limit, filters }),
      discoverForMode(ctx.db, viewerId, "FRIENDSHIP", { limit, filters }),
    ]);
    const cards = mergeModes(dating.ranked, friendship.ranked, limit);
    return { cards: await withOpenModes(ctx.db, viewerId, cards), notice: cards.length === 0 ? (dating.notice ?? friendship.notice) : null };
  }
  const result = await discoverForMode(ctx.db, viewerId, mode, { limit, filters });
  const cards = result.ranked.map((r) => toCard(r, [mode]));
  return { cards: await withOpenModes(ctx.db, viewerId, cards), notice: result.notice };
}

const MATCH_COLUMNS = `id, user_a, user_b, mode, source, conversation_id, created_at, ended_at`;

export const discoveryResolvers: Resolvers = {
  DiscoveryCard: {
    profile: async (c, _a, ctx) => {
      const p = await ctx.loaders.profile.load(c.userId);
      if (!p) throw notFound("That profile");
      return p;
    },
    strength: (c) => strengthLabel(c.score),
    sharedInterests: async (c, _a, ctx) => {
      const all = await ctx.loaders.interests.load(c.userId);
      const slugs = new Set(c.sharedInterests.map((i) => i.slug));
      return all.filter((i) => slugs.has(i.slug));
    },
  },

  Like: {
    createdAt: (l) => l.created_at,
    profile: (l, _a, ctx) => ctx.loaders.profile.load(l.other_user_id),
  },

  Match: {
    createdAt: (m) => m.created_at,
    endedAt: (m) => m.ended_at,
    conversationId: (m) => m.conversation_id,
    otherProfile: (m, _a, ctx) => ctx.loaders.profile.load(m.user_a === ctx.viewer?.id ? m.user_b : m.user_a),
    lastMessage: (m, _a, ctx) => (m.conversation_id ? ctx.loaders.lastMessage.load(m.conversation_id) : null),
    unreadCount: (m, _a, ctx) => (m.conversation_id ? ctx.loaders.unreadCount.load(m.conversation_id) : 0),
    journey: (m, _a, ctx) => (ctx.viewer ? loadJourney(ctx, m.id) : null),
  },

  Query: {
    searchMembers: (_p, { search, city, first }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const n = clampFirst(first, 24, 500);
        const term = search?.trim().slice(0, 60).toLowerCase().replace(/[\\%_]/g, "\\$&");
        const rows = await ctx.db.asService((q) =>
          q.query<{ user_id: string }>(
            `select p.user_id from public.profiles p
             join public.users u on u.id = p.user_id
             left join public.privacy_settings ps on ps.user_id = p.user_id
             where p.user_id <> $1 and u.status = 'ACTIVE' and u.deleted_at is null and u.onboarding_completed_at is not null
               and coalesce(ps.profile_visibility, 'EVERYONE') = 'EVERYONE'
               and exists (select 1 from public.user_preferences up where up.user_id = p.user_id and up.discoverable
                           and ((up.mode = 'DATING' and p.dating_enabled) or (up.mode = 'FRIENDSHIP' and p.friendship_enabled)))
               and not exists (select 1 from public.blocks b where (b.blocker_id = $1 and b.blocked_id = p.user_id) or (b.blocker_id = p.user_id and b.blocked_id = $1))
               and ($2::text is null or lower(p.display_name) like '%' || $2 || '%')
               and ($3::text is null or lower(p.city) = lower($3))
             order by u.last_active_at desc nulls last, p.user_id limit $4`,
            [viewer.id, term || null, city?.trim() || null, n + 1],
          ),
        );
        const profiles = await Promise.all(rows.slice(0, n).map((r) => ctx.loaders.profile.load(r.user_id)));
        return { nodes: profiles.filter((p): p is NonNullable<typeof p> => Boolean(p)), hasMore: rows.length > n };
      }),

    discoverProfiles: (_p, { mode, limit, filters }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const current = await currentMode(ctx, viewer.id);
        const effective = mode ?? current.mode;
        const n = clampFirst(limit, 10, 30);
        const { cards, notice } = await discover(ctx, viewer.id, effective, n, filters ?? undefined);
        await recordImpressions(ctx.db, viewer.id, cards);
        return { cards, mode: effective, poolExhausted: cards.length < n, notice };
      }),

    recommendedProfiles: (_p, { limit }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const current = await currentMode(ctx, viewer.id);
        return (await discover(ctx, viewer.id, current.mode, clampFirst(limit, 6, 12))).cards;
      }),

    dailyConnection: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const current = await currentMode(ctx, viewer.id);
        const mode: ConnectionMode = current.mode === "FRIENDSHIP" || !current.dating ? "FRIENDSHIP" : "DATING";
        const { ranked } = await discoverForMode(ctx.db, viewer.id, mode, { limit: 5 });
        const pick = pickDailyConnection(ranked, viewer.id, toIsoDate(new Date()));
        return pick ? (await withOpenModes(ctx.db, viewer.id, [toCard(pick, [mode])]))[0]! : null;
      }),

    compatibilityExplanation: (_p, { profileId, mode }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const targetId = assertUuid(profileId, "profile id");
        const target = await ctx.loaders.profile.load(targetId);
        if (!target || targetId === viewer.id) throw notFound("That profile");
        const me = await ctx.loaders.profile.load(viewer.id);
        const m: ConnectionMode = mode ?? (me?.dating_enabled && target.dating_enabled && me.current_mode !== "FRIENDSHIP" ? "DATING" : "FRIENDSHIP");
        const profiles = await ctx.db.asService((q) => loadCompatProfiles(q, [viewer.id, targetId]));
        const compat = scoreCompatibility(m, profiles.get(viewer.id)!, profiles.get(targetId)!);
        const [myDna, theirDna] = await Promise.all([ctx.loaders.loveDna.load(viewer.id), ctx.loaders.loveDna.load(targetId)]);
        const highlights = compat.reasons.map((r) => r.label);
        const differences: string[] = [];
        if (myDna && theirDna) {
          const toInput = (d: typeof myDna) => ({
            archetype: d.archetype as Archetype,
            dimensions: d.dimensions as DimensionScores,
            loveLanguages: d.love_languages,
            communicationStyle: d.communication_style,
          });
          const cmp = compareLoveDna(toInput(myDna), toInput(theirDna));
          highlights.push(...cmp.highlights);
          differences.push(...cmp.differences);
        }
        const allInterests = await ctx.loaders.interests.load(targetId);
        const shared = new Set(compat.sharedInterests.map((i) => i.slug));
        const alignment = compat.compatible ? (compat.reasons.find((r) => r.kind === "INTENTION")?.label ?? "Your intentions can work together") : "You're looking for different things right now";
        return {
          profile: target,
          mode: m,
          intentionCompatible: compat.compatible,
          intentionAlignment: alignment,
          sharedInterests: allInterests.filter((i) => shared.has(i.slug)),
          highlights: [...new Set(highlights)].slice(0, 6),
          differences,
          disclaimer: "Based only on what you've both shared. It highlights overlaps and differences; it can't predict chemistry or guarantee compatibility.",
        };
      }),

    myLikes: (_p, { direction, mode, first, after }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const n = clampFirst(first, 20);
        const cursor = decodeCursor(after);
        const received = direction !== "SENT";
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<LikeModel & { id: string; created_at: Date }>(
            `select l.id, l.mode, l.comment, l.created_at, ${received ? "l.from_user" : "l.to_user"} as other_user_id
             from public.likes l
             where ${received ? "l.to_user" : "l.from_user"} = auth.uid()
               and ($1::text is null or l.mode = $1)
               -- Connected people have nothing left to ask each other.
               and not exists (select 1 from public.matches m where m.user_a = least(l.from_user, l.to_user)
                                and m.user_b = greatest(l.from_user, l.to_user) and m.ended_at is null)
               -- Someone you said no to stays out of your list.
               and (${received ? "false" : "true"} or not exists (select 1 from public.passes ps where ps.from_user = auth.uid() and ps.to_user = l.from_user and ps.mode = l.mode and ps.expires_at > now()))
               and ($2::timestamptz is null or (l.created_at, l.id) < ($2::timestamptz, $3::uuid))
             order by l.created_at desc, l.id desc limit $4`,
            [mode ?? null, cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        return paginate(rows, n);
      }),

    myMatches: (_p, { mode, first, after }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const n = clampFirst(first, 30);
        const cursor = decodeCursor(after);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<MatchModel & { created_at: Date }>(
            `select ${MATCH_COLUMNS} from public.matches
             where (user_a = auth.uid() or user_b = auth.uid()) and ended_at is null
               and ($1::text is null or mode = $1)
               and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3::uuid))
             order by created_at desc, id desc limit $4`,
            [mode ?? null, cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        return paginate(rows, n);
      }),

    matchDetails: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) => q.one<MatchModel>(`select ${MATCH_COLUMNS} from public.matches where id = $1`, [assertUuid(id, "match id")]));
      }),
  },

  Mutation: {
    sendLike: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("like", viewer.id);
        const targetId = assertUuid(input.profileId, "profile id");
        const comment = input.comment?.trim() || null;
        if (comment && comment.length > 200) throw badInput("Keep your note under 200 characters.");
        if (comment && screenText(comment).verdict === "BLOCK") throw badInput("That note looks like spam.");
        if (comment) enforce("likeNote", viewer.id);
        const since = new Date(Date.now() - 1000);
        const context = input.contextKind ? { kind: input.contextKind.slice(0, 30), key: (input.contextKey ?? "").slice(0, 60) } : {};
        const res = await ctx.db.asUser(viewer.id, (q) =>
          q.one<{ like_id: string; match_id: string | null; created_match: boolean }>(
            `select like_id, match_id, created_match from public.record_like($1, $2, $3, $4::jsonb)`,
            [targetId, input.mode, comment, JSON.stringify(context)],
          ),
        );
        const matchId = res!.match_id;
        const isNewMatch = res!.created_match;
        await publishNotificationsSince(ctx.db, ctx.pubsub, [viewer.id, targetId], since, viewer.id);
        const like = await ctx.db.asUser(viewer.id, (q) =>
          q.one<LikeModel>(`select id, mode, comment, created_at, to_user as other_user_id from public.likes where id = $1`, [res!.like_id]),
        );
        const match = matchId
          ? await ctx.db.asUser(viewer.id, (q) => q.one<MatchModel>(`select ${MATCH_COLUMNS} from public.matches where id = $1`, [matchId]))
          : null;
        return { like: like!, match, isNewMatch };
      }),

    passProfile: (_p, { profileId, mode }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asUser(viewer.id, (q) =>
          q.query(
            `insert into public.passes (from_user, to_user, mode) values ($1, $2, $3)
             on conflict (from_user, to_user, mode) do update set created_at = now(), expires_at = now() + interval '60 days'`,
            [viewer.id, assertUuid(profileId, "profile id"), mode],
          ),
        );
        return true;
      }),

    undoLike: (_p, { profileId, mode }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const targetId = assertUuid(profileId, "profile id");
        const matched = await ctx.db.asUser(viewer.id, (q) =>
          q.one(`select 1 from public.matches where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid) and mode = $3 and ended_at is null`, [
            viewer.id,
            targetId,
            mode,
          ]),
        );
        if (matched) throw new AppError("CONFLICT", "You're already connected. End the connection from your match page instead.");
        await ctx.db.asUser(viewer.id, (q) => q.query(`delete from public.likes where from_user = $1 and to_user = $2 and mode = $3`, [viewer.id, targetId, mode]));
        return true;
      }),

    unmatch: (_p, { matchId, reason }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asUser(viewer.id, (q) => q.query(`select public.unmatch($1, $2)`, [assertUuid(matchId, "match id"), reason?.slice(0, 200) ?? null]));
        return true;
      }),

  },
};

export type { DiscoveryCardModel };
