import { describe, expect, it } from "vitest";
import { DEFAULT_WEIGHTS, distanceKm, FACTORS, scoreCompatibility, type CompatibilityProfile } from "@/server/domain/compatibility";
import { energyGap, intentionAlignment, passesIntentionFilter } from "@/server/domain/intentions";
import { exposureMultiplier, pickDailyConnection, rankCandidates } from "@/server/domain/ranking";

function profile(overrides: Partial<CompatibilityProfile> & { userId: string }): CompatibilityProfile {
  return {
    intentions: ["SLOW_DATING"],
    energyLevels: [5],
    interests: [],
    coreValues: [],
    communicationStyle: null,
    lifestyle: {},
    favouriteActivities: [],
    city: "Lagos",
    countryCode: "NG",
    lat: null,
    lng: null,
    ...overrides,
  };
}

const interests = (...slugs: string[]) => slugs.map((s) => ({ slug: s, name: s }));

describe("relationship intention matching", () => {
  it("never pairs casual with serious in dating mode", () => {
    const r = intentionAlignment("DATING", { intentions: ["CASUAL"], energyLevels: [] }, { intentions: ["SERIOUS"], energyLevels: [] });
    expect(r.compatible).toBe(false);
    expect(r.score).toBe(0);
  });

  it("treats slow dating and serious as compatible", () => {
    const r = intentionAlignment("DATING", { intentions: ["SLOW_DATING"], energyLevels: [] }, { intentions: ["SERIOUS"], energyLevels: [] });
    expect(r.compatible).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(0.7);
  });

  it("blocks dating matches whose connection energy is too far apart", () => {
    const r = intentionAlignment("DATING", { intentions: ["UNCERTAIN"], energyLevels: [1] }, { intentions: ["UNCERTAIN"], energyLevels: [9] });
    expect(r.compatible).toBe(false);
  });

  it("reduces, but keeps, alignment for moderate energy gaps", () => {
    const close = intentionAlignment("DATING", { intentions: ["SLOW_DATING"], energyLevels: [5] }, { intentions: ["SLOW_DATING"], energyLevels: [5] });
    const apart = intentionAlignment("DATING", { intentions: ["SLOW_DATING"], energyLevels: [5] }, { intentions: ["SLOW_DATING"], energyLevels: [8] });
    expect(apart.compatible).toBe(true);
    expect(apart.score).toBeLessThan(close.score);
  });

  it("uses the closest pair of selected energies", () => {
    expect(energyGap([1, 6], [7, 10])).toBe(1);
    expect(energyGap([], [5])).toBeNull();
  });

  it("does not gate friendship on romantic intentions", () => {
    const r = intentionAlignment("FRIENDSHIP", { intentions: ["SERIOUS"], energyLevels: [10] }, { intentions: ["CASUAL"], energyLevels: [1] });
    expect(r.compatible).toBe(true);
  });

  it("applies the optional acceptable-intentions filter", () => {
    expect(passesIntentionFilter([], ["CASUAL"])).toBe(true);
    expect(passesIntentionFilter(["SERIOUS"], ["CASUAL"])).toBe(false);
    expect(passesIntentionFilter(["SERIOUS", "SLOW_DATING"], ["SLOW_DATING", "FRIENDSHIP"])).toBe(true);
  });
});

describe("compatibility scoring", () => {
  it("has weights per mode that cover every factor", () => {
    for (const mode of ["DATING", "FRIENDSHIP"] as const) {
      const total = FACTORS.reduce((s, f) => s + DEFAULT_WEIGHTS[mode][f], 0);
      expect(total).toBeCloseTo(1, 5);
    }
  });

  it("prioritises interests and activities for friendship, intentions for dating", () => {
    expect(DEFAULT_WEIGHTS.FRIENDSHIP.interests).toBeGreaterThan(DEFAULT_WEIGHTS.DATING.interests);
    expect(DEFAULT_WEIGHTS.FRIENDSHIP.activities).toBeGreaterThan(DEFAULT_WEIGHTS.DATING.activities);
    expect(DEFAULT_WEIGHTS.DATING.intention).toBeGreaterThan(DEFAULT_WEIGHTS.FRIENDSHIP.intention);
  });

  it("ranks the same two candidates differently in each mode", () => {
    const viewer = profile({ userId: "v", intentions: ["SERIOUS", "FRIENDSHIP"], energyLevels: [8], interests: interests("hiking", "jazz", "chess"), favouriteActivities: ["outdoors"] });
    const sameGoals = profile({ userId: "a", intentions: ["SERIOUS"], energyLevels: [8], interests: interests("football") });
    const sameHobbies = profile({ userId: "b", intentions: ["SLOW_DATING", "FRIENDSHIP"], energyLevels: [5], interests: interests("hiking", "jazz", "chess"), favouriteActivities: ["outdoors"] });
    const dating = scoreCompatibility("DATING", viewer, sameGoals).score - scoreCompatibility("DATING", viewer, sameHobbies).score;
    const friendship = scoreCompatibility("FRIENDSHIP", viewer, sameGoals).score - scoreCompatibility("FRIENDSHIP", viewer, sameHobbies).score;
    expect(friendship).toBeLessThan(0); // hobbies win for friends
    expect(dating).toBeGreaterThan(friendship); // goals matter much more for dating
  });

  it("explains recommendations with genuine shared details", () => {
    const viewer = profile({ userId: "v", interests: interests("afrobeats", "brunch"), coreValues: ["KINDNESS"], communicationStyle: "CALLER" });
    const cand = profile({ userId: "c", interests: interests("brunch", "afrobeats", "chess"), coreValues: ["KINDNESS", "FAITH"], communicationStyle: "CALLER" });
    const r = scoreCompatibility("FRIENDSHIP", viewer, cand);
    const labels = r.reasons.map((x) => x.label).join(" | ");
    expect(labels).toMatch(/afrobeats|brunch/);
    expect(labels).toMatch(/kindness/);
    expect(r.sharedInterests.map((i) => i.slug).sort()).toEqual(["afrobeats", "brunch"]);
    expect(r.reasons.length).toBeLessThanOrEqual(4);
  });

  it("never invents reasons when nothing is shared", () => {
    const r = scoreCompatibility("FRIENDSHIP", profile({ userId: "v", city: "Kano" }), profile({ userId: "c", city: "Enugu" }));
    expect(r.reasons).toEqual([]);
  });

  it("scores location by distance when coordinates exist", () => {
    expect(distanceKm(6.52, 3.38, 6.45, 3.47)).toBeLessThan(15);
    const near = scoreCompatibility("DATING", profile({ userId: "v", lat: 6.52, lng: 3.38 }), profile({ userId: "c", lat: 6.52, lng: 3.39 }));
    const far = scoreCompatibility("DATING", profile({ userId: "v", lat: 6.52, lng: 3.38 }), profile({ userId: "c", lat: 9.08, lng: 7.4 }));
    expect(near.factors.location).toBeGreaterThan(far.factors.location);
  });
});

describe("ranking and exposure control", () => {
  const viewer = profile({ userId: "viewer", intentions: ["SERIOUS"], energyLevels: [8], interests: interests("hiking") });

  it("keeps everyone, but places compatible intentions first", () => {
    const ranked = rankCandidates("DATING", viewer, [
      { profile: profile({ userId: "casual", intentions: ["CASUAL"], energyLevels: [2] }), timesShownRecently: 0, likesReceived24h: 0 },
      { profile: profile({ userId: "serious", intentions: ["SERIOUS"], energyLevels: [9] }), timesShownRecently: 0, likesReceived24h: 0 },
    ], { limit: 10 });
    expect(ranked.map((r) => r.userId)).toEqual(["serious", "casual"]);
  });

  it("places people outside someone's preferences after those who fit, without hiding them", () => {
    const twin = { intentions: ["SERIOUS" as const], energyLevels: [8] };
    const ranked = rankCandidates("DATING", viewer, [
      { profile: profile({ userId: "outside", ...twin, interests: interests("hiking") }), fitsPreferences: false, timesShownRecently: 0, likesReceived24h: 0 },
      { profile: profile({ userId: "inside", ...twin }), fitsPreferences: true, timesShownRecently: 0, likesReceived24h: 0 },
    ], { limit: 10 });
    expect(ranked.map((r) => r.userId)).toEqual(["inside", "outside"]);
  });

  it("dampens people shown repeatedly and very popular profiles", () => {
    expect(exposureMultiplier(0, 0)).toBe(1);
    expect(exposureMultiplier(2, 0)).toBeLessThan(1);
    expect(exposureMultiplier(10, 0)).toBe(0.5);
    expect(exposureMultiplier(0, 50)).toBeLessThan(exposureMultiplier(0, 5));
  });

  it("lets a fresh face outrank an identical profile already seen often", () => {
    const twin = { intentions: ["SERIOUS" as const], energyLevels: [8], interests: interests("hiking") };
    const ranked = rankCandidates("DATING", viewer, [
      { profile: profile({ userId: "seen", ...twin }), timesShownRecently: 4, likesReceived24h: 0 },
      { profile: profile({ userId: "fresh", ...twin }), timesShownRecently: 0, likesReceived24h: 0 },
    ], { limit: 10 });
    expect(ranked[0]!.userId).toBe("fresh");
  });

  it("respects the limit and never includes the viewer", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ profile: profile({ userId: `u${i}`, intentions: ["SERIOUS"], energyLevels: [8] }), timesShownRecently: 0, likesReceived24h: 0 }));
    many.push({ profile: viewer, timesShownRecently: 0, likesReceived24h: 0 });
    const ranked = rankCandidates("DATING", viewer, many, { limit: 5 });
    expect(ranked).toHaveLength(5);
    expect(ranked.some((r) => r.userId === "viewer")).toBe(false);
  });

  it("picks a daily connection that is stable within a day", () => {
    const top = ["a", "b", "c", "d", "e"].map((userId) => ({ userId }));
    expect(pickDailyConnection(top, "me", "2026-11-23")).toEqual(pickDailyConnection(top, "me", "2026-11-23"));
    const picks = new Set(["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25"].map((d) => pickDailyConnection(top, "me", d)!.userId));
    expect(picks.size).toBeGreaterThan(1);
    expect(pickDailyConnection([], "me", "2026-11-23")).toBeNull();
  });
});
