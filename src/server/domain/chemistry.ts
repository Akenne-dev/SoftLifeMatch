import { seededRandom } from "./ranking";

/**
 * Chemistry Mode: a blind, consent-first introduction between two people.
 * Each stage moves forward only when BOTH people have answered and BOTH chose
 * to continue. Profiles are revealed only when both independently agree, and
 * a match is created only when both accept. Either person can end it anytime.
 */

export const CHEMISTRY_STAGES = ["BLIND_INTRO", "QUESTIONS", "THIS_OR_THAT", "VOICE", "REVEAL", "CONNECTED", "ENDED"] as const;
export type ChemistryStage = (typeof CHEMISTRY_STAGES)[number];

export interface ChemistryPrompt {
  key: string;
  prompt: string;
  kind: "TEXT" | "CHOICE";
  options?: string[];
  optional?: boolean;
}

export const STAGE_PROMPTS: Record<ChemistryStage, ChemistryPrompt[]> = {
  BLIND_INTRO: [
    { key: "intro", prompt: "Introduce yourself in one sentence, without your name or photos.", kind: "TEXT" },
    { key: "vibe", prompt: "Pick your vibe today.", kind: "CHOICE", options: ["Chill", "Playful", "Curious", "Romantic"] },
  ],
  QUESTIONS: [
    { key: "q_happy", prompt: "What made you smile this week?", kind: "TEXT" },
    { key: "q_value", prompt: "What do you value most in the people close to you?", kind: "TEXT" },
    { key: "q_dream", prompt: "One dream you're quietly working towards?", kind: "TEXT" },
  ],
  THIS_OR_THAT: [
    { key: "t_beach", prompt: "Beach or rooftop?", kind: "CHOICE", options: ["Beach", "Rooftop"] },
    { key: "t_calls", prompt: "Calls or texts?", kind: "CHOICE", options: ["Calls", "Texts"] },
    { key: "t_trip", prompt: "Spontaneous trip or planned holiday?", kind: "CHOICE", options: ["Spontaneous", "Planned"] },
    { key: "t_night", prompt: "Night in or night out?", kind: "CHOICE", options: ["Night in", "Night out"] },
    { key: "t_food", prompt: "Suya or shawarma?", kind: "CHOICE", options: ["Suya", "Shawarma"] },
  ],
  VOICE: [
    {
      key: "voice",
      prompt: "How would you say hello in person?",
      kind: "TEXT",
      optional: true,
    },
  ],
  REVEAL: [],
  CONNECTED: [],
  ENDED: [],
};

export function nextStage(stage: ChemistryStage): ChemistryStage {
  const order: ChemistryStage[] = ["BLIND_INTRO", "QUESTIONS", "THIS_OR_THAT", "VOICE", "REVEAL", "CONNECTED"];
  const i = order.indexOf(stage);
  return i >= 0 && i < order.length - 1 ? order[i + 1] : stage;
}

export interface ChemistrySessionState {
  stage: ChemistryStage;
  advanceA: boolean;
  advanceB: boolean;
  revealA: boolean;
  revealB: boolean;
  acceptA: boolean;
  acceptB: boolean;
}

export function requiredPromptKeys(stage: ChemistryStage): string[] {
  return STAGE_PROMPTS[stage].filter((p) => !p.optional).map((p) => p.key);
}

export function hasAnsweredStage(stage: ChemistryStage, answeredKeys: ReadonlySet<string>): boolean {
  return requiredPromptKeys(stage).every((k) => answeredKeys.has(k));
}

/** Records one person's consent to continue; advances only when both consent. */
export function applyAdvance(
  state: ChemistrySessionState,
  side: "A" | "B",
  answeredA: ReadonlySet<string>,
  answeredB: ReadonlySet<string>,
): ChemistrySessionState {
  if (!["BLIND_INTRO", "QUESTIONS", "THIS_OR_THAT", "VOICE"].includes(state.stage)) return state;
  const mine = side === "A" ? answeredA : answeredB;
  if (!hasAnsweredStage(state.stage, mine)) {
    throw new Error("Answer this stage's questions before continuing");
  }
  const next = { ...state, advanceA: side === "A" ? true : state.advanceA, advanceB: side === "B" ? true : state.advanceB };
  if (next.advanceA && next.advanceB && hasAnsweredStage(state.stage, answeredA) && hasAnsweredStage(state.stage, answeredB)) {
    return { ...next, stage: nextStage(state.stage), advanceA: false, advanceB: false };
  }
  return next;
}

export function applyReveal(state: ChemistrySessionState, side: "A" | "B"): ChemistrySessionState {
  if (state.stage !== "REVEAL") throw new Error("Profiles can only be revealed at the reveal stage");
  return { ...state, revealA: side === "A" ? true : state.revealA, revealB: side === "B" ? true : state.revealB };
}

export function bothRevealed(state: ChemistrySessionState): boolean {
  return state.revealA && state.revealB;
}

export function applyAccept(state: ChemistrySessionState, side: "A" | "B"): ChemistrySessionState {
  if (state.stage !== "REVEAL" || !bothRevealed(state)) {
    throw new Error("You can connect after you've both chosen to reveal your profiles");
  }
  const next = { ...state, acceptA: side === "A" ? true : state.acceptA, acceptB: side === "B" ? true : state.acceptB };
  return next.acceptA && next.acceptB ? { ...next, stage: "CONNECTED" } : next;
}

const ADJECTIVES = ["Mystery", "Golden", "Velvet", "Sunny", "Cosmic", "Gentle", "Midnight", "Breezy", "Honey", "Starlit"];
const NOUNS = ["Mango", "Comet", "Hibiscus", "Lantern", "Melody", "Baobab", "Firefly", "Coconut", "Horizon", "Lily"];

/** Friendly anonymous alias, stable per session and person. */
export function chemistryAlias(sessionId: string, userId: string): string {
  const rand = seededRandom(`${sessionId}:${userId}`);
  return `${ADJECTIVES[Math.floor(rand() * ADJECTIVES.length)]} ${NOUNS[Math.floor(rand() * NOUNS.length)]}`;
}

/** Queue policy. One place to tune, nothing hardcoded elsewhere. */
export const CHEMISTRY_QUEUE = {
  /** A queued person who has not checked in for this long stops being matched (they left). */
  staleMinutes: 10,
  /** Queue entries older than this are removed outright. */
  expireHours: 24,
  /** Sessions nobody has touched for this long are ended. */
  sessionIdleDays: 3,
} as const;
