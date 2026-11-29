/**
 * Optional streaks, designed without guilt mechanics:
 *   - a missed day simply starts a fresh count ("fresh start"), nothing is lost
 *     except the counter; longest streak is kept forever;
 *   - streaks never affect matches, visibility or access to anyone;
 *   - users can switch streaks off entirely (privacy_settings.streaks_enabled).
 */

export type StreakKind = "VIBE_CHECK" | "FRIENDSHIP" | "CHEMISTRY" | "ACTIVITY" | "WEEKLY_CHALLENGE";

export interface StreakState {
  currentCount: number;
  longestCount: number;
  lastActivityOn: string | null; // YYYY-MM-DD (daily) — weekly streaks store the Monday of the week
}

export type StreakOutcome = "STARTED" | "CONTINUED" | "ALREADY_COUNTED" | "FRESH_START";

const DAY_MS = 86_400_000;

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function dayNumber(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
}

/** Monday (UTC) of the ISO week containing `iso`. */
export function weekStart(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7;
  return toIsoDate(new Date(d.getTime() - offset * DAY_MS));
}

export function applyStreakActivity(
  state: StreakState,
  today: string,
  cadence: "DAILY" | "WEEKLY" = "DAILY",
): { state: StreakState; outcome: StreakOutcome } {
  const period = cadence === "WEEKLY" ? weekStart(today) : today;
  const step = cadence === "WEEKLY" ? 7 : 1;

  if (!state.lastActivityOn || state.currentCount === 0) {
    return {
      state: { currentCount: 1, longestCount: Math.max(1, state.longestCount), lastActivityOn: period },
      outcome: "STARTED",
    };
  }

  const gap = dayNumber(period) - dayNumber(state.lastActivityOn);
  if (gap <= 0) return { state, outcome: "ALREADY_COUNTED" };
  if (gap === step) {
    const currentCount = state.currentCount + 1;
    return {
      state: { currentCount, longestCount: Math.max(currentCount, state.longestCount), lastActivityOn: period },
      outcome: "CONTINUED",
    };
  }
  return {
    state: { currentCount: 1, longestCount: Math.max(1, state.longestCount), lastActivityOn: period },
    outcome: "FRESH_START",
  };
}

/** True when the streak has already been counted for the current period. */
export function isActiveToday(state: StreakState, today: string, cadence: "DAILY" | "WEEKLY" = "DAILY"): boolean {
  if (!state.lastActivityOn) return false;
  return state.lastActivityOn === (cadence === "WEEKLY" ? weekStart(today) : today);
}

/** The displayed count: a lapsed streak shows 0 rather than a stale number. */
export function displayCount(state: StreakState, today: string, cadence: "DAILY" | "WEEKLY" = "DAILY"): number {
  if (!state.lastActivityOn) return 0;
  const step = cadence === "WEEKLY" ? 7 : 1;
  const period = cadence === "WEEKLY" ? weekStart(today) : today;
  const gap = dayNumber(period) - dayNumber(state.lastActivityOn);
  return gap <= step ? state.currentCount : 0;
}

/** Transparent milestone rewards: small free gifts at these counts. */
export const STREAK_REWARDS: Record<number, { giftSlug: string; quantity: number }> = {
  3: { giftSlug: "star", quantity: 1 },
  7: { giftSlug: "coffee", quantity: 1 },
  14: { giftSlug: "flowers", quantity: 1 },
  30: { giftSlug: "celebration", quantity: 2 },
};
