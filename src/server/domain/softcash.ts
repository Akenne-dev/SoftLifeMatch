/**
 * SoftCash: pretend money for fun. It is not real money, cannot be bought,
 * cannot be cashed out and has nothing to do with the Paystack plans.
 */
export const SOFTCASH_START = 10_000_000;
export const SOFTCASH_MIN = 1_000;
/** The most one person can send to the same person in a day, so nobody drains a wallet in a minute. */
export const SOFTCASH_DAILY_CAP_PER_PERSON = 50_000_000;

export type SoftCashStyle = "DASH" | "SPRAY" | "SHOWER";

export function formatNaira(n: number): string {
  return `₦${Math.round(n).toLocaleString("en-NG")}`;
}

/** The title that shows beside a name. The biggest achievement wins. */
export function softCashTitle(sent: number, received: number): string | null {
  if (received >= 1_000_000_000) return "Billionaire Bae 👑";
  if (received >= 250_000_000) return "Aje Butter 🧈";
  if (sent >= 500_000_000) return "Chief Spender 💸";
  if (sent >= 100_000_000) return "Owambe Sprayer 🎉";
  if (sent >= 10_000_000) return "Generous Soul 🤝";
  return null;
}

/** Monday 00:00 UTC of the week that contains `now`: when the weekly refill and the leaderboard reset. */
export function startOfWeekUtc(now: Date): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}

export function nextRefillAt(now: Date): Date {
  const d = startOfWeekUtc(now);
  d.setUTCDate(d.getUTCDate() + 7);
  return d;
}

const VERB: Record<SoftCashStyle, string> = { DASH: "dashed you", SPRAY: "sprayed you", SHOWER: "showered you with" };
const EMOJI: Record<SoftCashStyle, string> = { DASH: "💸", SPRAY: "🎉", SHOWER: "💖" };
export function softCashNotice(name: string, style: SoftCashStyle, amount: number): string {
  return `${name} ${VERB[style]} ${formatNaira(amount)} ${EMOJI[style]}`;
}
