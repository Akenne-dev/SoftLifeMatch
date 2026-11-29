import type { ConnectionMode } from "@/lib/constants";
import { compareLoveDna, type Archetype, type DimensionScores } from "@/server/domain/loveDna";
import { scoreCompatibility } from "@/server/domain/compatibility";
import { screenText } from "@/server/domain/moderation";
import { pickDailyConnection } from "@/server/domain/ranking";
import { toIsoDate } from "@/server/domain/streaks";
import { publishNotificationsSince } from "@/server/services/activityLog";
import { demoPersonaIds } from "@/server/services/demo";
import { discoverForMode, loadCompatProfiles, mergeModes, recordImpressions, strengthLabel, toCard } from "@/server/services/discovery";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { AppError, badInput, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { CommunityModel, DiscoveryCardModel, LikeModel, MatchModel } from "../models";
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
    return { cards, notice: cards.length === 0 ? (dating.notice ?? friendship.notice) : null };
  }
  const result = await discoverForMode(ctx.db, viewerId, mode, { limit, filters });
  return { cards: result.ranked.map((r) => toCard(r, [mode])), notice: result.notice };
}

const MATCH_COLUMNS = `id, user_a, user_b, mode, source, conversation_id, created_at, ended_at`;

/**
 * DEMO MODE ONLY: fictional demo personas reciprocate likes from people they'd
 * plausibly match with, so a visitor can try matching solo. Labelled in the UI.
 */
async function demoAutoReply(ctx: GraphQLContext, viewerId: string, targetId: string, mode: ConnectionMode): Promise<boolean> {
  if (!ctx.env.demoMode) return false;
  const personas = await ctx.db.asService((q) => demoPersonaIds(q, [targetId]));
  if (personas.length === 0) return false;
  const profiles = await ctx.db.asService((q) => loadCompatProfiles(q, [viewerId, targetId]));
  const viewer = profiles.get(viewerId);
  const target = profiles.get(targetId);
  if (!viewer || !target) return false;
  const compat = scoreCompatibility(mode, target, viewer);
  if (!compat.compatible || compat.score < 0.3) return false;
  try {
    const res = await ctx.db.asUser(targetId, (q) =>
      q.one<{ match_id: string | null }>(`select match_id from public.record_like($1, $2, null, '{"demoAutoReply":true}'::jsonb)`, [viewerId, mode]),
    );
    return Boolean(res?.match_id);
  } catch {
    return false;
  }
}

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

  Community: {
    memberCount: (c) => c.member_count,
    isMember: (c) => c.is_member,
    category: (c, _a, ctx) => (c.category_id ? ctx.loaders.activityCategory.load(c.category_id) : null),
  },

  Query: {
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
        return pick ? toCard(pick, [mode]) : null;
      }),

    discoverCommunities: (_p, { city }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const myCity = city ?? (await ctx.loaders.profile.load(viewer.id))?.city ?? null;
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<CommunityModel>(
            `select c.id, c.slug, c.name, c.description, c.city, c.category_id,
                    (select count(*)::int from public.community_members m where m.community_id = c.id) as member_count,
                    exists (select 1 from public.community_members m where m.community_id = c.id and m.user_id = auth.uid()) as is_member
             from public.communities c
             order by (lower(c.city) = lower($1)) desc nulls last, c.name`,
            [myCity],
          ),
        );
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
               and not exists (select 1 from public.matches m where m.user_a = least(l.from_user, l.to_user)
                                and m.user_b = greatest(l.from_user, l.to_user) and m.mode = l.mode and m.ended_at is null)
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
        const since = new Date(Date.now() - 1000);
        const context = input.contextKind ? { kind: input.contextKind.slice(0, 30), key: (input.contextKey ?? "").slice(0, 60) } : {};
        const res = await ctx.db.asUser(viewer.id, (q) =>
          q.one<{ like_id: string; match_id: string | null; created_match: boolean }>(
            `select like_id, match_id, created_match from public.record_like($1, $2, $3, $4::jsonb)`,
            [targetId, input.mode, comment, JSON.stringify(context)],
          ),
        );
        let matchId = res!.match_id;
        let isNewMatch = res!.created_match;
        let autoReplied = false;
        if (!matchId && (await demoAutoReply(ctx, viewer.id, targetId, input.mode))) {
          autoReplied = true;
          isNewMatch = true;
          matchId = (
            await ctx.db.asService((q) =>
              q.one<{ id: string }>(
                `select id from public.matches where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid) and mode = $3`,
                [viewer.id, targetId, input.mode],
              ),
            )
          )?.id ?? null;
        }
        await publishNotificationsSince(ctx.db, ctx.pubsub, [viewer.id, targetId], since);
        const like = await ctx.db.asUser(viewer.id, (q) =>
          q.one<LikeModel>(`select id, mode, comment, created_at, to_user as other_user_id from public.likes where id = $1`, [res!.like_id]),
        );
        const match = matchId
          ? await ctx.db.asUser(viewer.id, (q) => q.one<MatchModel>(`select ${MATCH_COLUMNS} from public.matches where id = $1`, [matchId]))
          : null;
        return { like: like!, match, isNewMatch, demoAutoReply: autoReplied };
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
        if (matched) throw new AppError("CONFLICT", "You're already connected. Use unmatch instead.");
        await ctx.db.asUser(viewer.id, (q) => q.query(`delete from public.likes where from_user = $1 and to_user = $2 and mode = $3`, [viewer.id, targetId, mode]));
        return true;
      }),

    unmatch: (_p, { matchId, reason }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asUser(viewer.id, (q) => q.query(`select public.unmatch($1, $2)`, [assertUuid(matchId, "match id"), reason?.slice(0, 200) ?? null]));
        return true;
      }),

    joinCommunity: (_p, { communityId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const id = assertUuid(communityId, "community id");
        return ctx.db.asUser(viewer.id, async (q) => {
          await q.query(`insert into public.community_members (community_id, user_id) values ($1, $2) on conflict do nothing`, [id, viewer.id]);
          return communityById(q, id);
        });
      }),

    leaveCommunity: (_p, { communityId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const id = assertUuid(communityId, "community id");
        return ctx.db.asUser(viewer.id, async (q) => {
          await q.query(`delete from public.community_members where community_id = $1 and user_id = $2`, [id, viewer.id]);
          return communityById(q, id);
        });
      }),
  },
};

async function communityById(q: import("@/server/db").Queryable, id: string): Promise<CommunityModel> {
  const row = await q.one<CommunityModel>(
    `select c.id, c.slug, c.name, c.description, c.city, c.category_id,
            (select count(*)::int from public.community_members m where m.community_id = c.id) as member_count,
            exists (select 1 from public.community_members m where m.community_id = c.id and m.user_id = auth.uid()) as is_member
     from public.communities c where c.id = $1`,
    [id],
  );
  if (!row) throw notFound("That community");
  return row;
}

export type { DiscoveryCardModel };
