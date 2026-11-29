import type { ConnectionMode, Intention } from "@/lib/constants";

/**
 * Relationship-intention matching.
 *
 * Dating mode never pairs people whose stated goals fundamentally conflict
 * (e.g. "casual" with "serious") just to increase engagement. Friendship mode
 * is about platonic connection, so romantic intentions don't gate it.
 */

const ROMANTIC: readonly Intention[] = ["CASUAL", "SLOW_DATING", "SERIOUS", "UNCERTAIN"];

/** Pairwise alignment for dating: 1 aligned, 0 fundamentally incompatible. */
const DATING_ALIGNMENT: Record<string, number> = {
  "CASUAL:CASUAL": 1,
  "CASUAL:UNCERTAIN": 0.6,
  "CASUAL:SLOW_DATING": 0.3,
  "CASUAL:SERIOUS": 0,
  "SLOW_DATING:SLOW_DATING": 1,
  "SLOW_DATING:SERIOUS": 0.75,
  "SLOW_DATING:UNCERTAIN": 0.6,
  "SERIOUS:SERIOUS": 1,
  "SERIOUS:UNCERTAIN": 0.3,
  "UNCERTAIN:UNCERTAIN": 0.8,
};

function pairScore(a: Intention, b: Intention): number {
  return DATING_ALIGNMENT[`${a}:${b}`] ?? DATING_ALIGNMENT[`${b}:${a}`] ?? 0;
}

/** Below this, two people are not shown to each other in dating mode. */
export const MIN_DATING_ALIGNMENT = 0.3;
/** Connection-energy gap (1–10 scale) at which dating approaches are too far apart. */
export const MAX_ENERGY_GAP = 6;

export function energyGap(a: readonly number[], b: readonly number[]): number | null {
  if (a.length === 0 || b.length === 0) return null;
  let best = Infinity;
  for (const x of a) for (const y of b) best = Math.min(best, Math.abs(x - y));
  return best;
}

export interface IntentionAlignment {
  score: number;
  compatible: boolean;
  label: string;
}

export function intentionAlignment(
  mode: ConnectionMode,
  a: { intentions: readonly Intention[]; energyLevels: readonly number[] },
  b: { intentions: readonly Intention[]; energyLevels: readonly number[] },
): IntentionAlignment {
  if (mode === "FRIENDSHIP") {
    const bothActivity = a.intentions.includes("ACTIVITY_PARTNER") && b.intentions.includes("ACTIVITY_PARTNER");
    const bothFriends = a.intentions.includes("FRIENDSHIP") && b.intentions.includes("FRIENDSHIP");
    if (bothActivity) return { score: 1, compatible: true, label: "You're both looking for activity partners" };
    if (bothFriends) return { score: 0.9, compatible: true, label: "You're both here to make friends" };
    return { score: 0.6, compatible: true, label: "Open to new friendships" };
  }

  const ra = a.intentions.filter((i) => ROMANTIC.includes(i));
  const rb = b.intentions.filter((i) => ROMANTIC.includes(i));
  const listA: Intention[] = ra.length ? ra : ["UNCERTAIN"];
  const listB: Intention[] = rb.length ? rb : ["UNCERTAIN"];

  let score = 0;
  for (const x of listA) for (const y of listB) score = Math.max(score, pairScore(x, y));

  const gap = energyGap(a.energyLevels, b.energyLevels);
  if (gap !== null) {
    if (gap >= MAX_ENERGY_GAP) score = 0;
    else score = score * (1 - gap / 18); // a 5-point gap trims at most ~28%
  }

  const compatible = score >= MIN_DATING_ALIGNMENT;
  const shared = listA.find((i) => listB.includes(i));
  let label: string;
  if (!compatible) label = "You're looking for different things right now";
  else if (shared === "SERIOUS") label = "You're both looking for something serious";
  else if (shared === "SLOW_DATING") label = "You both prefer to take things slow";
  else if (shared === "CASUAL") label = "You're both keeping it casual";
  else if (score >= 0.6) label = "Your relationship intentions line up well";
  else label = "Your intentions could work with honest conversation";

  return { score: Math.round(score * 100) / 100, compatible, label };
}

/** Optional user filter: only show people with at least one acceptable intention. */
export function passesIntentionFilter(acceptable: readonly string[], candidate: readonly Intention[]): boolean {
  if (acceptable.length === 0) return true;
  return candidate.some((i) => acceptable.includes(i));
}
