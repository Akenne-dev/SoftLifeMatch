/**
 * Gift economy rules (mirrors public.send_gift / claim_weekly_gift_allowance so
 * the UI can explain decisions; the database remains the source of truth).
 */

export interface GiftRuleInput {
  gift: { romantic: boolean; isPremium: boolean; active: boolean };
  relationship: { connected: boolean; datingMatch: boolean };
  recipientAcceptsGifts: boolean;
  blocked: boolean;
  inventoryQuantity: number;
  sentLast24h: number;
}

export type GiftDenial =
  | "INACTIVE_GIFT"
  | "BLOCKED"
  | "RECIPIENT_NOT_ACCEPTING"
  | "ROMANTIC_REQUIRES_DATING_MATCH"
  | "NOT_CONNECTED"
  | "DAILY_LIMIT"
  | "INSUFFICIENT_BALANCE";

/**
 * Who a gift suits. Romantic gifts are for dating connections, friendship gifts
 * are for friends, and everyday gifts (a coffee, a smiley) suit anyone.
 */
export type GiftAudience = "ROMANTIC" | "FRIENDLY" | "EVERYONE";

export function giftAudience(gift: { romantic: boolean; category: string }): GiftAudience {
  if (gift.romantic) return "ROMANTIC";
  return gift.category === "FRIENDSHIP" ? "FRIENDLY" : "EVERYONE";
}

/** Whether a gift fits the kind of connection two people have. */
export function giftFitsConnection(audience: GiftAudience, mode: "DATING" | "FRIENDSHIP" | null): boolean {
  if (!mode) return true;
  return audience === "EVERYONE" || (audience === "ROMANTIC" ? mode === "DATING" : mode === "FRIENDSHIP");
}

export const DAILY_GIFT_LIMIT = 50;
export const ALLOWANCE_STOCKPILE_WEEKS = 4;

export function canSendGift(input: GiftRuleInput): { ok: true } | { ok: false; reason: GiftDenial } {
  if (!input.gift.active) return { ok: false, reason: "INACTIVE_GIFT" };
  if (input.blocked) return { ok: false, reason: "BLOCKED" };
  if (!input.recipientAcceptsGifts) return { ok: false, reason: "RECIPIENT_NOT_ACCEPTING" };
  if (input.gift.romantic && !input.relationship.datingMatch) return { ok: false, reason: "ROMANTIC_REQUIRES_DATING_MATCH" };
  if (!input.relationship.connected) return { ok: false, reason: "NOT_CONNECTED" };
  if (input.sentLast24h >= DAILY_GIFT_LIMIT) return { ok: false, reason: "DAILY_LIMIT" };
  if (input.inventoryQuantity < 1) return { ok: false, reason: "INSUFFICIENT_BALANCE" };
  return { ok: true };
}

/** New quantity after a weekly claim; stockpiles cap at four weeks' worth. */
export function applyWeeklyAllowance(current: number, weeklyAllowance: number): number {
  if (weeklyAllowance <= 0) return current;
  return Math.min(current + weeklyAllowance, weeklyAllowance * ALLOWANCE_STOCKPILE_WEEKS);
}

/** ISO week identifier matching PostgreSQL's to_char(..., 'IYYY-"W"IW'). */
export function isoWeekPeriod(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** Start of the next ISO week (Monday 00:00 UTC). */
export function nextWeeklyClaimAt(now: Date): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const daysUntilMonday = ((8 - (d.getUTCDay() || 7)) % 7) || 7;
  return new Date(d.getTime() + daysUntilMonday * 86_400_000);
}

export function formatKobo(kobo: number, currency = "NGN"): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: kobo % 100 === 0 ? 0 : 2,
  }).format(kobo / 100);
}

/** The emoji for each gift, matching public.gifts.icon. */
export const GIFT_EMOJI: Record<string, string> = {
  rose: "🌹", heart: "❤️", coffee: "☕", chocolate: "🍫", flowers: "🌷", sticker: "🥰", hug: "🤗", star: "⭐", smiley: "😊",
  "bestie-badge": "🏅", "friendship-bracelet": "📿", pizza: "🍕", "gaming-token": "🎮", celebration: "🎉",
  "coffee-invite": "🫖", "movie-night": "🍿", "concert-surprise": "🎤", "activity-voucher": "🎫",
  "luxury-bouquet": "💐", "romantic-box": "🎁", "birthday-surprise": "🎂", fireworks: "🎆", "personal-card": "💌", "harmattan-glow": "🏮",
};
