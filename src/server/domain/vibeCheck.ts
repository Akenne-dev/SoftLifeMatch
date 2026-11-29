import { seededRandom } from "./ranking";

/**
 * Daily Vibe Check rotation: a stable set of questions per user per day, which
 * avoids anything they answered in the last `cooldownDays` while enough fresh
 * questions remain.
 */
export const DAILY_VIBE_COUNT = 3;
export const VIBE_COOLDOWN_DAYS = 30;

export function selectDailyQuestions(
  allIds: readonly string[],
  recentlyAnsweredIds: ReadonlySet<string>,
  userId: string,
  isoDate: string,
  count = DAILY_VIBE_COUNT,
): string[] {
  const sorted = [...allIds].sort();
  const fresh = sorted.filter((id) => !recentlyAnsweredIds.has(id));
  const pool = fresh.length >= count ? fresh : sorted;
  const rand = seededRandom(`vibe:${userId}:${isoDate}`);
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
