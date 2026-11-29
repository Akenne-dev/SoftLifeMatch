import { COMMUNICATION_LABEL, LOVE_LANGUAGE_LABEL, type CommunicationStyle } from "@/lib/constants";

/**
 * Love DNA: a playful self-description built from the user's own answers.
 * Archetypes are fun labels, not psychological diagnoses, and comparisons
 * describe genuine overlaps and differences without claiming scientific
 * validity.
 */

export const DIMENSIONS = ["ROMANCE", "ADVENTURE", "INTENTION", "SOCIAL", "CALM", "FREEDOM", "DEPTH"] as const;
export type Dimension = (typeof DIMENSIONS)[number];
export type DimensionScores = Record<Dimension, number>;

export const ARCHETYPES = {
  SOFT_ROMANTIC: {
    dimension: "ROMANCE",
    title: "The Soft Romantic",
    tagline: "Love notes, slow dances, and remembering the little things.",
    description:
      "You show care in thoughtful, tender ways and you notice details other people miss. Warmth and affection are your love language in action.",
  },
  ADVENTURE_SOUL: {
    dimension: "ADVENTURE",
    title: "The Adventure Soul",
    tagline: "The best stories start with 'let's just go'.",
    description:
      "New places, new food, new experiences: you connect through doing things together and you bring the spark of discovery to every friendship.",
  },
  INTENTIONAL_LOVER: {
    dimension: "INTENTION",
    title: "The Intentional Lover",
    tagline: "Clear, consistent and here to build something real.",
    description:
      "You know what you value and you show up with consistency. People feel safe with you because your words and actions match.",
  },
  SOCIAL_BUTTERFLY: {
    dimension: "SOCIAL",
    title: "The Social Butterfly",
    tagline: "Every room gets warmer when you walk in.",
    description:
      "You light up around people and love bringing your worlds together. Laughter, group plans and good energy follow you everywhere.",
  },
  QUIET_DREAMER: {
    dimension: "CALM",
    title: "The Quiet Dreamer",
    tagline: "Cosy nights, deep comfort and a peaceful kind of love.",
    description:
      "You value calm, safe spaces and unhurried time together. You're a steady presence, and your affection runs deep.",
  },
  FREE_SPIRIT: {
    dimension: "FREEDOM",
    title: "The Free Spirit",
    tagline: "No scripts, no pressure, just real moments.",
    description:
      "You value independence and spontaneity and you let connections unfold naturally. You give the people in your life room to be themselves.",
  },
  DEEP_CONVERSATIONALIST: {
    dimension: "DEPTH",
    title: "The Deep Conversationalist",
    tagline: "Skip the small talk. Tell me what keeps you up at night.",
    description:
      "Meaningful conversation is where you feel connected. You listen closely, ask the real questions and love learning what makes people tick.",
  },
} as const satisfies Record<string, { dimension: Dimension; title: string; tagline: string; description: string }>;

export type Archetype = keyof typeof ARCHETYPES;

export interface LoveDnaChoice {
  value: string;
  label: string;
  scores?: Partial<Record<Dimension, number>>;
}

export type LoveDnaQuestionOptions =
  | { choices: LoveDnaChoice[]; max?: number }
  | { minLabel: string; maxLabel: string; low: Partial<Record<Dimension, number>>; high: Partial<Record<Dimension, number>> };

export interface LoveDnaQuestion {
  id: string;
  key: string;
  kind: "SINGLE" | "MULTI" | "SCALE";
  options: LoveDnaQuestionOptions;
}

export type LoveDnaAnswer = { value?: string; values?: string[]; scale?: number };

export interface LoveDnaComputation {
  archetype: Archetype;
  dimensions: DimensionScores;
  loveLanguages: string[];
  communicationStyle: CommunicationStyle | null;
  coreValues: string[];
  summary: string;
  answeredCount: number;
}

export const MIN_ANSWERS_FOR_RESULT = 8;

function emptyScores(): DimensionScores {
  return { ROMANCE: 0, ADVENTURE: 0, INTENTION: 0, SOCIAL: 0, CALM: 0, FREEDOM: 0, DEPTH: 0 };
}

function addScores(target: DimensionScores, add: Partial<Record<Dimension, number>> | undefined, factor = 1) {
  if (!add) return;
  for (const d of DIMENSIONS) target[d] += (add[d] ?? 0) * factor;
}

export function computeLoveDna(
  questions: readonly LoveDnaQuestion[],
  answers: ReadonlyMap<string, LoveDnaAnswer>,
): LoveDnaComputation {
  const raw = emptyScores();
  let loveLanguages: string[] = [];
  let communicationStyle: CommunicationStyle | null = null;
  let coreValues: string[] = [];
  let answeredCount = 0;

  for (const q of questions) {
    const a = answers.get(q.id);
    if (!a) continue;
    answeredCount++;
    const opts = q.options;
    if (q.kind === "SCALE" && "low" in opts) {
      const v = Math.min(5, Math.max(1, a.scale ?? 3));
      const t = (v - 1) / 4; // 0 → fully "low", 1 → fully "high"
      addScores(raw, opts.low, 1 - t);
      addScores(raw, opts.high, t);
      continue;
    }
    if (!("choices" in opts)) continue;
    const picked = q.kind === "MULTI" ? (a.values ?? []).slice(0, opts.max ?? 3) : a.value ? [a.value] : [];
    for (const value of picked) addScores(raw, opts.choices.find((c) => c.value === value)?.scores);
    if (q.key === "love_languages") loveLanguages = picked;
    if (q.key === "values") coreValues = picked;
    if (q.key === "communication" && picked[0]) communicationStyle = picked[0] as CommunicationStyle;
  }

  const max = Math.max(1, ...DIMENSIONS.map((d) => raw[d]));
  const dimensions = emptyScores();
  for (const d of DIMENSIONS) dimensions[d] = Math.round((raw[d] / max) * 100);

  // Highest dimension wins; ties resolve in DIMENSIONS order for stability.
  const top = DIMENSIONS.reduce((best, d) => (raw[d] > raw[best] ? d : best), DIMENSIONS[0]);
  const archetype = (Object.keys(ARCHETYPES) as Archetype[]).find((k) => ARCHETYPES[k].dimension === top) ?? "FREE_SPIRIT";

  const info = ARCHETYPES[archetype];
  const parts: string[] = [info.description];
  if (loveLanguages.length) {
    parts.push(`You feel most appreciated through ${loveLanguages.map((l) => (LOVE_LANGUAGE_LABEL[l] ?? l).toLowerCase()).join(" and ")}.`);
  }
  if (communicationStyle) {
    parts.push(`Your preferred way to stay in touch: ${COMMUNICATION_LABEL[communicationStyle].toLowerCase()}.`);
  }

  return { archetype, dimensions, loveLanguages, communicationStyle, coreValues, summary: parts.join(" "), answeredCount };
}

export interface LoveDnaComparison {
  highlights: string[];
  differences: string[];
}

/** Plain-language comparison of two results: overlaps and honest differences. */
export function compareLoveDna(
  a: { archetype: Archetype; dimensions: DimensionScores; loveLanguages: string[]; communicationStyle: string | null },
  b: { archetype: Archetype; dimensions: DimensionScores; loveLanguages: string[]; communicationStyle: string | null },
): LoveDnaComparison {
  const highlights: string[] = [];
  const differences: string[] = [];
  if (a.archetype === b.archetype) highlights.push(`You're both ${ARCHETYPES[a.archetype].title}s`);
  const sharedLanguages = a.loveLanguages.filter((l) => b.loveLanguages.includes(l));
  if (sharedLanguages.length) {
    highlights.push(`You both appreciate ${sharedLanguages.map((l) => (LOVE_LANGUAGE_LABEL[l] ?? l).toLowerCase()).join(" and ")}`);
  }
  if (a.communicationStyle && a.communicationStyle === b.communicationStyle) {
    highlights.push("You like to keep in touch the same way");
  } else if (a.communicationStyle && b.communicationStyle) {
    differences.push(
      `You prefer ${COMMUNICATION_LABEL[a.communicationStyle as CommunicationStyle]?.toLowerCase() ?? "one style"}, they prefer ${
        COMMUNICATION_LABEL[b.communicationStyle as CommunicationStyle]?.toLowerCase() ?? "another"
      }. Worth talking about early.`,
    );
  }
  const labels: Record<Dimension, string> = {
    ROMANCE: "romance",
    ADVENTURE: "adventure",
    INTENTION: "intentionality",
    SOCIAL: "social energy",
    CALM: "calm and comfort",
    FREEDOM: "independence",
    DEPTH: "deep conversation",
  };
  for (const d of DIMENSIONS) {
    const gap = a.dimensions[d] - b.dimensions[d];
    if (a.dimensions[d] >= 60 && b.dimensions[d] >= 60) highlights.push(`You both score high on ${labels[d]}`);
    else if (Math.abs(gap) >= 50) differences.push(`${gap > 0 ? "You lean" : "They lean"} more towards ${labels[d]}`);
  }
  return { highlights: highlights.slice(0, 4), differences: differences.slice(0, 3) };
}
