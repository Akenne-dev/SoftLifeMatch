import { describe, expect, it } from "vitest";
import { applyAccept, applyAdvance, applyReveal, chemistryAlias, type ChemistrySessionState } from "@/server/domain/chemistry";
import { applyWeeklyAllowance, canSendGift, formatKobo, isoWeekPeriod, nextWeeklyClaimAt, type GiftRuleInput } from "@/server/domain/gifts";
import { computeStage, proposeStatus, respondToStatus } from "@/server/domain/journey";
import { compareLoveDna, computeLoveDna, MIN_ANSWERS_FOR_RESULT, type LoveDnaQuestion } from "@/server/domain/loveDna";
import { applyStreakActivity, displayCount, isActiveToday, weekStart } from "@/server/domain/streaks";
import { selectDailyQuestions } from "@/server/domain/vibeCheck";

describe("gift economy rules", () => {
  const base: GiftRuleInput = {
    gift: { romantic: false, isPremium: false, active: true },
    relationship: { connected: true, datingMatch: false },
    recipientAcceptsGifts: true,
    blocked: false,
    inventoryQuantity: 2,
    sentLast24h: 0,
  };

  it("allows a free gift to a connection with stock", () => {
    expect(canSendGift(base)).toEqual({ ok: true });
  });

  it.each([
    [{ ...base, inventoryQuantity: 0 }, "INSUFFICIENT_BALANCE"],
    [{ ...base, blocked: true }, "BLOCKED"],
    [{ ...base, recipientAcceptsGifts: false }, "RECIPIENT_NOT_ACCEPTING"],
    [{ ...base, relationship: { connected: false, datingMatch: false } }, "NOT_CONNECTED"],
    [{ ...base, gift: { ...base.gift, romantic: true } }, "ROMANTIC_REQUIRES_DATING_MATCH"],
    [{ ...base, sentLast24h: 50 }, "DAILY_LIMIT"],
    [{ ...base, gift: { ...base.gift, active: false } }, "INACTIVE_GIFT"],
  ] as const)("denies when %#", (input, reason) => {
    expect(canSendGift(input)).toEqual({ ok: false, reason });
  });

  it("caps weekly allowance stockpiles at four weeks", () => {
    expect(applyWeeklyAllowance(0, 3)).toBe(3);
    expect(applyWeeklyAllowance(10, 3)).toBe(12);
    expect(applyWeeklyAllowance(12, 3)).toBe(12);
    expect(applyWeeklyAllowance(5, 0)).toBe(5);
  });

  it("computes ISO week periods like PostgreSQL", () => {
    expect(isoWeekPeriod(new Date("2026-11-23T10:00:00Z"))).toBe("2026-W48");
    expect(isoWeekPeriod(new Date("2027-01-01T10:00:00Z"))).toBe("2026-W53");
    expect(isoWeekPeriod(new Date("2026-01-01T10:00:00Z"))).toBe("2026-W01");
  });

  it("schedules the next claim for the following Monday", () => {
    expect(nextWeeklyClaimAt(new Date("2026-11-25T15:00:00Z")).toISOString()).toBe("2026-11-30T00:00:00.000Z");
    expect(nextWeeklyClaimAt(new Date("2026-11-23T08:00:00Z")).toISOString()).toBe("2026-11-30T00:00:00.000Z");
  });

  it("formats kobo as naira", () => {
    expect(formatKobo(150000)).toMatch(/1,500/);
    expect(formatKobo(250000)).toMatch(/₦|NGN/);
  });
});

describe("streaks (optional, guilt-free)", () => {
  const empty = { currentCount: 0, longestCount: 0, lastActivityOn: null };

  it("starts, continues and ignores repeats on the same day", () => {
    const a = applyStreakActivity(empty, "2026-11-20");
    expect(a.outcome).toBe("STARTED");
    const b = applyStreakActivity(a.state, "2026-11-21");
    expect(b).toMatchObject({ outcome: "CONTINUED", state: { currentCount: 2, longestCount: 2 } });
    expect(applyStreakActivity(b.state, "2026-11-21").outcome).toBe("ALREADY_COUNTED");
  });

  it("treats a missed day as a fresh start and keeps the best streak", () => {
    const s = { currentCount: 6, longestCount: 6, lastActivityOn: "2026-11-15" };
    const r = applyStreakActivity(s, "2026-11-20");
    expect(r.outcome).toBe("FRESH_START");
    expect(r.state).toEqual({ currentCount: 1, longestCount: 6, lastActivityOn: "2026-11-20" });
  });

  it("shows 0 rather than a stale number after a lapse", () => {
    const s = { currentCount: 4, longestCount: 4, lastActivityOn: "2026-11-18" };
    expect(displayCount(s, "2026-11-19")).toBe(4);
    expect(displayCount(s, "2026-11-23")).toBe(0);
    expect(isActiveToday(s, "2026-11-18")).toBe(true);
  });

  it("supports weekly cadence", () => {
    expect(weekStart("2026-11-26")).toBe("2026-11-23");
    const a = applyStreakActivity(empty, "2026-11-24", "WEEKLY");
    const b = applyStreakActivity(a.state, "2026-11-30", "WEEKLY");
    expect(b.state.currentCount).toBe(2);
    expect(applyStreakActivity(b.state, "2026-12-02", "WEEKLY").outcome).toBe("ALREADY_COUNTED");
  });
});

describe("connection journey", () => {
  const m = (key: string, kind: "SYSTEM" | "MUTUAL" = "SYSTEM") => ({ key, kind, achieved: true });

  it("progresses only through real milestones", () => {
    expect(computeStage([m("SPARK")], "NONE")).toBe(1);
    expect(computeStage([m("SPARK"), m("FIRST_MESSAGE")], "NONE")).toBe(2);
    expect(computeStage([m("FIRST_MESSAGE"), m("BOTH_CHATTING"), m("FIRST_CHALLENGE")], "NONE")).toBe(3);
    expect(computeStage([m("FIRST_MESSAGE"), m("BOTH_CHATTING"), m("FIRST_CHALLENGE"), m("CONSISTENT_CONVERSATIONS")], "NONE")).toBe(4);
    expect(computeStage([m("FIRST_MESSAGE"), m("MET_IN_PERSON", "MUTUAL")], "NONE")).toBe(5);
    expect(computeStage([m("SPARK")], "EXCLUSIVE")).toBe(6);
  });

  it("never goes backwards when people take a break", () => {
    expect(computeStage([m("SPARK")], "NONE", 4)).toBe(4);
  });

  it("ignores unconfirmed milestones", () => {
    expect(computeStage([{ key: "MET_IN_PERSON", kind: "MUTUAL", achieved: false }, m("FIRST_MESSAGE")], "NONE")).toBe(2);
  });

  it("changes a relationship label only when both people agree", () => {
    const s0 = { relationshipStatus: "NONE", proposedStatus: null, proposedBy: null };
    const p = proposeStatus("DATING", s0, "a", "EXCLUSIVE");
    expect(p.outcome).toBe("PROPOSED");
    expect(p.state.relationshipStatus).toBe("NONE");
    expect(proposeStatus("DATING", p.state, "a", "EXCLUSIVE").state.relationshipStatus).toBe("NONE");
    const accepted = proposeStatus("DATING", p.state, "b", "EXCLUSIVE");
    expect(accepted).toMatchObject({ outcome: "ACCEPTED", state: { relationshipStatus: "EXCLUSIVE", proposedStatus: null } });
    expect(respondToStatus(p.state, "b", true).state.relationshipStatus).toBe("EXCLUSIVE");
    expect(respondToStatus(p.state, "b", false).outcome).toBe("DECLINED");
    expect(respondToStatus(p.state, "a", true).outcome).toBe("UNCHANGED");
  });

  it("lets either person remove a label on their own", () => {
    const s = { relationshipStatus: "DATING", proposedStatus: null, proposedBy: null };
    expect(proposeStatus("DATING", s, "a", "NONE")).toMatchObject({ outcome: "WITHDRAWN", state: { relationshipStatus: "NONE" } });
  });

  it("keeps friendship and dating labels apart", () => {
    const s = { relationshipStatus: "NONE", proposedStatus: null, proposedBy: null };
    expect(() => proposeStatus("FRIENDSHIP", s, "a", "EXCLUSIVE")).toThrow();
    expect(() => proposeStatus("DATING", s, "a", "BESTIES")).toThrow();
  });
});

describe("chemistry consent", () => {
  const start: ChemistrySessionState = { stage: "BLIND_INTRO", advanceA: false, advanceB: false, revealA: false, revealB: false, acceptA: false, acceptB: false };
  const answered = new Set(["intro", "vibe"]);

  it("requires answers before continuing", () => {
    expect(() => applyAdvance(start, "A", new Set(), answered)).toThrow();
  });

  it("moves forward only when both people continue", () => {
    const one = applyAdvance(start, "A", answered, answered);
    expect(one.stage).toBe("BLIND_INTRO");
    const both = applyAdvance(one, "B", answered, answered);
    expect(both).toMatchObject({ stage: "QUESTIONS", advanceA: false, advanceB: false });
  });

  it("reveals and connects only with two independent yeses", () => {
    const reveal: ChemistrySessionState = { ...start, stage: "REVEAL" };
    expect(() => applyReveal(start, "A")).toThrow();
    const a = applyReveal(reveal, "A");
    expect(() => applyAccept(a, "A")).toThrow();
    const both = applyReveal(a, "B");
    const accepted = applyAccept(both, "A");
    expect(accepted.stage).toBe("REVEAL");
    expect(applyAccept(accepted, "B").stage).toBe("CONNECTED");
  });

  it("gives each person a stable anonymous alias", () => {
    expect(chemistryAlias("s1", "u1")).toBe(chemistryAlias("s1", "u1"));
    expect(chemistryAlias("s1", "u1")).toMatch(/^\w+ \w+$/);
  });
});

describe("Love DNA", () => {
  const questions: LoveDnaQuestion[] = [
    { id: "q1", key: "weekend", kind: "SINGLE", options: { choices: [{ value: "cook", label: "Cook", scores: { ROMANCE: 2 } }, { value: "trip", label: "Trip", scores: { ADVENTURE: 2 } }] } },
    { id: "q2", key: "love_languages", kind: "MULTI", options: { max: 2, choices: [{ value: "WORDS", label: "Words", scores: { ROMANCE: 1 } }, { value: "TIME", label: "Time", scores: { DEPTH: 1 } }, { value: "GIFTS", label: "Gifts", scores: { ROMANCE: 1 } }] } },
    { id: "q3", key: "space", kind: "SCALE", options: { minLabel: "Together", maxLabel: "Space", low: { ROMANCE: 2 }, high: { FREEDOM: 2 } } },
    { id: "q4", key: "communication", kind: "SINGLE", options: { choices: [{ value: "CALLER", label: "Calls", scores: { DEPTH: 1 } }] } },
  ];

  it("derives an archetype from the user's own answers", () => {
    const r = computeLoveDna(questions, new Map([["q1", { value: "cook" }], ["q2", { values: ["WORDS", "GIFTS", "TIME"] }], ["q3", { scale: 1 }], ["q4", { value: "CALLER" }]]));
    expect(r.archetype).toBe("SOFT_ROMANTIC");
    expect(r.loveLanguages).toEqual(["WORDS", "GIFTS"]); // capped at max 2
    expect(r.communicationStyle).toBe("CALLER");
    expect(r.dimensions.ROMANCE).toBe(100);
    expect(r.answeredCount).toBe(4);
  });

  it("requires a minimum number of answers in the product", () => {
    expect(MIN_ANSWERS_FOR_RESULT).toBeGreaterThanOrEqual(8);
  });

  it("compares two results honestly, with overlaps and differences", () => {
    const a = { archetype: "SOFT_ROMANTIC" as const, dimensions: { ROMANCE: 90, ADVENTURE: 10, INTENTION: 50, SOCIAL: 40, CALM: 70, FREEDOM: 20, DEPTH: 80 }, loveLanguages: ["TIME"], communicationStyle: "CALLER" };
    const b = { archetype: "ADVENTURE_SOUL" as const, dimensions: { ROMANCE: 85, ADVENTURE: 95, INTENTION: 50, SOCIAL: 40, CALM: 10, FREEDOM: 60, DEPTH: 75 }, loveLanguages: ["TIME", "GIFTS"], communicationStyle: "TEXTER" };
    const cmp = compareLoveDna(a, b);
    expect(cmp.highlights.join(" ")).toMatch(/quality time/i);
    expect(cmp.differences.join(" ")).toMatch(/phone calls|texts/i);
  });
});

describe("Vibe Check rotation", () => {
  const ids = Array.from({ length: 30 }, (_, i) => `q${i}`);
  it("is stable for a user on a given day", () => {
    expect(selectDailyQuestions(ids, new Set(), "u1", "2026-11-23")).toEqual(selectDailyQuestions(ids, new Set(), "u1", "2026-11-23"));
  });
  it("avoids recently answered questions while enough fresh ones remain", () => {
    const recent = new Set(ids.slice(0, 25));
    const picked = selectDailyQuestions(ids, recent, "u1", "2026-11-23");
    expect(picked).toHaveLength(3);
    expect(picked.every((id) => !recent.has(id))).toBe(true);
  });
  it("falls back to the full pool when nearly everything was answered", () => {
    expect(selectDailyQuestions(ids, new Set(ids.slice(0, 29)), "u1", "2026-11-23")).toHaveLength(3);
  });
});
