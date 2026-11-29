/**
 * First-line text screening used for messages, bios, moments and comments.
 *
 *   BLOCK — obvious spam (link floods, repeated characters, contact harvesting
 *           in bulk). The content is rejected with a clear reason.
 *   FLAG  — common scam patterns (money requests, crypto, moving off-platform
 *           quickly). Content is delivered, but the recipient sees a safety
 *           tip and the event is recorded for moderators.
 *
 * When OPENAI_API_KEY is configured the AI moderation endpoint adds a second
 * opinion for public content (see services/moderation.ts).
 */

export type ScreenVerdict = "ALLOW" | "FLAG" | "BLOCK";
export interface ScreenResult {
  verdict: ScreenVerdict;
  reasons: string[];
}

const URL_RE = /\b(?:https?:\/\/|www\.)\S+/gi;
const SCAM_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /\b(send|transfer|lend|loan)\b.{0,30}\b(money|cash|funds|naira|dollars|airtime|recharge)\b/i, reason: "money_request" },
  { re: /\b(bitcoin|btc|usdt|crypto|forex|binary option|investment plan)\b/i, reason: "crypto_or_investment" },
  { re: /\b(gift ?card|itunes card|steam card|western union|moneygram)\b/i, reason: "untraceable_payment" },
  { re: /\b(bank (details|account)|account number|bvn|otp|pin code)\b/i, reason: "financial_details" },
  { re: /\b(whatsapp|telegram|text me on|add me on)\b.{0,20}\+?\d[\d\s-]{7,}/i, reason: "off_platform_contact" },
];

export function screenText(text: string): ScreenResult {
  const reasons: string[] = [];
  const urls = text.match(URL_RE) ?? [];
  if (urls.length > 3) reasons.push("too_many_links");
  if (/(.)\1{14,}/.test(text)) reasons.push("repeated_characters");
  const phoneNumbers = text.match(/\+?\d[\d\s-]{9,}\d/g) ?? [];
  if (phoneNumbers.length > 2) reasons.push("contact_harvesting");
  if (reasons.length > 0) return { verdict: "BLOCK", reasons };

  for (const p of SCAM_PATTERNS) if (p.re.test(text)) reasons.push(p.reason);
  if (urls.length > 0) reasons.push("contains_link");
  return { verdict: reasons.length > 0 ? "FLAG" : "ALLOW", reasons };
}

export const SAFETY_TIP =
  "Stay safe: never send money, gift cards or bank details to someone you haven't met, and keep chats on SoftLifeMatch until you trust them.";
