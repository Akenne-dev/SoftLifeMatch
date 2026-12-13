/** Shared by the SoftCash screens. */
export type SoftCashStyleKey = "DASH" | "SPRAY" | "SHOWER";

export const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

export const STYLE_INFO: Record<SoftCashStyleKey, { label: string; emoji: string; hint: string; verb: string }> = {
  DASH: { label: "Dash", emoji: "🫴💵", hint: "A quick one for anybody", verb: "dashed" },
  SPRAY: { label: "Spray", emoji: "💸", hint: "Owambe style, throw it up", verb: "sprayed" },
  SHOWER: { label: "Shower with love", emoji: "💵💖💸", hint: "For that special person", verb: "showered love on" },
};

export const ASK_NOTE_CHIPS = ["Abeg, for transport 🚌", "Snack money, please 🍢", "Help me with fuel ⛽", "I need data 📶", "Abeg o, sapa dey 😅", "Rent is due 🏠"];

export const AMOUNT_CHIPS = [100_000, 1_000_000, 5_000_000, 10_000_000];

export const NOTE_CHIPS = ["For the jollof 🍚", "Treat yourself 🍗", "Abeg collect am 🙏", "You are the best 🔥", "Oya, enjoy 😎", "Thank you so much 🤝", "Gbam! 💥", "You look amazing 😍", "You are special 💖", "Shine on ✨"];

export function compactNaira(n: number): string {
  if (n >= 1_000_000_000) return `₦${+(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `₦${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `₦${+(n / 1_000).toFixed(0)}k`;
  return naira(n);
}

/** The ring around a photo for each profile frame sold in the SoftCash shop. */
export const FRAME_STYLE: Record<string, string> = {
  rose: "ring-4 ring-[#e58fa3] shadow-[0_0_18px_#e58fa388]",
  gold: "ring-4 ring-[#e8b866] shadow-[0_0_20px_#e8b86699]",
  aurora: "ring-4 ring-[#4fd1c5] shadow-[0_0_22px_#4fd1c5aa,0_0_34px_#7f9cf5aa]",
  royal: "ring-4 ring-[#9f7aea] shadow-[0_0_22px_#9f7aeaaa,0_0_30px_#e8b866aa]",
};

export const frameClass = (frame?: string | null) => (frame ? (FRAME_STYLE[frame] ?? "") : "");
