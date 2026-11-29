import type { ConnectionMode } from "@/lib/constants";
import type { CompatibilityProfile, CompatibilityResult, FactorWeights } from "./compatibility";
import { DEFAULT_WEIGHTS, scoreCompatibility } from "./compatibility";
import { passesIntentionFilter } from "./intentions";

/**
 * Candidate ranking with exposure control.
 *
 * Eligibility (age, mode, blocks, passes, mutual preferences, account status)
 * is enforced in SQL before this runs; this step drops intention-incompatible
 * people, scores the rest, and dampens repetition and over-exposure so the same
 * few profiles don't dominate everyone's feed.
 */

export interface RankingCandidate {
  profile: CompatibilityProfile;
  /** How often the viewer has already been shown this person recently. */
  timesShownRecently: number;
  /** Likes this person received in the last 24h (popularity, for exposure fairness). */
  likesReceived24h: number;
}

export interface RankedCandidate {
  userId: string;
  mode: ConnectionMode;
  rankScore: number;
  compatibility: CompatibilityResult;
}

export interface RankingOptions {
  weights?: FactorWeights;
  acceptableIntentions?: readonly string[];
  limit: number;
}

export function exposureMultiplier(timesShownRecently: number, likesReceived24h: number): number {
  const repetition = Math.max(0.5, 1 - timesShownRecently * 0.15);
  const popularity = likesReceived24h > 40 ? 0.8 : likesReceived24h > 20 ? 0.9 : 1;
  return repetition * popularity;
}

export function rankCandidates(
  mode: ConnectionMode,
  viewer: CompatibilityProfile,
  candidates: readonly RankingCandidate[],
  options: RankingOptions,
): RankedCandidate[] {
  const weights = options.weights ?? DEFAULT_WEIGHTS[mode];
  const ranked: RankedCandidate[] = [];
  for (const c of candidates) {
    if (c.profile.userId === viewer.userId) continue;
    if (mode === "DATING" && !passesIntentionFilter(options.acceptableIntentions ?? [], c.profile.intentions)) continue;
    const compatibility = scoreCompatibility(mode, viewer, c.profile, weights);
    if (!compatibility.compatible) continue;
    ranked.push({
      userId: c.profile.userId,
      mode,
      compatibility,
      rankScore: compatibility.score * exposureMultiplier(c.timesShownRecently, c.likesReceived24h),
    });
  }
  ranked.sort((a, b) => b.rankScore - a.rankScore || a.userId.localeCompare(b.userId));
  return ranked.slice(0, options.limit);
}

/** Small, fast, seedable PRNG (mulberry32) for deterministic daily picks. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let state = h >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Daily Connection: one curated pick per day, chosen deterministically from the
 * strongest few candidates so it is stable for the day but varied over time.
 */
export function pickDailyConnection<T extends { userId: string }>(
  rankedTop: readonly T[],
  viewerId: string,
  isoDate: string,
): T | null {
  if (rankedTop.length === 0) return null;
  const pool = rankedTop.slice(0, 5);
  const rand = seededRandom(`${viewerId}:${isoDate}`);
  return pool[Math.floor(rand() * pool.length)] ?? null;
}
