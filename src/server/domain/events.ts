/**
 * Times that run on Nigerian time (WAT, UTC+1, no daylight saving):
 *  - Owambe Hour: every Saturday, 8pm to 9pm.
 *  - Golden Hour: every day from 7pm to midnight, when the day's handpicked match is revealed.
 */
export const WAT_OFFSET_HOURS = 1;
export const OWAMBE_START_HOUR = 20;
export const OWAMBE_END_HOUR = 21;
export const GOLDEN_START_HOUR = 19;
export const OWAMBE_BONUS = 10_000_000;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** The date in Lagos as a plain yyyy-mm-dd string. */
export function lagosDay(now: Date): string {
  return new Date(now.getTime() + WAT_OFFSET_HOURS * HOUR).toISOString().slice(0, 10);
}

/** Lagos hour (0 to 23) and weekday (0 = Sunday). */
export function lagosParts(now: Date): { hour: number; minute: number; weekday: number } {
  const shifted = new Date(now.getTime() + WAT_OFFSET_HOURS * HOUR);
  return { hour: shifted.getUTCHours(), minute: shifted.getUTCMinutes(), weekday: shifted.getUTCDay() };
}

/** The instant (UTC) that a Lagos wall-clock time falls on, on the Lagos day `day`. */
function lagosInstant(day: string, hour: number): Date {
  return new Date(Date.parse(`${day}T00:00:00Z`) + (hour - WAT_OFFSET_HOURS) * HOUR);
}

export interface OwambeStatus {
  live: boolean;
  startsAt: Date;
  endsAt: Date;
}

/** Whether Owambe Hour is on now, and the start and end of this week's (or the current) one. */
export function owambeStatus(now: Date): OwambeStatus {
  const { weekday } = lagosParts(now);
  const today = lagosDay(now);
  const daysUntilSaturday = (6 - weekday + 7) % 7;
  let day = new Date(Date.parse(`${today}T00:00:00Z`) + daysUntilSaturday * DAY).toISOString().slice(0, 10);
  let startsAt = lagosInstant(day, OWAMBE_START_HOUR);
  let endsAt = lagosInstant(day, OWAMBE_END_HOUR);
  if (now.getTime() >= endsAt.getTime()) {
    day = new Date(Date.parse(`${day}T00:00:00Z`) + 7 * DAY).toISOString().slice(0, 10);
    startsAt = lagosInstant(day, OWAMBE_START_HOUR);
    endsAt = lagosInstant(day, OWAMBE_END_HOUR);
  }
  return { live: now.getTime() >= startsAt.getTime() && now.getTime() < endsAt.getTime(), startsAt, endsAt };
}

/** A label for a week, used to give the bonus once per week. */
export function owambeWeek(now: Date): string {
  return lagosDay(owambeStatus(now).startsAt);
}

export interface GoldenStatus {
  revealed: boolean;
  /** When the match is (or was) revealed today, and when today's window closes. */
  revealAt: Date;
  closesAt: Date;
}

export function goldenStatus(now: Date): GoldenStatus {
  const day = lagosDay(now);
  const revealAt = lagosInstant(day, GOLDEN_START_HOUR);
  const closesAt = lagosInstant(day, 24);
  return { revealed: now.getTime() >= revealAt.getTime(), revealAt, closesAt };
}
