import "server-only";
import type { Database, Queryable } from "@/server/db";
import { computeStage, type MilestoneKey } from "@/server/domain/journey";
import { applyStreakActivity, displayCount, isActiveToday, STREAK_REWARDS, toIsoDate, type StreakKind } from "@/server/domain/streaks";
import type { Streak } from "@/server/graphql/generated/resolvers-types";
import { notify } from "./activityLog";

/** Streak + reward bookkeeping, and objective Connection Journey milestones. */

interface StreakRow {
  current_count: number;
  longest_count: number;
  last_activity_on: string | null;
}

export function mapStreak(kind: StreakKind, row: StreakRow | null, cadence: "DAILY" | "WEEKLY" = "DAILY"): Streak {
  const today = toIsoDate(new Date());
  const state = { currentCount: row?.current_count ?? 0, longestCount: row?.longest_count ?? 0, lastActivityOn: row?.last_activity_on ?? null };
  return {
    kind,
    currentCount: displayCount(state, today, cadence),
    longestCount: state.longestCount,
    lastActivityOn: state.lastActivityOn,
    activeToday: isActiveToday(state, today, cadence),
  };
}

export async function streaksEnabled(q: Queryable, userId: string): Promise<boolean> {
  const row = await q.one<{ streaks_enabled: boolean }>(`select streaks_enabled from public.privacy_settings where user_id = $1`, [userId]);
  return row?.streaks_enabled ?? true;
}

/**
 * Records activity for a streak (service role). Returns null when the user has
 * streaks switched off. Rewards are small free gifts at transparent milestones.
 */
export async function recordStreak(
  db: Database,
  userId: string,
  kind: StreakKind,
  opts: { matchId?: string | null; cadence?: "DAILY" | "WEEKLY" } = {},
): Promise<{ streak: Streak; reward: string | null } | null> {
  const cadence = opts.cadence ?? (kind === "WEEKLY_CHALLENGE" ? "WEEKLY" : "DAILY");
  return db.asService(async (q) => {
    if (!(await streaksEnabled(q, userId))) return null;
    const matchId = opts.matchId ?? null;
    const existing = await q.one<StreakRow & { id: string }>(
      `select id, current_count, longest_count, last_activity_on from public.streaks
       where user_id = $1 and kind = $2 and coalesce(match_id, '00000000-0000-0000-0000-000000000000'::uuid) = coalesce($3::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
       for update`,
      [userId, kind, matchId],
    );
    const today = toIsoDate(new Date());
    const { state, outcome } = applyStreakActivity(
      { currentCount: existing?.current_count ?? 0, longestCount: existing?.longest_count ?? 0, lastActivityOn: existing?.last_activity_on ?? null },
      today,
      cadence,
    );
    if (existing) {
      await q.query(`update public.streaks set current_count = $2, longest_count = $3, last_activity_on = $4, updated_at = now() where id = $1`, [
        existing.id, state.currentCount, state.longestCount, state.lastActivityOn,
      ]);
    } else {
      await q.query(`insert into public.streaks (user_id, kind, match_id, current_count, longest_count, last_activity_on) values ($1,$2,$3,$4,$5,$6)`, [
        userId, kind, matchId, state.currentCount, state.longestCount, state.lastActivityOn,
      ]);
    }
    let reward: string | null = null;
    const rule = STREAK_REWARDS[state.currentCount];
    if (rule && outcome !== "ALREADY_COUNTED" && kind === "VIBE_CHECK") {
      const gift = await q.one<{ id: string; name: string }>(`select id, name from public.gifts where slug = $1 and active`, [rule.giftSlug]);
      if (gift) {
        await q.query(
          `insert into public.gift_inventory (user_id, gift_id, quantity) values ($1, $2, $3)
           on conflict (user_id, gift_id) do update set quantity = public.gift_inventory.quantity + excluded.quantity, updated_at = now()`,
          [userId, gift.id, rule.quantity],
        );
        reward = `${rule.quantity} × ${gift.name} added to your gifts for a ${state.currentCount}-day streak`;
        await notify(q, { userId, kind: "REWARD", title: "Streak reward unlocked", body: reward, link: "/app/gifts" });
      }
    }
    return { streak: mapStreak(kind, { current_count: state.currentCount, longest_count: state.longestCount, last_activity_on: state.lastActivityOn }, cadence), reward };
  });
}

/**
 * Records an objective SYSTEM milestone for a match and recomputes the stage
 * (monotonic). Must be called with a service-role Queryable.
 */
export async function recordMilestone(q: Queryable, matchId: string, key: MilestoneKey): Promise<void> {
  await q.query(
    `insert into public.connection_milestones (match_id, key, kind, achieved_at) values ($1, $2, 'SYSTEM', now())
     on conflict (match_id, key) do nothing`,
    [matchId, key],
  );
  await recomputeStage(q, matchId);
}

export async function recomputeStage(q: Queryable, matchId: string): Promise<number> {
  const progress = await q.one<{ stage: number; relationship_status: string }>(
    `select stage, relationship_status from public.connection_progress where match_id = $1`,
    [matchId],
  );
  if (!progress) return 1;
  const milestones = await q.query<{ key: string; kind: "SYSTEM" | "MUTUAL"; achieved_at: Date | null }>(
    `select key, kind, achieved_at from public.connection_milestones where match_id = $1`,
    [matchId],
  );
  const stage = computeStage(
    milestones.map((m) => ({ key: m.key, kind: m.kind, achieved: m.achieved_at !== null })),
    progress.relationship_status,
    progress.stage,
  );
  if (stage !== progress.stage) await q.query(`update public.connection_progress set stage = $2 where match_id = $1`, [matchId, stage]);
  return stage;
}

/** Message-driven milestones: first message, both chatting, conversations on 3+ distinct days. */
export async function recordMessageMilestones(q: Queryable, conversationId: string): Promise<void> {
  const match = await q.one<{ id: string; user_a: string; user_b: string }>(
    `select id, user_a, user_b from public.matches where conversation_id = $1 and ended_at is null`,
    [conversationId],
  );
  if (!match) return;
  await recordVoiceIntroMilestone(q, match.id);
  const stats = await q.one<{ senders: number; total: number; days: number }>(
    `select count(distinct sender_id)::int as senders, count(*)::int as total,
            count(distinct (created_at at time zone 'UTC')::date)::int as days
     from public.messages where conversation_id = $1 and kind <> 'SYSTEM' and deleted_at is null`,
    [conversationId],
  );
  if (!stats) return;
  if (stats.total >= 1) await recordMilestone(q, match.id, "FIRST_MESSAGE");
  if (stats.senders >= 2) await recordMilestone(q, match.id, "BOTH_CHATTING");
  if (stats.senders >= 2 && stats.days >= 3 && stats.total >= 10) await recordMilestone(q, match.id, "CONSISTENT_CONVERSATIONS");
}

/** "Voice intros": both people in the match have shared a voice introduction. */
export async function recordVoiceIntroMilestone(q: Queryable, matchId: string): Promise<void> {
  const both = await q.one(
    `select 1 from public.matches m
     join public.profiles a on a.user_id = m.user_a and a.voice_intro_path is not null
     join public.profiles b on b.user_id = m.user_b and b.voice_intro_path is not null
     where m.id = $1 and m.ended_at is null`,
    [matchId],
  );
  if (both) await recordMilestone(q, matchId, "VOICE_INTROS");
}

/** Helper to find the active match id between two people (any mode, dating first). */
export async function activeMatchBetween(q: Queryable, a: string, b: string): Promise<{ id: string; mode: string } | null> {
  return q.one<{ id: string; mode: string }>(
    `select id, mode from public.matches where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid)
     and ended_at is null order by (mode = 'DATING') desc limit 1`,
    [a, b],
  );
}
