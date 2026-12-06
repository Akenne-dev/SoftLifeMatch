import type { NormalizedEvent } from "./types";

/** Provider text is data, never markup: tags and entities are removed and whitespace is tidied. */
export function cleanText(input: unknown, max: number): string | null {
  if (typeof input !== "string") return null;
  const text = input
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;|&gt;/gi, " ")
    .replace(/&#?\w+;/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, max) : null;
}

/** Only plain web addresses are kept (https, or http for images). No credentials, no odd schemes. */
export function cleanUrl(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 600) return null;
  try {
    const u = new URL(input.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export interface CleanEvent extends Required<Pick<NormalizedEvent, "provider" | "providerEventId" | "title" | "startsAt" | "city">> {
  description: string | null;
  categorySlug: string | null;
  imageUrl: string | null;
  endsAt: Date | null;
  state: string | null;
  countryCode: string;
  venueName: string | null;
  areaLabel: string | null;
  isFree: boolean | null;
  priceKobo: number | null;
  currency: string;
  eventUrl: string | null;
  ticketUrl: string | null;
  organiserName: string | null;
  status: "SCHEDULED" | "CANCELLED";
  raw: unknown;
}

/** Validates one event. Returns null (and so skips it) when it is unusable. */
export function cleanEvent(e: NormalizedEvent): CleanEvent | null {
  const title = cleanText(e.title, 140);
  const city = cleanText(e.city, 80);
  const providerEventId = cleanText(e.providerEventId, 120);
  const provider = cleanText(e.provider, 40);
  if (!title || title.length < 3 || !city || !providerEventId || !provider) return null;
  if (!(e.startsAt instanceof Date) || Number.isNaN(e.startsAt.getTime())) return null;
  const endsAt = e.endsAt instanceof Date && !Number.isNaN(e.endsAt.getTime()) && e.endsAt > e.startsAt ? e.endsAt : null;
  const priceKobo = typeof e.priceKobo === "number" && Number.isFinite(e.priceKobo) && e.priceKobo >= 0 ? Math.round(e.priceKobo) : null;
  return {
    provider,
    providerEventId,
    title,
    description: cleanText(e.description, 2000),
    categorySlug: cleanText(e.categorySlug, 40),
    imageUrl: cleanUrl(e.imageUrl),
    startsAt: e.startsAt,
    endsAt,
    city,
    state: cleanText(e.state, 60),
    countryCode: (cleanText(e.countryCode, 2) ?? "NG").toUpperCase(),
    venueName: cleanText(e.venueName, 120),
    areaLabel: cleanText(e.areaLabel, 120),
    isFree: e.isFree ?? (priceKobo === 0 ? true : null),
    priceKobo,
    currency: (cleanText(e.currency, 3) ?? "NGN").toUpperCase(),
    eventUrl: cleanUrl(e.eventUrl),
    ticketUrl: cleanUrl(e.ticketUrl),
    organiserName: cleanText(e.organiserName, 120),
    status: e.status === "CANCELLED" ? "CANCELLED" : "SCHEDULED",
    raw: e.raw ?? null,
  };
}
