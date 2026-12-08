import {
  applyAccept,
  applyAdvance,
  applyReveal,
  CHEMISTRY_QUEUE,
  CHEMISTRY_STAGES,
  chemistryAlias,
  STAGE_PROMPTS,
  type ChemistrySessionState,
  type ChemistryStage,
} from "@/server/domain/chemistry";
import { screenText } from "@/server/domain/moderation";
import type { Queryable } from "@/server/db";
import { notify, publishNotificationsSince } from "@/server/services/activityLog";
import { discoverForMode } from "@/server/services/discovery";
import { recordStreak } from "@/server/services/engagement";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { badInput, forbidden, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { ChemistrySessionModel } from "../models";
import { assertUuid } from "../util";

const SESSION_COLUMNS = `id, user_a, user_b, stage, advance_a, advance_b, reveal_a, reveal_b, accept_a, accept_b, match_id, created_at, updated_at`;

interface AnswerRow {
  user_id: string;
  stage: string;
  question_key: string;
  answer: string;
}

function toState(s: ChemistrySessionModel): ChemistrySessionState {
  return { stage: s.stage, advanceA: s.advance_a, advanceB: s.advance_b, revealA: s.reveal_a, revealB: s.reveal_b, acceptA: s.accept_a, acceptB: s.accept_b };
}

async function persistState(q: Queryable, id: string, st: ChemistrySessionState) {
  await q.query(
    `update public.chemistry_sessions set stage = $2, advance_a = $3, advance_b = $4, reveal_a = $5, reveal_b = $6, accept_a = $7, accept_b = $8 where id = $1`,
    [id, st.stage, st.advanceA, st.advanceB, st.revealA, st.revealB, st.acceptA, st.acceptB],
  );
}

async function answersFor(q: Queryable, sessionId: string): Promise<AnswerRow[]> {
  return q.query<AnswerRow>(`select user_id, stage, question_key, answer from public.chemistry_answers where session_id = $1`, [sessionId]);
}

async function memberSession(ctx: GraphQLContext, sessionId: string) {
  const viewer = requireViewer(ctx);
  const s = await ctx.db.asUser(viewer.id, (q) =>
    q.one<ChemistrySessionModel>(`select ${SESSION_COLUMNS} from public.chemistry_sessions where id = $1`, [assertUuid(sessionId, "session id")]),
  );
  if (!s) throw notFound("That chemistry session");
  const side: "A" | "B" = s.user_a === viewer.id ? "A" : "B";
  return { s, side, partnerId: side === "A" ? s.user_b : s.user_a, viewerId: viewer.id };
}

/** Fresh, row-locked state. Consent changes must never be computed from a stale read. */
async function lockSession(q: Queryable, id: string): Promise<ChemistrySessionModel> {
  const s = await q.one<ChemistrySessionModel>(`select ${SESSION_COLUMNS} from public.chemistry_sessions where id = $1 for update`, [id]);
  if (!s) throw notFound("That chemistry session");
  return s;
}

async function reload(ctx: GraphQLContext, id: string): Promise<ChemistrySessionModel> {
  const viewer = requireViewer(ctx);
  const s = await ctx.db.asUser(viewer.id, (q) => q.one<ChemistrySessionModel>(`select ${SESSION_COLUMNS} from public.chemistry_sessions where id = $1`, [id]));
  if (!s) throw notFound("That chemistry session");
  return s;
}

/** Create the dating match once both people accept. */
async function connect(q: Queryable, s: ChemistrySessionModel): Promise<string> {
  const a = s.user_a < s.user_b ? s.user_a : s.user_b;
  const b = s.user_a < s.user_b ? s.user_b : s.user_a;
  // Two people hold one connection at a time: if they already have one, the session joins it.
  const active = await q.one<{ id: string }>(`select id from public.matches where user_a = $1 and user_b = $2 and ended_at is null`, [a, b]);
  if (active) {
    await q.query(`update public.chemistry_sessions set match_id = $2 where id = $1`, [s.id, active.id]);
    return active.id;
  }
  const existing = await q.one<{ id: string }>(`select id from public.matches where user_a = $1 and user_b = $2 and mode = 'DATING'`, [a, b]);
  const conv = await q.one<{ id: string }>(`insert into public.conversations (kind) values ('MATCH') returning id`);
  let matchId: string;
  if (existing) {
    await q.query(`update public.matches set ended_at = null, ended_by = null, end_reason = null, conversation_id = $2, source = 'CHEMISTRY', created_at = now() where id = $1`, [
      existing.id,
      conv!.id,
    ]);
    await q.query(`delete from public.connection_progress where match_id = $1`, [existing.id]);
    await q.query(`delete from public.connection_milestones where match_id = $1`, [existing.id]);
    matchId = existing.id;
  } else {
    matchId = (await q.one<{ id: string }>(`insert into public.matches (user_a, user_b, mode, source, conversation_id) values ($1, $2, 'DATING', 'CHEMISTRY', $3) returning id`, [a, b, conv!.id]))!.id;
  }
  await q.query(`insert into public.conversation_members (conversation_id, user_id) values ($1, $2), ($1, $3)`, [conv!.id, a, b]);
  await q.query(`insert into public.connection_progress (match_id) values ($1)`, [matchId]);
  await q.query(`insert into public.connection_milestones (match_id, key, kind, achieved_at) values ($1, 'SPARK', 'SYSTEM', now())`, [matchId]);
  await q.query(`update public.chemistry_sessions set match_id = $2 where id = $1`, [s.id, matchId]);
  for (const u of [a, b]) {
    await notify(q, { userId: u, kind: "NEW_MATCH", title: "Chemistry confirmed", body: "You both chose to connect. Your chat is open.", link: `/app/matches/${matchId}` });
  }
  return matchId;
}

async function queueStatus(db: GraphQLContext["db"], userId: string) {
  const row = await db.asService((q) =>
    q.one<{ paused: boolean; joined_at: Date; waiting: number }>(
      `select paused, joined_at, floor(extract(epoch from (now() - joined_at)))::int as waiting from public.chemistry_queue where user_id = $1`,
      [userId],
    ),
  );
  return row ? { queued: true, paused: row.paused, joinedAt: row.joined_at, waitingSeconds: Math.max(0, row.waiting) } : { queued: false, paused: false, joinedAt: null, waitingSeconds: 0 };
}

export const chemistryResolvers: Resolvers = {
  ChemistrySession: {
    stageNumber: (s) => CHEMISTRY_STAGES.indexOf(s.stage) + 1,
    partner: async (s, _a, ctx) => {
      const viewerId = requireViewer(ctx).id;
      const partnerId = s.user_a === viewerId ? s.user_b : s.user_a;
      const revealed = s.reveal_a && s.reveal_b;
      const alias = chemistryAlias(s.id, partnerId);
      const [mine, theirs] = await Promise.all([
        ctx.db.asService((q) => q.query<{ interest_id: string }>(`select interest_id from public.user_interests where user_id = $1`, [viewerId])),
        ctx.db.asService((q) => q.query<{ interest_id: string }>(`select interest_id from public.user_interests where user_id = $1`, [partnerId])),
      ]);
      const set = new Set(mine.map((r) => r.interest_id));
      return {
        alias,
        avatarSeed: revealed ? partnerId : alias,
        revealed,
        profile: revealed ? await ctx.loaders.profile.load(partnerId) : null,
        sharedInterestCount: theirs.filter((r) => set.has(r.interest_id)).length,
      };
    },
    prompts: async (s, _a, ctx) => {
      const viewerId = requireViewer(ctx).id;
      const answers = await ctx.db.asService((q) => answersFor(q, s.id));
      return STAGE_PROMPTS[s.stage].map((p) => {
        const mine = answers.find((a) => a.user_id === viewerId && a.question_key === p.key);
        const theirs = answers.find((a) => a.user_id !== viewerId && a.question_key === p.key);
        return {
          key: p.key,
          prompt: p.prompt,
          kind: p.kind,
          options: p.options ?? [],
          optional: Boolean(p.optional),
          myAnswer: mine?.answer ?? null,
          partnerAnswer: mine && theirs ? theirs.answer : null,
          partnerAnswered: Boolean(theirs),
        };
      });
    },
    history: async (s, _a, ctx) => {
      const viewerId = requireViewer(ctx).id;
      const answers = await ctx.db.asService((q) => answersFor(q, s.id));
      const current = CHEMISTRY_STAGES.indexOf(s.stage);
      return CHEMISTRY_STAGES.slice(0, current).flatMap((stage) =>
        STAGE_PROMPTS[stage as ChemistryStage].map((p) => {
          const mine = answers.find((a) => a.user_id === viewerId && a.question_key === p.key);
          const theirs = answers.find((a) => a.user_id !== viewerId && a.question_key === p.key);
          return {
            key: p.key,
            prompt: p.prompt,
            kind: p.kind,
            options: p.options ?? [],
            optional: Boolean(p.optional),
            myAnswer: mine?.answer ?? null,
            partnerAnswer: mine && theirs ? theirs.answer : null,
            partnerAnswered: Boolean(theirs),
          };
        }),
      );
    },
    iAdvanced: (s, _a, ctx) => (s.user_a === ctx.viewer?.id ? s.advance_a : s.advance_b),
    partnerAdvanced: (s, _a, ctx) => (s.user_a === ctx.viewer?.id ? s.advance_b : s.advance_a),
    iRevealed: (s, _a, ctx) => (s.user_a === ctx.viewer?.id ? s.reveal_a : s.reveal_b),
    partnerRevealed: (s, _a, ctx) => (s.user_a === ctx.viewer?.id ? s.reveal_b : s.reveal_a),
    iAccepted: (s, _a, ctx) => (s.user_a === ctx.viewer?.id ? s.accept_a : s.accept_b),
    partnerAccepted: (s, _a, ctx) => (s.user_a === ctx.viewer?.id ? s.accept_b : s.accept_a),
    matchId: (s) => s.match_id,
    matchingAnswers: async (s, _a, ctx) => {
      const rows = await ctx.db.asService((q) => answersFor(q, s.id));
      const choiceKeys = Object.values(STAGE_PROMPTS).flat().filter((p) => p.kind === "CHOICE").map((p) => p.key);
      return choiceKeys.filter((key) => {
        const pair = rows.filter((r) => r.question_key === key);
        return pair.length === 2 && pair[0]!.answer === pair[1]!.answer;
      }).length;
    },
    createdAt: (s) => s.created_at,
    updatedAt: (s) => s.updated_at,
  },

  Query: {
    chemistrySessions: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) =>
          q.query<ChemistrySessionModel>(`select ${SESSION_COLUMNS} from public.chemistry_sessions where stage <> 'ENDED' order by updated_at desc limit 10`),
        );
      }),
    chemistrySession: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) => q.one<ChemistrySessionModel>(`select ${SESSION_COLUMNS} from public.chemistry_sessions where id = $1`, [assertUuid(id, "session id")]));
      }),
    chemistryQueued: async (_p, _a, ctx) => {
      const viewer = requireViewer(ctx);
      return Boolean(await ctx.db.asService((q) => q.one(`select 1 from public.chemistry_queue where user_id = $1`, [viewer.id])));
    },
    chemistryQueue: async (_p, _a, ctx) => queueStatus(ctx.db, requireViewer(ctx).id),
  },

  Mutation: {
    startChemistrySession: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const profile = await ctx.loaders.profile.load(viewer.id);
        if (!profile?.dating_enabled) throw badInput("Chemistry Mode is part of dating. Switch on dating mode to try it.");
        const active = await ctx.db.asUser(viewer.id, (q) =>
          q.one<ChemistrySessionModel>(`select ${SESSION_COLUMNS} from public.chemistry_sessions where stage not in ('ENDED', 'CONNECTED') order by created_at desc limit 1`),
        );
        if (active) {
          await ctx.db.asService((q) => q.query(`delete from public.chemistry_queue where user_id = $1`, [viewer.id]));
          return { session: active, queued: false, message: "You already have a chemistry session in progress.", status: await queueStatus(ctx.db, viewer.id) };
        }
        // Housekeeping: drop abandoned queue entries and sessions nobody is touching any more.
        await ctx.db.asService(async (q) => {
          await q.query(`delete from public.chemistry_queue where joined_at < now() - make_interval(hours => $1)`, [CHEMISTRY_QUEUE.expireHours]);
          await q.query(
            `update public.chemistry_sessions set stage = 'ENDED' where stage not in ('ENDED', 'CONNECTED') and updated_at < now() - make_interval(days => $1)`,
            [CHEMISTRY_QUEUE.sessionIdleDays],
          );
        });
        const { ranked } = await discoverForMode(ctx.db, viewer.id, "DATING", { limit: 60 });
        const since = new Date(Date.now() - 1000);
        let partnerId: string | null = null;
        const sessionId = await ctx.db.asService(async (q) => {
          // One entry per person. Joining again keeps the original place in line, resumes a pause and checks in.
          await q.query(
            `insert into public.chemistry_queue (user_id) values ($1)
             on conflict (user_id) do update set paused = false, heartbeat_at = now()`,
            [viewer.id],
          );
          const queued = await q.query<{ user_id: string }>(
            `select user_id from public.chemistry_queue
             where user_id <> $1 and not paused and heartbeat_at > now() - make_interval(mins => $2)
             order by joined_at`,
            [viewer.id, CHEMISTRY_QUEUE.staleMinutes],
          );
          const queuedSet = new Set(queued.map((r) => r.user_id));
          const previous = new Set(
            (await q.query<{ other: string }>(`select case when user_a = $1 then user_b else user_a end as other from public.chemistry_sessions where user_a = $1 or user_b = $1`, [viewer.id])).map(
              (r) => r.other,
            ),
          );
          // Try candidates in rank order; claiming deletes the row, so two people can never take the same partner.
          for (const candidate of ranked.filter((r) => queuedSet.has(r.userId) && !previous.has(r.userId))) {
            const claimed = await q.query<{ user_id: string }>(`delete from public.chemistry_queue where user_id = $1 and not paused returning user_id`, [candidate.userId]);
            if (!claimed.length) continue;
            const mine = await q.query<{ user_id: string }>(`delete from public.chemistry_queue where user_id = $1 returning user_id`, [viewer.id]);
            if (!mine.length) {
              // I left (or was matched) in the meantime: put the partner back untouched.
              await q.query(`insert into public.chemistry_queue (user_id) values ($1) on conflict do nothing`, [candidate.userId]);
              return null;
            }
            partnerId = candidate.userId;
            const row = await q.one<{ id: string }>(`insert into public.chemistry_sessions (user_a, user_b) values ($1, $2) returning id`, [viewer.id, candidate.userId]);
            await notify(q, { userId: candidate.userId, kind: "CHEMISTRY", title: "A blind introduction is waiting", body: "Someone compatible is ready to play Chemistry with you.", link: `/app/chemistry/${row!.id}` });
            return row!.id;
          }
          return null;
        });
        if (!sessionId) {
          return {
            session: null,
            queued: true,
            message: "You're in the queue. We'll introduce you as soon as someone compatible is ready.",
            status: await queueStatus(ctx.db, viewer.id),
          };
        }
        await publishNotificationsSince(ctx.db, ctx.pubsub, partnerId ? [partnerId] : [], since);
        return { session: await reload(ctx, sessionId), queued: false, message: "You've been introduced. Say hello, anonymously.", status: await queueStatus(ctx.db, viewer.id) };
      }),

    leaveChemistryQueue: async (_p, _a, ctx) => {
      const viewer = requireViewer(ctx);
      await ctx.db.asService((q) => q.query(`delete from public.chemistry_queue where user_id = $1`, [viewer.id]));
      return true;
    },

    pauseChemistryQueue: async (_p, _a, ctx) => {
      const viewer = requireViewer(ctx);
      await ctx.db.asService((q) => q.query(`update public.chemistry_queue set paused = true where user_id = $1`, [viewer.id]));
      return queueStatus(ctx.db, viewer.id);
    },

    submitChemistryAnswer: (_p, { sessionId, questionKey, answer }, ctx) =>
      guard(async () => {
        const { s, viewerId } = await memberSession(ctx, sessionId);
        if (s.stage === "ENDED" || s.stage === "CONNECTED") throw badInput("This session has finished.");
        const prompt = STAGE_PROMPTS[s.stage].find((p) => p.key === questionKey);
        if (!prompt) throw badInput("That question isn't part of this stage.");
        const value = answer.trim();
        if (!value || value.length > 500) throw badInput("Answers need to be between 1 and 500 characters.");
        if (prompt.kind === "CHOICE" && !prompt.options?.includes(value)) throw badInput("Pick one of the options.");
        // Anonymity until both reveal: no social handles, @mentions or phone-number-like digit runs.
        if (screenText(value).verdict === "BLOCK" || /instagram|snapchat|whatsapp|telegram|tiktok|(^|\s)@\w{3,}|\d{7,}/i.test(value)) {
          throw badInput("Keep it anonymous for now: no handles, contact details or links until you've both revealed.");
        }
        await ctx.db.asService(async (q) => {
          const current = await lockSession(q, s.id);
          if (current.stage !== s.stage) throw badInput("This session has moved on. Refresh to continue.");
          const partnerAnswered = await q.one(`select 1 from public.chemistry_answers where session_id = $1 and user_id <> $2 and question_key = $3`, [s.id, viewerId, questionKey]);
          await q.query(
            `insert into public.chemistry_answers (session_id, user_id, stage, question_key, answer) values ($1, $2, $3, $4, $5)
             on conflict (session_id, user_id, question_key) do update set answer = excluded.answer
             where not $6::boolean`,
            [s.id, viewerId, s.stage, questionKey, value, Boolean(partnerAnswered)],
          );
        });
        return reload(ctx, s.id);
      }),

    advanceChemistryStage: (_p, { sessionId }, ctx) =>
      guard(async () => {
        const { s: seen, side, partnerId, viewerId } = await memberSession(ctx, sessionId);
        const since = new Date(Date.now() - 1000);
        await ctx.db.asService(async (q) => {
          const s = await lockSession(q, seen.id);
          const answers = await answersFor(q, s.id);
          const keys = (u: string) => new Set(answers.filter((a) => a.user_id === u && a.stage === s.stage).map((a) => a.question_key));
          let next: ChemistrySessionState;
          try {
            next = applyAdvance(toState(s), side, keys(s.user_a), keys(s.user_b));
          } catch (e) {
            throw badInput((e as Error).message);
          }
          await persistState(q, s.id, next);
          if (next.stage !== s.stage) {
            await notify(q, { userId: partnerId, kind: "CHEMISTRY", title: "Your chemistry session moved forward", body: "You both chose to continue.", link: `/app/chemistry/${s.id}` });
          }
        });
        await recordStreak(ctx.db, viewerId, "CHEMISTRY");
        await publishNotificationsSince(ctx.db, ctx.pubsub, [partnerId], since);
        return reload(ctx, seen.id);
      }),

    revealProfile: (_p, { sessionId }, ctx) =>
      guard(async () => {
        const { s: seen, side, partnerId } = await memberSession(ctx, sessionId);
        const since = new Date(Date.now() - 1000);
        await ctx.db.asService(async (q) => {
          const s = await lockSession(q, seen.id);
          let next: ChemistrySessionState;
          try {
            next = applyReveal(toState(s), side);
          } catch (e) {
            throw badInput((e as Error).message);
          }
          await persistState(q, s.id, next);
          await notify(q, {
            userId: partnerId,
            kind: "CHEMISTRY",
            title: next.revealA && next.revealB ? "Profiles revealed" : "Your chemistry partner is ready to reveal",
            body: next.revealA && next.revealB ? "You both chose to reveal. Take a look!" : "Reveal yours too only if you want to.",
            link: `/app/chemistry/${s.id}`,
          });
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [partnerId], since);
        return reload(ctx, seen.id);
      }),

    acceptChemistryConnection: (_p, { sessionId }, ctx) =>
      guard(async () => {
        const { s: seen, side, partnerId } = await memberSession(ctx, sessionId);
        const since = new Date(Date.now() - 1000);
        await ctx.db.asService(async (q) => {
          const s = await lockSession(q, seen.id);
          let next: ChemistrySessionState;
          try {
            next = applyAccept(toState(s), side);
          } catch (e) {
            throw badInput((e as Error).message);
          }
          await persistState(q, s.id, next);
          if (next.stage === "CONNECTED") await connect(q, { ...s, stage: next.stage });
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [partnerId, requireViewer(ctx).id], since, requireViewer(ctx).id);
        return reload(ctx, seen.id);
      }),

    endChemistrySession: (_p, { sessionId }, ctx) =>
      guard(async () => {
        const { s, viewerId } = await memberSession(ctx, sessionId);
        await ctx.db.asService(async (q) => {
          const current = await lockSession(q, s.id);
          if (current.stage === "CONNECTED") throw forbidden("You're already connected. You can end it from the match page.");
          await q.query(`update public.chemistry_sessions set stage = 'ENDED', ended_by = $2 where id = $1`, [s.id, viewerId]);
        });
        return true;
      }),
  },
};
