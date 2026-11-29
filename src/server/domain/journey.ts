import type { ConnectionMode } from "@/lib/constants";
import { RELATIONSHIP_STATUSES } from "@/lib/constants";

/**
 * "Our Connection Journey".
 *
 * Progress comes from two sources only:
 *   SYSTEM milestones — objective events (matched, first message, finished a
 *   challenge). Never inferred feelings: message counts don't mean love.
 *   MUTUAL milestones — things both people explicitly confirm.
 * Stages never go backwards because of inactivity, and relationship labels
 * change only when both people agree.
 */

export const SYSTEM_MILESTONES = [
  "SPARK",
  "FIRST_MESSAGE",
  "BOTH_CHATTING",
  "FIRST_CHALLENGE",
  "FIRST_GIFT",
  "VOICE_INTROS",
  "SHARED_ACTIVITY",
  "CONSISTENT_CONVERSATIONS",
] as const;
export const MUTUAL_MILESTONES = ["FIRST_DATE_PLANNED", "MET_IN_PERSON", "INTENTIONS_ALIGNED", "SOMETHING_SPECIAL"] as const;
export type SystemMilestone = (typeof SYSTEM_MILESTONES)[number];
export type MutualMilestone = (typeof MUTUAL_MILESTONES)[number];
export type MilestoneKey = SystemMilestone | MutualMilestone;

export const MILESTONE_INFO: Record<MilestoneKey, { title: string; friendshipTitle?: string; description: string }> = {
  SPARK: { title: "First spark", friendshipTitle: "Friends connected", description: "You both said yes." },
  FIRST_MESSAGE: { title: "First message", description: "Someone broke the ice." },
  BOTH_CHATTING: { title: "Two-way conversation", description: "You've both joined the conversation." },
  FIRST_CHALLENGE: { title: "First challenge", description: "You completed a challenge together." },
  FIRST_GIFT: { title: "First gift", description: "A little something was shared." },
  VOICE_INTROS: { title: "Voice intros", description: "You've both heard each other's voice." },
  SHARED_ACTIVITY: { title: "Shared activity", description: "You joined the same activity." },
  CONSISTENT_CONVERSATIONS: { title: "Keeping in touch", description: "Conversations on several different days." },
  FIRST_DATE_PLANNED: { title: "First date planned", friendshipTitle: "First hangout planned", description: "You both confirmed a plan to meet." },
  MET_IN_PERSON: { title: "Met in person", description: "You both confirmed you've met." },
  INTENTIONS_ALIGNED: { title: "On the same page", description: "You both confirmed you want the same thing." },
  SOMETHING_SPECIAL: { title: "Something special", description: "You both chose to celebrate this connection." },
};

export interface StageInfo {
  stage: number;
  key: "SPARK" | "BREAKING_THE_ICE" | "GETTING_COMFORTABLE" | "GROWING_CLOSER" | "REAL_CONNECTION" | "SOMETHING_SPECIAL";
  title: string;
  description: string;
}

export const STAGES: StageInfo[] = [
  { stage: 1, key: "SPARK", title: "The Spark", description: "A mutual yes. Everything starts here." },
  { stage: 2, key: "BREAKING_THE_ICE", title: "Breaking the Ice", description: "First messages, first questions, first games." },
  { stage: 3, key: "GETTING_COMFORTABLE", title: "Getting Comfortable", description: "Shared interests, voice intros, little challenges." },
  { stage: 4, key: "GROWING_CLOSER", title: "Growing Closer", description: "Conversations that keep going and things done together." },
  { stage: 5, key: "REAL_CONNECTION", title: "Real Connection", description: "Plans to meet, and shared intentions you've both confirmed." },
  { stage: 6, key: "SOMETHING_SPECIAL", title: "Something Special", description: "A connection you've both chosen to celebrate." },
];

export const SPECIAL_STATUSES = ["EXCLUSIVE", "IN_A_RELATIONSHIP", "CLOSE_FRIENDS", "BESTIES"] as const;

export interface MilestoneState {
  key: string;
  kind: "SYSTEM" | "MUTUAL";
  achieved: boolean;
}

/** Highest stage whose requirements are met (monotonic with `previousStage`). */
export function computeStage(milestones: readonly MilestoneState[], relationshipStatus: string, previousStage = 1): number {
  const has = (k: MilestoneKey) => milestones.some((m) => m.key === k && m.achieved);
  let stage = 1;
  if (has("FIRST_MESSAGE") || has("FIRST_CHALLENGE")) stage = 2;
  if (stage >= 2 && has("BOTH_CHATTING") && (has("FIRST_CHALLENGE") || has("VOICE_INTROS") || has("FIRST_GIFT"))) stage = 3;
  if (stage >= 3 && (has("CONSISTENT_CONVERSATIONS") || has("SHARED_ACTIVITY"))) stage = 4;
  if (stage >= 2 && (has("FIRST_DATE_PLANNED") || has("MET_IN_PERSON") || has("INTENTIONS_ALIGNED"))) stage = Math.max(stage, 5);
  if ((SPECIAL_STATUSES as readonly string[]).includes(relationshipStatus) || has("SOMETHING_SPECIAL")) stage = 6;
  return Math.max(stage, previousStage);
}

export function allowedStatuses(mode: ConnectionMode): readonly string[] {
  return RELATIONSHIP_STATUSES[mode];
}

export interface StatusState {
  relationshipStatus: string;
  proposedStatus: string | null;
  proposedBy: string | null;
}

export type StatusOutcome = "PROPOSED" | "ACCEPTED" | "UNCHANGED" | "WITHDRAWN" | "DECLINED";

/**
 * Propose a shared label. It only becomes real when the other person proposes
 * the same label or accepts the proposal. Lowering to NONE is allowed
 * unilaterally: nobody can be held in a label they no longer want.
 */
export function proposeStatus(
  mode: ConnectionMode,
  state: StatusState,
  proposer: string,
  status: string,
): { state: StatusState; outcome: StatusOutcome } {
  if (!allowedStatuses(mode).includes(status)) throw new Error(`Status ${status} is not available in ${mode.toLowerCase()} mode`);
  if (status === state.relationshipStatus && !state.proposedStatus) return { state, outcome: "UNCHANGED" };
  if (status === "NONE") {
    return { state: { relationshipStatus: "NONE", proposedStatus: null, proposedBy: null }, outcome: "WITHDRAWN" };
  }
  if (state.proposedStatus === status && state.proposedBy && state.proposedBy !== proposer) {
    return { state: { relationshipStatus: status, proposedStatus: null, proposedBy: null }, outcome: "ACCEPTED" };
  }
  return { state: { ...state, proposedStatus: status, proposedBy: proposer }, outcome: "PROPOSED" };
}

export function respondToStatus(
  state: StatusState,
  responder: string,
  accept: boolean,
): { state: StatusState; outcome: StatusOutcome } {
  if (!state.proposedStatus || !state.proposedBy) return { state, outcome: "UNCHANGED" };
  if (state.proposedBy === responder) {
    if (accept) return { state, outcome: "UNCHANGED" };
    return { state: { ...state, proposedStatus: null, proposedBy: null }, outcome: "WITHDRAWN" };
  }
  if (!accept) return { state: { ...state, proposedStatus: null, proposedBy: null }, outcome: "DECLINED" };
  return { state: { relationshipStatus: state.proposedStatus, proposedStatus: null, proposedBy: null }, outcome: "ACCEPTED" };
}

/** Gentle next-step ideas (never pressure). */
export function journeySuggestions(stage: number, mode: ConnectionMode): string[] {
  const dating = mode === "DATING";
  switch (stage) {
    case 1:
      return ["Say hi with something from their profile", "Try a quick challenge together"];
    case 2:
      return ["Play 'Would You Rather?'", "Swap voice intros"];
    case 3:
      return ["Find an activity you'd both enjoy", dating ? "Ask what a great first date looks like to them" : "Plan a hangout idea"];
    case 4:
      return [dating ? "Plan a first date (and share a safety check-in)" : "Plan a hangout together", "Try the Relationship Values Challenge"];
    case 5:
      return ["Celebrate a milestone together", "Check in on what you both want"];
    default:
      return ["Keep making memories, at your own pace"];
  }
}
