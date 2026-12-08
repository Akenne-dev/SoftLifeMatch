import { useSyncExternalStore } from "react";

/** Client-side queue behaviour. Server-side policy lives in CHEMISTRY_QUEUE (domain/chemistry.ts). */
export const CHEMISTRY_CLIENT = {
  /** How long the prominent "searching" animation runs before we ask what the person wants to do. */
  foregroundWaitSeconds: 75,
  /** How often an open Chemistry page checks for a match. */
  foregroundPollMs: 5000,
  /** How often a background wait checks (also keeps the queue entry alive). */
  backgroundPollMs: 60000,
} as const;

const KEY = "slm-chemistry-background";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** True when the person chose "Continue in background". */
export function setChemistryBackground(on: boolean) {
  try {
    if (on) window.localStorage.setItem(KEY, "1");
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: the choice just lasts until reload */
  }
  listeners.forEach((l) => l());
}

export function useChemistryBackground(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => false,
  );
}

export function formatWait(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/* ------------------------------------------------------------------ Chemistry Warm-up */
export interface WarmupQuestion {
  prompt: string;
  options: string[];
  starter: string;
}

/** Optional daily icebreakers. Not part of matching; answers stay on this device. */
export const WARMUP_QUESTIONS: WarmupQuestion[] = [
  { prompt: "What's your ideal spontaneous weekend?", options: ["A surprise road trip", "A cosy movie night", "A concert or party", "Brunch and deep conversations"], starter: "Ask your next connection: what's the most spontaneous thing you've ever done?" },
  { prompt: "What's the best way to start a Saturday?", options: ["Slow breakfast", "Gym or a run", "Sleeping in", "Market or errands with music"], starter: "Try: what does your perfect slow morning look like?" },
  { prompt: "Pick a first-date vibe.", options: ["Dinner and conversation", "Walk and ice cream", "Games or karaoke", "Something outdoors"], starter: "Try: what was the best date you've ever been on, and why?" },
  { prompt: "How do you recharge?", options: ["Time alone", "A small circle of friends", "Music and dancing", "Food, always food"], starter: "Try: what's one small thing that instantly improves your day?" },
  { prompt: "Which trip would you take tomorrow?", options: ["Beach escape", "A new city", "Mountains and nature", "Home to see family"], starter: "Try: where is the one place you'd love to take someone?" },
  { prompt: "What matters most in a conversation?", options: ["Making each other laugh", "Honest, deep talk", "Shared ambitions", "Easy comfortable silence"], starter: "Try: what topic could you talk about for hours?" },
  { prompt: "Your love language, if you had to pick one?", options: ["Words of affirmation", "Quality time", "Thoughtful gifts", "Acts of service"], starter: "Try: when did you last feel really appreciated?" },
  { prompt: "Pick a Sunday plan.", options: ["Church or quiet reflection", "Jollof and a long lunch", "Catching up on shows", "Exploring somewhere new"], starter: "Try: what is a small ritual you never skip?" },
  { prompt: "What would you cook for someone you like?", options: ["Jollof rice", "Something from scratch, no recipe", "Suya, outside", "I'd order and look impressive"], starter: "Try: what's the dish that reminds you of home?" },
  { prompt: "Which song mood fits you today?", options: ["Afrobeats and joy", "Slow R&B", "Throwback classics", "Something instrumental"], starter: "Try: what song never fails to lift your mood?" },
];

export function warmupToday(): { day: string; question: WarmupQuestion } {
  const d = new Date(Date.now() + 60 * 60 * 1000); // Lagos is UTC+1
  const day = d.toISOString().slice(0, 10);
  const n = Math.floor(d.getTime() / 86400000);
  return { day, question: WARMUP_QUESTIONS[n % WARMUP_QUESTIONS.length]! };
}

const warmupListeners = new Set<() => void>();
const warmupKey = (day: string) => `slm-warmup-${day}`;

export function saveWarmup(day: string, option: string) {
  try {
    window.localStorage.setItem(warmupKey(day), option);
  } catch {
    /* ignore */
  }
  warmupListeners.forEach((l) => l());
}

export function useWarmupAnswer(day: string): string | null {
  return useSyncExternalStore(
    (cb) => {
      warmupListeners.add(cb);
      return () => void warmupListeners.delete(cb);
    },
    () => {
      try {
        return window.localStorage.getItem(warmupKey(day));
      } catch {
        return null;
      }
    },
    () => null,
  );
}
