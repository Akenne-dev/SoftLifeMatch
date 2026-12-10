import "server-only";
import { createHash } from "node:crypto";
import { env } from "@/server/env";
import { cityFromText, mapLimit } from "./cities";
import type { EventProvider, NormalizedEvent } from "./types";

/**
 * Public events from Google's event listings, through SerpApi's documented Google Events API
 * (https://serpapi.com/google-events-api). Needs SERPAPI_API_KEY. The free plan gives 250 searches
 * a month, so each sync makes one search per city for a handful of cities, about once a day.
 */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const LAGOS_OFFSET_HOURS = 1; // West Africa Time, no daylight saving

type Clock = { hour: number; minute: number } | null;

function parseClock(text: string, fallbackMeridiem?: string): Clock {
  const m = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2] ?? 0);
  const meridiem = (m[3] ?? fallbackMeridiem ?? "").toLowerCase();
  if (hour > 23 || minute > 59) return null;
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (!meridiem && !m[2]) return null; // a bare number is a day, not a time
  return { hour, minute };
}

function lagosDate(year: number, month: number, day: number, clock: Clock): Date {
  const { hour, minute } = clock ?? { hour: 12, minute: 0 };
  return new Date(Date.UTC(year, month, day, hour - LAGOS_OFFSET_HOURS, minute));
}

/** One side of a range: "Sat, Dec 13, 8 PM", "Dec 13", "8:30 PM", "Today, 7 PM". */
function parseSide(side: string, now: Date, fallbackMeridiem?: string): { date: { y: number; m: number; d: number } | null; clock: Clock } {
  const text = side.replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s*/i, "").trim();
  let date: { y: number; m: number; d: number } | null = null;
  let rest = text;
  const md = text.match(/\b([a-z]{3})[a-z]*\.?\s+(\d{1,2})\b/i) ?? null;
  const dm = md ? null : text.match(/\b(\d{1,2})\s+([a-z]{3})[a-z]*\b/i);
  const monthName = md?.[1] ?? dm?.[2];
  const dayText = md?.[2] ?? dm?.[1];
  const month = monthName ? MONTHS.indexOf(monthName.toLowerCase()) : -1;
  if (month >= 0 && dayText) {
    const day = Number(dayText);
    let year = now.getUTCFullYear();
    // Listings leave out the year: a date well in the past means next year.
    if (lagosDate(year, month, day, { hour: 23, minute: 59 }).getTime() < now.getTime() - 2 * 86_400_000) year += 1;
    date = { y: year, m: month, d: day };
    rest = text.replace((md ?? dm)![0], "");
  } else if (/\btoday\b/i.test(text) || /\btomorrow\b/i.test(text)) {
    const lagosNow = new Date(now.getTime() + LAGOS_OFFSET_HOURS * 3_600_000);
    const plus = /\btomorrow\b/i.test(text) ? 1 : 0;
    const t = new Date(Date.UTC(lagosNow.getUTCFullYear(), lagosNow.getUTCMonth(), lagosNow.getUTCDate() + plus));
    date = { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() };
    rest = text.replace(/\b(today|tomorrow)\b/i, "");
  }
  return { date, clock: parseClock(rest, fallbackMeridiem) };
}

/** Turns Google's free-text event time into start and end instants. Exported for tests. */
export function parseEventWhen(when: string | undefined, startDate: string | undefined, now = new Date()): { startsAt: Date; endsAt: Date | null } | null {
  const text = (when || startDate || "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const [left, right] = text.split(/\s+[–—-]\s+/);
  const rightMeridiem = right?.match(/\b(am|pm)\b/i)?.[1];
  const start = parseSide(left!, now, rightMeridiem);
  const startDay = start.date ?? (startDate ? parseSide(startDate, now).date : null);
  if (!startDay) return null;
  const startsAt = lagosDate(startDay.y, startDay.m, startDay.d, start.clock);
  let endsAt: Date | null = null;
  if (right) {
    const end = parseSide(right, now);
    // "Dec 13 – 15": a bare day number on the right is a day in the same month.
    const bareDay = !end.date && !end.clock ? right.match(/^\s*(\d{1,2})\s*$/) : null;
    const endDay = end.date ?? (bareDay ? { ...startDay, d: Number(bareDay[1]) } : startDay);
    if (end.clock || end.date || bareDay) {
      endsAt = lagosDate(endDay.y, endDay.m, endDay.d, end.clock ?? (end.date || bareDay ? { hour: 23, minute: 0 } : null));
      if (endsAt <= startsAt) endsAt = new Date(endsAt.getTime() + 86_400_000); // ends after midnight
    }
  }
  return { startsAt, endsAt };
}

const CATEGORY_WORDS: [string, RegExp][] = [
  ["concerts", /\b(concert|live music|gig|tour|afrobeats?|jazz|orchestra|choir|music festival|album|band|dj set)\b/i],
  ["nightlife", /\b(party|night ?club|rave|lounge|club night|day party|owambe|dj|turn up)\b/i],
  ["food", /\b(food|brunch|dinner|tasting|wine|cocktail|chef|cook|restaurant|bbq|barbecue|suya)\b/i],
  ["fitness", /\b(run|marathon|yoga|fitness|workout|gym|bootcamp|pilates|5k|10k)\b/i],
  ["sports", /\b(football|match|basketball|tennis|league|cup|tournament|boxing|golf)\b/i],
  ["movies", /\b(film|movie|cinema|screening|premiere)\b/i],
  ["art", /\b(art|exhibition|gallery|painting|photography|craft|poetry|theatre|theater|comedy|stand-up|play)\b/i],
  ["gaming", /\b(gaming|esports|game night|video game|fifa)\b/i],
  ["networking", /\b(summit|conference|networking|meetup|tech|startup|business|career|workshop|masterclass|forum|expo)\b/i],
  ["culture", /\b(festival|carnival|culture|cultural|heritage|fashion|book|literary)\b/i],
  ["outdoors", /\b(beach|hike|hiking|picnic|outdoor|park|boat|kayak)\b/i],
  ["travel", /\b(trip|tour of|travel|getaway|excursion)\b/i],
];

function guessCategory(text: string): string | null {
  for (const [slug, words] of CATEGORY_WORDS) if (words.test(text)) return slug;
  return null;
}

interface GoogleEvent {
  title?: string;
  type?: string;
  description?: string;
  link?: string;
  image?: string;
  thumbnail?: string;
  date?: { start_date?: string; when?: string };
  address?: string[];
  venue?: { name?: string; link?: string };
  ticket_info?: { source?: string; link?: string; link_type?: string }[];
}

/** Maps one Google listing to the shared shape. Exported for tests. */
export function toNormalized(item: GoogleEvent, city: { name: string; state: string | null }, now = new Date()): NormalizedEvent | null {
  if (!item.title) return null;
  const time = parseEventWhen(item.date?.when, item.date?.start_date, now);
  if (!time) return null;
  // Past events (or ones too far ahead to be reliable) are skipped.
  if (time.startsAt.getTime() < now.getTime() - 6 * 3_600_000 || time.startsAt.getTime() > now.getTime() + 180 * 86_400_000) return null;
  const tickets = item.ticket_info?.find((t) => t.link_type === "tickets" && t.link) ?? null;
  const info = item.ticket_info?.find((t) => t.link_type !== "tickets" && t.link) ?? null;
  const address = (item.address ?? []).filter(Boolean);
  const venueName = item.venue?.name ?? address[0] ?? null;
  const area = address.length > 1 ? address.slice(1).join(", ") : null;
  const text = `${item.title} ${item.type ?? ""} ${item.description ?? ""}`;
  const id = createHash("sha1").update(`${item.title.toLowerCase()}|${time.startsAt.toISOString().slice(0, 10)}|${city.name.toLowerCase()}`).digest("hex").slice(0, 24);
  const free = /\bfree\b/i.test(`${item.title} ${item.description ?? ""}`) ? true : null;
  return {
    provider: "GOOGLE_EVENTS",
    providerEventId: id,
    title: item.title,
    description: item.description ?? item.type ?? null,
    categorySlug: guessCategory(text),
    imageUrl: item.image ?? item.thumbnail ?? null,
    startsAt: time.startsAt,
    endsAt: time.endsAt,
    ...(() => {
      const real = cityFromText(item.address, item.title, city);
      return { city: real.name, state: real.state };
    })(),
    countryCode: "NG",
    venueName,
    areaLabel: area,
    isFree: free,
    eventUrl: item.link ?? info?.link ?? tickets?.link ?? null,
    ticketUrl: tickets?.link ?? null,
    organiserName: tickets?.source ?? info?.source ?? null,
    raw: item,
  };
}

/** One search per city keeps the free allowance going; the state name helps Google pick the right place. */
const QUERIES = (city: { name: string; state: string | null }) => [`Events in ${city.name}${city.state && city.state !== city.name ? `, ${city.state}` : ""}, Nigeria`];

const concertQuery = (city: { name: string; state: string | null }) => `Concerts in ${city.name}, Nigeria`;

async function search(q: string, key: string): Promise<GoogleEvent[]> {
  const url = new URL("https://serpapi.com/search.json");
  url.searchParams.set("engine", "google_events");
  url.searchParams.set("q", q);
  url.searchParams.set("hl", "en");
  url.searchParams.set("gl", "ng");
  url.searchParams.set("api_key", key);
  const res = await fetch(url, { headers: { accept: "application/json" }, cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as { events_results?: GoogleEvent[]; error?: string };
  if (!res.ok) throw new Error(body.error ?? `Google Events answered ${res.status}.`);
  // "Google hasn't returned any results" is a normal empty answer, not a failure.
  if (body.error && !/hasn't returned any results/i.test(body.error)) throw new Error(body.error);
  return body.events_results ?? [];
}

export const googleEventsProvider: EventProvider = {
  name: "GOOGLE_EVENTS",
  label: "Listed on Google Events",
  configured: () => Boolean(env().SERPAPI_API_KEY),
  help: "Add SERPAPI_API_KEY (free at serpapi.com, 250 searches a month) to list real public events from Google.",
  async fetchEvents(cities, opts) {
    const key = env().SERPAPI_API_KEY!;
    const now = new Date();
    // A few searches at a time: Google Events can take several seconds each.
    const jobs = cities.flatMap((city) => QUERIES(city).map((q) => ({ city, q, concerts: false })));
    // One city a day also gets a concert search, so concerts are found in every state in turn.
    // (Not on a full sweep: that already uses a search for every city.)
    const turn = cities[Math.floor(now.getTime() / 86_400_000) % cities.length];
    if (turn && !opts?.sweep) jobs.push({ city: turn, q: concertQuery(turn), concerts: true });
    const results = await mapLimit(jobs, 4, async ({ city, q, concerts }) =>
      (await search(q, key))
        .map((item) => toNormalized(item, city, now))
        .filter((e): e is NormalizedEvent => e !== null)
        .map((e) => (concerts && !e.categorySlug ? { ...e, categorySlug: "concerts" } : e)),
    );
    // One failed search doesn't lose the others; only fail when every search failed.
    const ok = results.filter((r): r is PromiseFulfilledResult<NormalizedEvent[]> => r.status === "fulfilled");
    if (!ok.length && results.length) throw (results[0] as PromiseRejectedResult).reason;
    return ok.flatMap((r) => r.value);
  },
};
