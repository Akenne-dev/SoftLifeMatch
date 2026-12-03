/** Shared by the SoftCash screens. SoftCash is pretend money: it can't be bought or cashed out. */
export type SoftCashStyleKey = "DASH" | "SPRAY" | "SHOWER";

export const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

export const STYLE_INFO: Record<SoftCashStyleKey, { label: string; emoji: string; hint: string; verb: string }> = {
  DASH: { label: "Dash", emoji: "💸", hint: "A quick one for anybody", verb: "dashed" },
  SPRAY: { label: "Spray", emoji: "🎉", hint: "Owambe style, throw it up", verb: "sprayed" },
  SHOWER: { label: "Shower with love", emoji: "💖", hint: "For that special person", verb: "showered love on" },
};

export const ASK_NOTE_CHIPS = ["Abeg, for transport 🚌", "Small chops money 🍢", "Fuel money ⛽", "Data money 📶", "Abeg o, sapa dey 😅", "Rent is calling 🏠"];

export const AMOUNT_CHIPS = [100_000, 1_000_000, 5_000_000, 10_000_000];

export const NOTE_CHIPS = ["For the jollof 🍚", "Chop life 🍗", "Abeg collect am 🙏", "Na you biggest 🔥", "Oya, enjoy 😎", "No wahala o 🤝", "Gbam! 💥", "Omo, you fine o 😍", "You be correct person 💖", "Shine on ✨"];

export function compactNaira(n: number): string {
  if (n >= 1_000_000_000) return `₦${+(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `₦${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `₦${+(n / 1_000).toFixed(0)}k`;
  return naira(n);
}
