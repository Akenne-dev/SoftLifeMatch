import { RELATIONSHIP_STATUS_LABEL, type ConnectionMode } from "@/lib/constants";
import { evaluateAchievements, profileCompletion } from "@/server/domain/achievements";
import {
  allowedStatuses,
  journeySuggestions,
  MILESTONE_INFO,
  MUTUAL_MILESTONES,
  proposeStatus,
  respondToStatus,
  STAGES,
  SYSTEM_MILESTONES,
  type MilestoneKey,
} from "@/server/domain/journey";
import { screenText } from "@/server/domain/moderation";
import type { Queryable } from "@/server/db";
import { notify, publishNotificationsSince } from "@/server/services/activityLog";
import { mapStreak, recomputeStage, recordMilestone, recordStreak } from "@/server/services/engagement";
import { requireViewer, type GraphQLContext } from "../context";
import { badInput, forbidden, guard, notFound } from "../errors";
import type { Resolvers, RelationshipStatus, StreakKind } from "../generated/resolvers-types";
import type { ChallengeModel, ChallengeRunModel, JourneyModel, MatchModel, MilestoneRow, ProgressRow } from "../models";
import { assertUuid } from "../util";

const MATCH_COLUMNS = `id, user_a, user_b, mode, source, conversation_id, created_at, ended_at`;

export async function loadJourney(ctx: GraphQLContext, matchId: string): Promise<JourneyModel | null> {
  const viewer = requireViewer(ctx);
  return ctx.db.asUser(viewer.id, async (q) => {
    const match = await q.one<MatchModel>(`select ${MATCH_COLUMNS} from public.matches where id = $1`, [matchId]);
    if (!match) return null;
    const progress = await q.one<ProgressRow>(
      `select match_id, stage, paused, hidden_by_a, hidden_by_b, relationship_status, proposed_status, proposed_by, anniversary_on, reminders_enabled
       from public.connection_progress where match_id = $1`,
      [matchId],
    );
    if (!progress) return null;
    const milestones = await q.query<MilestoneRow>(
      `select key, kind, confirmed_by_a, confirmed_by_b, achieved_at from public.connection_milestones where match_id = $1`,
      [matchId],
    );
    return { match, progress, milestones };
  });
}

async function memberMatch(ctx: GraphQLContext, matchId: string, requireActive = true): Promise<{ match: MatchModel; side: "a" | "b"; otherId: string }> {
  const viewer = requireViewer(ctx);
  const match = await ctx.db.asUser(viewer.id, (q) => q.one<MatchModel>(`select ${MATCH_COLUMNS} from public.matches where id = $1`, [assertUuid(matchId, "match id")]));
  if (!match) throw notFound("That connection");
  if (requireActive && match.ended_at) throw forbidden("This connection has ended.");
  const side = match.user_a === viewer.id ? "a" : "b";
  return { match, side, otherId: side === "a" ? match.user_b : match.user_a };
}

async function displayName(q: Queryable, userId: string): Promise<string> {
  return (await q.one<{ display_name: string }>(`select display_name from public.profiles where user_id = $1`, [userId]))?.display_name ?? "Your connection";
}

async function journeyOrThrow(ctx: GraphQLContext, matchId: string): Promise<JourneyModel> {
  const j = await loadJourney(ctx, matchId);
  if (!j) throw notFound("That connection journey");
  return j;
}

async function loadChallenge(q: Queryable, id: string): Promise<ChallengeModel | null> {
  return q.one<ChallengeModel>(`select id, slug, title, description, audience, icon, questions from public.challenges where id = $1`, [id]);
}

export const journeyResolvers: Resolvers = {
  ConnectionJourney: {
    matchId: (j) => j.match.id,
    mode: (j) => j.match.mode,
    stage: (j) => j.progress.stage,
    stageKey: (j) => STAGES[j.progress.stage - 1]!.key,
    stages: (j) => STAGES.map((s) => ({ ...s, reached: j.progress.stage >= s.stage })),
    milestones: (j, _a, ctx) => {
      const mineIsA = j.match.user_a === ctx.viewer?.id;
      const friendship = j.match.mode === "FRIENDSHIP";
      return [...SYSTEM_MILESTONES, ...MUTUAL_MILESTONES].map((key) => {
        const row = j.milestones.find((m) => m.key === key);
        const info = MILESTONE_INFO[key];
        const mutual = (MUTUAL_MILESTONES as readonly string[]).includes(key);
        return {
          key,
          title: friendship && info.friendshipTitle ? info.friendshipTitle : info.title,
          description: info.description,
          kind: mutual ? "MUTUAL" : "SYSTEM",
          achieved: Boolean(row?.achieved_at),
          achievedAt: row?.achieved_at ?? null,
          confirmedByMe: row ? (mineIsA ? row.confirmed_by_a : row.confirmed_by_b) : false,
          confirmedByThem: row ? (mineIsA ? row.confirmed_by_b : row.confirmed_by_a) : false,
        };
      });
    },
    paused: (j) => j.progress.paused,
    hiddenByMe: (j, _a, ctx) => (j.match.user_a === ctx.viewer?.id ? j.progress.hidden_by_a : j.progress.hidden_by_b),
    relationshipStatus: (j) => j.progress.relationship_status as RelationshipStatus,
    proposedStatus: (j) => (j.progress.proposed_status as RelationshipStatus | null) ?? null,
    proposedByMe: (j, _a, ctx) => (j.progress.proposed_status ? j.progress.proposed_by === ctx.viewer?.id : null),
    availableStatuses: (j) => allowedStatuses(j.match.mode) as RelationshipStatus[],
    anniversaryOn: (j) => j.progress.anniversary_on,
    remindersEnabled: (j) => j.progress.reminders_enabled,
    suggestions: (j) => (j.progress.paused ? [] : journeySuggestions(j.progress.stage, j.match.mode)),
  },

  ChallengeRun: {
    challenge: async (r, _a, ctx) => {
      const c = await ctx.db.asService((q) => loadChallenge(q, r.challenge_id));
      if (!c) throw notFound("That challenge");
      return c;
    },
    matchId: (r) => r.match_id,
    startedByMe: (r, _a, ctx) => r.started_by === ctx.viewer?.id,
    completedAt: (r) => r.completed_at,
    createdAt: (r) => r.created_at,
    myAnswers: async (r, _a, ctx) => {
      const viewer = requireViewer(ctx);
      const row = await ctx.db.asUser(viewer.id, (q) =>
        q.one<{ answers: { key: string; answer: string }[] }>(`select answers from public.challenge_participants where run_id = $1 and user_id = $2`, [r.id, viewer.id]),
      );
      return row?.answers ?? [];
    },
    partnerAnswers: async (r, _a, ctx) => {
      const viewer = requireViewer(ctx);
      const rows = await ctx.db.asUser(viewer.id, (q) =>
        q.query<{ user_id: string; answers: { key: string; answer: string }[]; completed_at: Date | null }>(
          `select user_id, answers, completed_at from public.challenge_participants where run_id = $1`,
          [r.id],
        ),
      );
      const mine = rows.find((x) => x.user_id === viewer.id);
      if (!mine?.completed_at) return []; // answers stay hidden until you've finished too
      return rows.find((x) => x.user_id !== viewer.id && x.completed_at)?.answers ?? [];
    },
    iCompleted: async (r, _a, ctx) => {
      const viewer = requireViewer(ctx);
      return Boolean(
        await ctx.db.asUser(viewer.id, (q) => q.one(`select 1 from public.challenge_participants where run_id = $1 and user_id = $2 and completed_at is not null`, [r.id, viewer.id])),
      );
    },
    partnerCompleted: async (r, _a, ctx) => {
      const viewer = requireViewer(ctx);
      return Boolean(
        await ctx.db.asUser(viewer.id, (q) => q.one(`select 1 from public.challenge_participants where run_id = $1 and user_id <> $2 and completed_at is not null`, [r.id, viewer.id])),
      );
    },
  },

  Challenge: {
    questions: (c) => c.questions.map((qq) => ({ key: qq.key, prompt: qq.prompt, kind: qq.kind, options: qq.options ?? [] })),
  },

  Query: {
    connectionJourney: (_p, { matchId }, ctx) => guard(() => journeyOrThrow(ctx, assertUuid(matchId, "match id"))),
    connectionMilestones: async (_p, { matchId }, ctx) => {
      const j = await journeyOrThrow(ctx, assertUuid(matchId, "match id"));
      const resolver = journeyResolvers.ConnectionJourney!.milestones as (j: JourneyModel, a: unknown, c: GraphQLContext) => unknown;
      return resolver(j, {}, ctx) as never;
    },
    challenges: (_p, { audience }, ctx) =>
      guard(async () => {
        requireViewer(ctx);
        return ctx.db.asService((q) =>
          q.query<ChallengeModel>(
            `select id, slug, title, description, audience, icon, questions from public.challenges
             where active and ($1::text is null or audience = $1 or audience = 'ANY') order by title`,
            [audience ?? null],
          ),
        );
      }),
    challengeRuns: (_p, { matchId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<ChallengeRunModel>(
            `select id, challenge_id, match_id, started_by, completed_at, created_at from public.challenge_runs where match_id = $1 order by created_at desc`,
            [assertUuid(matchId, "match id")],
          ),
        );
      }),
    myStreaks: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const { rows, enabled } = await ctx.db.asUser(viewer.id, async (q) => ({
          rows: await q.query<{ kind: StreakKind; current_count: number; longest_count: number; last_activity_on: string | null }>(
            `select kind, current_count, longest_count, last_activity_on from public.streaks where user_id = $1 and match_id is null`,
            [viewer.id],
          ),
          enabled: (await q.one<{ streaks_enabled: boolean }>(`select streaks_enabled from public.privacy_settings where user_id = $1`, [viewer.id]))?.streaks_enabled ?? true,
        }));
        if (!enabled) return [];
        const kinds: StreakKind[] = ["VIBE_CHECK", "ACTIVITY", "CHEMISTRY", "WEEKLY_CHALLENGE"];
        return kinds.map((k) => mapStreak(k, rows.find((r) => r.kind === k) ?? null, k === "WEEKLY_CHALLENGE" ? "WEEKLY" : "DAILY"));
      }),
    myAchievements: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const results = await ctx.db.asService(async (q) => {
          const s = await q.one<Record<string, number | boolean | string | null>>(
            `select
               (select count(*)::int from public.profile_photos where user_id = $1 and deleted_at is null) as photos,
               (select count(*)::int from public.user_interests where user_id = $1) as interests,
               (select count(*)::int from public.dating_intentions where user_id = $1) as intentions,
               (select count(*)::int from public.profile_prompts where user_id = $1) as prompts,
               (select bio from public.profiles where user_id = $1) as bio,
               (select city from public.profiles where user_id = $1) as city,
               (select communication_style from public.profiles where user_id = $1) as comm,
               (select is_photo_verified from public.profiles where user_id = $1) as verified,
               exists (select 1 from public.love_dna_results where user_id = $1) as dna,
               (select count(*)::int from public.vibe_answers where user_id = $1) as vibes,
               coalesce((select longest_count from public.streaks where user_id = $1 and kind = 'VIBE_CHECK' and match_id is null), 0) as vibe_streak,
               (select count(*)::int from public.activity_participants where user_id = $1 and role = 'GUEST') as joined,
               (select count(*)::int from public.activities where host_id = $1 and status <> 'REMOVED') as hosted,
               (select count(*)::int from public.matches where (user_a = $1 or user_b = $1) and mode = 'DATING') as matches,
               (select count(*)::int from public.matches where (user_a = $1 or user_b = $1) and mode = 'FRIENDSHIP') as friendships,
               (select count(*)::int from public.gift_transactions where sender_id = $1) as gifts,
               (select count(*)::int from public.challenge_participants where user_id = $1 and completed_at is not null) as challenges,
               (select count(*)::int from public.moments where author_id = $1 and deleted_at is null) as moments`,
            [viewer.id],
          );
          const n = (k: string) => Number(s?.[k] ?? 0);
          const completion = profileCompletion({
            hasPhoto: n("photos") > 0,
            bio: (s?.bio as string | null) ?? null,
            interests: n("interests"),
            intentions: n("intentions"),
            prompts: n("prompts"),
            city: (s?.city as string | null) ?? null,
            communicationStyle: (s?.comm as string | null) ?? null,
            hasLoveDna: Boolean(s?.dna),
          });
          const evaluated = evaluateAchievements({
            profileCompletion: completion.percent,
            vibeAnswers: n("vibes"),
            longestVibeStreak: n("vibe_streak"),
            hasLoveDna: Boolean(s?.dna),
            activitiesJoined: n("joined"),
            activitiesHosted: n("hosted"),
            matches: n("matches"),
            friendships: n("friendships"),
            giftsSent: n("gifts"),
            challengesCompleted: n("challenges"),
            momentsPosted: n("moments"),
            photoVerified: Boolean(s?.verified),
          });
          for (const a of evaluated.filter((x) => x.earned)) {
            await q.query(`insert into public.user_badges (user_id, badge_key) values ($1, $2) on conflict do nothing`, [viewer.id, a.key]);
          }
          return evaluated;
        });
        ctx.loaders.badges.clear(viewer.id);
        return results;
      }),
  },

  Mutation: {
    updateConnectionProgress: (_p, { matchId, input }, ctx) =>
      guard(async () => {
        const { match, side } = await memberMatch(ctx, matchId, false);
        await ctx.db.asService(async (q) => {
          if (input.paused !== undefined && input.paused !== null) await q.query(`update public.connection_progress set paused = $2 where match_id = $1`, [match.id, input.paused]);
          if (input.hidden !== undefined && input.hidden !== null) await q.query(`update public.connection_progress set hidden_by_${side} = $2 where match_id = $1`, [match.id, input.hidden]);
          if (input.remindersEnabled !== undefined && input.remindersEnabled !== null) {
            await q.query(`update public.connection_progress set reminders_enabled = $2 where match_id = $1`, [match.id, input.remindersEnabled]);
          }
        });
        return journeyOrThrow(ctx, match.id);
      }),

    confirmMilestone: (_p, { matchId, key, confirmed }, ctx) =>
      guard(async () => {
        const { match, side, otherId } = await memberMatch(ctx, matchId);
        const since = new Date(Date.now() - 1000);
        await ctx.db.asService(async (q) => {
          await q.query(
            `insert into public.connection_milestones (match_id, key, kind, confirmed_by_${side}) values ($1, $2, 'MUTUAL', $3)
             on conflict (match_id, key) do update set confirmed_by_${side} = excluded.confirmed_by_${side}`,
            [match.id, key, confirmed],
          );
          const row = await q.one<{ confirmed_by_a: boolean; confirmed_by_b: boolean; achieved_at: Date | null }>(
            `select confirmed_by_a, confirmed_by_b, achieved_at from public.connection_milestones where match_id = $1 and key = $2`,
            [match.id, key],
          );
          const both = Boolean(row?.confirmed_by_a && row?.confirmed_by_b);
          if (both && !row?.achieved_at) {
            await q.query(`update public.connection_milestones set achieved_at = now() where match_id = $1 and key = $2`, [match.id, key]);
            await recomputeStage(q, match.id);
          }
          if (confirmed) {
            const name = await displayName(q, ctx.viewer!.id);
            await notify(q, {
              userId: otherId,
              kind: "MILESTONE",
              title: both ? `Milestone unlocked: ${MILESTONE_INFO[key as MilestoneKey].title}` : `${name} confirmed “${MILESTONE_INFO[key as MilestoneKey].title}”`,
              body: both ? "You both confirmed it." : "Confirm it too if it's true for you. There's no pressure either way.",
              link: `/app/matches/${match.id}`,
            });
          }
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [otherId], since);
        return journeyOrThrow(ctx, match.id);
      }),

    updateRelationshipStatus: (_p, { matchId, status }, ctx) =>
      guard(async () => {
        const { match, otherId } = await memberMatch(ctx, matchId);
        const since = new Date(Date.now() - 1000);
        await ctx.db.asService(async (q) => {
          const p = await q.one<{ relationship_status: string; proposed_status: string | null; proposed_by: string | null }>(
            `select relationship_status, proposed_status, proposed_by from public.connection_progress where match_id = $1 for update`,
            [match.id],
          );
          if (!p) throw notFound("That connection journey");
          let result;
          try {
            result = proposeStatus(match.mode as ConnectionMode, { relationshipStatus: p.relationship_status, proposedStatus: p.proposed_status, proposedBy: p.proposed_by }, ctx.viewer!.id, status);
          } catch (e) {
            throw badInput((e as Error).message);
          }
          await q.query(
            `update public.connection_progress set relationship_status = $2, proposed_status = $3, proposed_by = $4, proposed_at = case when $3::text is null then null else now() end where match_id = $1`,
            [match.id, result.state.relationshipStatus, result.state.proposedStatus, result.state.proposedBy],
          );
          await recomputeStage(q, match.id);
          const name = await displayName(q, ctx.viewer!.id);
          if (result.outcome === "PROPOSED") {
            await notify(q, {
              userId: otherId,
              kind: "STATUS_PROPOSAL",
              title: `${name} suggested “${RELATIONSHIP_STATUS_LABEL[status]}”`,
              body: "It only changes if you agree too. Take your time.",
              link: `/app/matches/${match.id}`,
            });
          } else if (result.outcome === "ACCEPTED") {
            await notify(q, { userId: otherId, kind: "STATUS_ACCEPTED", title: `You're now “${RELATIONSHIP_STATUS_LABEL[status]}”`, body: "You both agreed.", link: `/app/matches/${match.id}` });
          }
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [otherId], since);
        return journeyOrThrow(ctx, match.id);
      }),

    respondToRelationshipStatus: (_p, { matchId, accept }, ctx) =>
      guard(async () => {
        const { match, otherId } = await memberMatch(ctx, matchId);
        const since = new Date(Date.now() - 1000);
        await ctx.db.asService(async (q) => {
          const p = await q.one<{ relationship_status: string; proposed_status: string | null; proposed_by: string | null }>(
            `select relationship_status, proposed_status, proposed_by from public.connection_progress where match_id = $1 for update`,
            [match.id],
          );
          if (!p) throw notFound("That connection journey");
          const result = respondToStatus({ relationshipStatus: p.relationship_status, proposedStatus: p.proposed_status, proposedBy: p.proposed_by }, ctx.viewer!.id, accept);
          await q.query(`update public.connection_progress set relationship_status = $2, proposed_status = $3, proposed_by = $4 where match_id = $1`, [
            match.id,
            result.state.relationshipStatus,
            result.state.proposedStatus,
            result.state.proposedBy,
          ]);
          await recomputeStage(q, match.id);
          if (result.outcome === "ACCEPTED") {
            await notify(q, {
              userId: otherId,
              kind: "STATUS_ACCEPTED",
              title: `You're now “${RELATIONSHIP_STATUS_LABEL[result.state.relationshipStatus]}”`,
              body: "You both agreed.",
              link: `/app/matches/${match.id}`,
            });
          }
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [otherId], since);
        return journeyOrThrow(ctx, match.id);
      }),

    setAnniversary: (_p, { matchId, date }, ctx) =>
      guard(async () => {
        const { match } = await memberMatch(ctx, matchId);
        if (date && Date.parse(`${date}T00:00:00Z`) > Date.now()) throw badInput("Anniversaries can't be in the future.");
        await ctx.db.asService((q) => q.query(`update public.connection_progress set anniversary_on = $2 where match_id = $1`, [match.id, date ?? null]));
        return journeyOrThrow(ctx, match.id);
      }),

    startChallenge: (_p, { challengeId, matchId }, ctx) =>
      guard(async () => {
        const { match, otherId } = await memberMatch(ctx, matchId);
        const since = new Date(Date.now() - 1000);
        const run = await ctx.db.asService(async (q) => {
          const challenge = await loadChallenge(q, assertUuid(challengeId, "challenge id"));
          if (!challenge) throw notFound("That challenge");
          if (challenge.audience === "DATING" && match.mode !== "DATING") throw badInput("That challenge is for dating connections.");
          const open = await q.one<ChallengeRunModel>(
            `select id, challenge_id, match_id, started_by, completed_at, created_at from public.challenge_runs
             where challenge_id = $1 and match_id = $2 and completed_at is null`,
            [challenge.id, match.id],
          );
          if (open) return open;
          const created = await q.one<ChallengeRunModel>(
            `insert into public.challenge_runs (challenge_id, match_id, started_by) values ($1, $2, $3)
             returning id, challenge_id, match_id, started_by, completed_at, created_at`,
            [challenge.id, match.id, ctx.viewer!.id],
          );
          const name = await displayName(q, ctx.viewer!.id);
          if (match.conversation_id) {
            await q.query(`insert into public.messages (conversation_id, sender_id, kind, body, metadata) values ($1, $2, 'CHALLENGE', $3, $4::jsonb)`, [
              match.conversation_id,
              ctx.viewer!.id,
              `${name} started “${challenge.title}”. Answer to see each other's responses.`,
              JSON.stringify({ runId: created!.id, challengeSlug: challenge.slug }),
            ]);
          }
          await notify(q, { userId: otherId, kind: "CHALLENGE", title: `${name} started “${challenge.title}”`, body: "Answer to reveal each other's responses.", link: `/app/matches/${match.id}` });
          return created!;
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [otherId], since);
        return run;
      }),

    completeChallenge: (_p, { runId, answers }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const run = await ctx.db.asUser(viewer.id, (q) =>
          q.one<ChallengeRunModel>(`select id, challenge_id, match_id, started_by, completed_at, created_at from public.challenge_runs where id = $1`, [assertUuid(runId, "challenge id")]),
        );
        if (!run || !run.match_id) throw notFound("That challenge");
        const { match, otherId } = await memberMatch(ctx, run.match_id);
        const since = new Date(Date.now() - 1000);
        const updated = await ctx.db.asService(async (q) => {
          // Lock the run so two people finishing together are counted one after the other.
          const locked = await q.one<{ completed_at: Date | null }>(`select completed_at from public.challenge_runs where id = $1 for update`, [run.id]);
          const challenge = await loadChallenge(q, run.challenge_id);
          if (!challenge || !locked) throw notFound("That challenge");
          const clean = challenge.questions.map((question) => {
            const a = answers.find((x) => x.key === question.key);
            const value = a?.answer.trim() ?? "";
            if (!value) throw badInput(`Answer “${question.prompt}”.`);
            if (value.length > 300) throw badInput("Keep answers under 300 characters.");
            if (question.kind === "CHOICE" && question.options && !question.options.includes(value)) throw badInput(`Pick one of the options for “${question.prompt}”.`);
            if (screenText(value).verdict === "BLOCK") throw badInput("One of your answers looks like spam.");
            return { key: question.key, answer: value };
          });
          await q.query(
            `insert into public.challenge_participants (run_id, user_id, answers, completed_at) values ($1, $2, $3::jsonb, now())
             on conflict (run_id, user_id) do update set answers = excluded.answers, completed_at = now()`,
            [run.id, viewer.id, JSON.stringify(clean)],
          );
          const done = await q.one<{ n: number }>(`select count(*)::int as n from public.challenge_participants where run_id = $1 and completed_at is not null`, [run.id]);
          if ((done?.n ?? 0) >= 2 && !locked.completed_at) {
            await q.query(`update public.challenge_runs set completed_at = now() where id = $1`, [run.id]);
            await recordMilestone(q, match.id, "FIRST_CHALLENGE");
            await notify(q, { userId: otherId, kind: "CHALLENGE", title: `“${challenge.title}” complete`, body: "See each other's answers now.", link: `/app/matches/${match.id}` });
          }
          return q.one<ChallengeRunModel>(`select id, challenge_id, match_id, started_by, completed_at, created_at from public.challenge_runs where id = $1`, [run.id]);
        });
        await recordStreak(ctx.db, viewer.id, "WEEKLY_CHALLENGE");
        await publishNotificationsSince(ctx.db, ctx.pubsub, [otherId], since);
        return updated!;
      }),
  },
};
