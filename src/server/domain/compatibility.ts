import type { CommunicationStyle, ConnectionMode, Intention } from "@/lib/constants";
import { CORE_VALUE_LABEL } from "@/lib/constants";
import { intentionAlignment } from "./intentions";

/**
 * Compatibility scoring. Transparent and explainable: every score is a
 * weighted blend of named factors and every recommendation carries the
 * reasons behind it. This is a ranking aid, not a scientific prediction of
 * romantic compatibility, and the product says so.
 */

export const FACTORS = ["intention", "values", "interests", "lifestyle", "communication", "activities", "location"] as const;
export type Factor = (typeof FACTORS)[number];
export type FactorWeights = Record<Factor, number>;

/** Dating prioritises intentions, lifestyle and values; friendship prioritises interests and activities. */
export const DEFAULT_WEIGHTS: Record<ConnectionMode, FactorWeights> = {
  DATING: { intention: 0.28, values: 0.18, lifestyle: 0.14, interests: 0.14, communication: 0.1, activities: 0.06, location: 0.1 },
  FRIENDSHIP: { intention: 0.06, values: 0.06, lifestyle: 0.08, interests: 0.32, communication: 0.08, activities: 0.26, location: 0.14 },
};

export interface CompatibilityProfile {
  userId: string;
  intentions: Intention[];
  energyLevels: number[];
  interests: { slug: string; name: string }[];
  coreValues: string[];
  communicationStyle: CommunicationStyle | null;
  lifestyle: Record<string, string>;
  favouriteActivities: string[];
  city: string | null;
  countryCode: string;
  lat: number | null;
  lng: number | null;
}

export type ReasonKind = "INTENTION" | "INTERESTS" | "VALUES" | "LIFESTYLE" | "COMMUNICATION" | "ACTIVITIES" | "LOCATION";
export interface MatchReason {
  kind: ReasonKind;
  label: string;
}

export interface CompatibilityResult {
  score: number;
  compatible: boolean;
  factors: Record<Factor, number>;
  reasons: MatchReason[];
  sharedInterests: { slug: string; name: string }[];
  sharedValues: string[];
}

function overlap(a: readonly string[], b: readonly string[]): string[] {
  const set = new Set(b);
  return a.filter((x) => set.has(x));
}

/** Overlap normalised by the smaller set, so a short list isn't penalised. */
function overlapScore(a: readonly string[], b: readonly string[], neutral = 0.35): number {
  if (a.length === 0 || b.length === 0) return neutral;
  return Math.min(1, overlap(a, b).length / Math.min(a.length, b.length, 5));
}

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function locationScore(a: CompatibilityProfile, b: CompatibilityProfile): number {
  if (a.lat !== null && a.lng !== null && b.lat !== null && b.lng !== null) {
    const km = distanceKm(a.lat, a.lng, b.lat, b.lng);
    if (km <= 5) return 1;
    if (km <= 25) return 0.85;
    if (km <= 100) return 0.55;
    if (km <= 500) return 0.3;
    return 0.1;
  }
  if (a.city && b.city && a.city.toLowerCase() === b.city.toLowerCase()) return 1;
  if (a.countryCode === b.countryCode) return 0.45;
  return 0.1;
}

function lifestyleScore(a: Record<string, string>, b: Record<string, string>): number {
  const keys = Object.keys(a).filter((k) => a[k] && b[k]);
  if (keys.length === 0) return 0.5;
  const same = keys.filter((k) => a[k] === b[k]).length;
  return same / keys.length;
}

function communicationScore(a: CommunicationStyle | null, b: CommunicationStyle | null): number {
  if (!a || !b) return 0.5;
  if (a === b) return 1;
  if (a === "MIX" || b === "MIX") return 0.75;
  return 0.35;
}

function listPhrase(items: string[], max = 2): string {
  const shown = items.slice(0, max);
  if (shown.length === 1) return shown[0];
  return `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
}

export function scoreCompatibility(
  mode: ConnectionMode,
  viewer: CompatibilityProfile,
  candidate: CompatibilityProfile,
  weights: FactorWeights = DEFAULT_WEIGHTS[mode],
): CompatibilityResult {
  const alignment = intentionAlignment(mode, viewer, candidate);
  const sharedInterestSlugs = new Set(
    overlap(
      viewer.interests.map((i) => i.slug),
      candidate.interests.map((i) => i.slug),
    ),
  );
  const sharedInterests = candidate.interests.filter((i) => sharedInterestSlugs.has(i.slug));
  const sharedValues = overlap(viewer.coreValues, candidate.coreValues);
  const sharedActivities = overlap(viewer.favouriteActivities, candidate.favouriteActivities);

  const factors: Record<Factor, number> = {
    intention: alignment.score,
    values: overlapScore(viewer.coreValues, candidate.coreValues),
    interests: overlapScore(
      viewer.interests.map((i) => i.slug),
      candidate.interests.map((i) => i.slug),
      0.25,
    ),
    lifestyle: lifestyleScore(viewer.lifestyle, candidate.lifestyle),
    communication: communicationScore(viewer.communicationStyle, candidate.communicationStyle),
    activities: overlapScore(viewer.favouriteActivities, candidate.favouriteActivities, 0.3),
    location: locationScore(viewer, candidate),
  };

  const totalWeight = FACTORS.reduce((sum, f) => sum + weights[f], 0) || 1;
  const score = FACTORS.reduce((sum, f) => sum + factors[f] * weights[f], 0) / totalWeight;

  const reasons: MatchReason[] = [];
  if (mode === "DATING" && alignment.compatible && alignment.score >= 0.6) {
    reasons.push({ kind: "INTENTION", label: alignment.label });
  }
  if (sharedInterests.length > 0) {
    reasons.push({
      kind: "INTERESTS",
      label: `You both love ${listPhrase(sharedInterests.map((i) => i.name.toLowerCase()))}`,
    });
  }
  if (sharedActivities.length > 0) {
    reasons.push({ kind: "ACTIVITIES", label: "You enjoy the same kinds of activities" });
  }
  if (sharedValues.length > 0) {
    reasons.push({
      kind: "VALUES",
      label: `You both value ${listPhrase(sharedValues.map((v) => (CORE_VALUE_LABEL[v] ?? v).toLowerCase()))}`,
    });
  }
  if (factors.communication === 1) {
    reasons.push({ kind: "COMMUNICATION", label: "You have similar communication preferences" });
  }
  if (factors.lifestyle >= 0.75 && Object.keys(viewer.lifestyle).length > 0) {
    reasons.push({ kind: "LIFESTYLE", label: "Your lifestyles line up" });
  }
  if (mode === "FRIENDSHIP" && alignment.score >= 0.9) {
    reasons.push({ kind: "INTENTION", label: alignment.label });
  }
  if (factors.location >= 0.85) {
    reasons.push({ kind: "LOCATION", label: candidate.city ? `You're both around ${candidate.city}` : "You're close by" });
  }

  return {
    score: Math.round(score * 1000) / 1000,
    compatible: alignment.compatible,
    factors,
    reasons: reasons.slice(0, 4),
    sharedInterests,
    sharedValues,
  };
}
