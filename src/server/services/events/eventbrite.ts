import "server-only";
import { env } from "@/server/env";
import { cityFromText, mapLimit } from "./cities";
import type { EventProvider, NormalizedEvent } from "./types";

/**
 * Public Eventbrite listings, through SerpApi's documented Eventbrite Search API
 * (https://serpapi.com/eventbrite-search-api). Uses the same SERPAPI_API_KEY and allowance as Google Events,
 * so it makes one search a run, taking the big cities in turn (or all of them in a full sweep).
 */

const ROTATING = [
  { name: "Lagos", location: "Lagos, Lagos, Nigeria", state: "Lagos" },
  { name: "Abuja", location: "Abuja, Federal Capital Territory, Nigeria", state: "FCT" },
  { name: "Port Harcourt", location: "Port Harcourt, Rivers, Nigeria", state: "Rivers" },
  { name: "Ibadan", location: "Ibadan, Oyo, Nigeria", state: "Oyo" },
  { name: "Benin City", location: "Benin City, Edo, Nigeria", state: "Edo" },
  { name: "Enugu", location: "Enugu, Enugu, Nigeria", state: "Enugu" },
];

/** Which cities this run searches: one a day in turn, or every one in a full sweep. */
export function eventbriteCities(now = new Date(), sweep = false) {
  if (sweep) return ROTATING;
  const day = Math.floor(now.getTime() / 86_400_000);
  return [ROTATING[day % ROTATING.length]!];
}

const CATEGORY: [RegExp, string][] = [
  [/music/i, "concerts"],
  [/food|drink/i, "food"],
  [/business|science|technology|government/i, "networking"],
  [/sports|fitness|health|wellness/i, "fitness"],
  [/film|media|entertainment/i, "movies"],
  [/performing|visual arts/i, "art"],
  [/travel|outdoor/i, "outdoors"],
  [/community|culture|fashion|beauty|charity|religion|seasonal|holiday/i, "culture"],
  [/family|education|school/i, "study"],
  [/hobbies|home|lifestyle/i, "weekend"],
];

interface EventbriteItem {
  title?: string;
  link?: string;
  event_id?: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  start_time?: string;
  end_time?: string;
  address?: string[];
  venue?: { name?: string };
  price?: string;
  extracted_price?: number;
  currency?: string;
  thumbnail?: string;
  image?: string;
  category?: string;
  type?: string;
  online?: boolean;
  cancelled?: boolean;
}

/** Nigerian events are listed in West Africa Time (UTC+1, no daylight saving). */
function wat(date?: string, time?: string): Date | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const clock = time && /^\d{2}:\d{2}$/.test(time) ? time : "12:00";
  const d = new Date(`${date}T${clock}:00+01:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Maps one Eventbrite listing to the shared shape. Exported for tests. */
export function eventbriteToNormalized(item: EventbriteItem, city: { name: string; state: string }, now = new Date()): NormalizedEvent | null {
  if (!item.title || item.online) return null;
  const startsAt = wat(item.start_date, item.start_time);
  if (!startsAt || startsAt.getTime() < now.getTime() - 6 * 3_600_000) return null;
  const endsAt = wat(item.end_date ?? item.start_date, item.end_time);
  const free = item.price?.toLowerCase() === "free" || item.extracted_price === 0;
  const naira = (item.currency ?? "").toUpperCase() === "NGN" && typeof item.extracted_price === "number" ? Math.round(item.extracted_price * 100) : null;
  const address = (item.address ?? []).filter(Boolean);
  const category = CATEGORY.find(([re]) => re.test(item.category ?? ""))?.[1] ?? null;
  return {
    provider: "EVENTBRITE",
    providerEventId: item.event_id || item.link || `${item.title}|${item.start_date}`,
    title: item.title,
    description: item.description ?? null,
    categorySlug: category,
    imageUrl: item.image ?? item.thumbnail ?? null,
    startsAt,
    endsAt: endsAt && endsAt > startsAt ? endsAt : null,
    ...(() => {
      const real = cityFromText(item.address, item.title, city);
      return { city: real.name, state: real.state };
    })(),
    countryCode: "NG",
    venueName: item.venue?.name ?? address[0] ?? null,
    areaLabel: address.length > 1 ? address.slice(1).join(", ") : null,
    isFree: free ? true : null,
    priceKobo: free ? 0 : naira,
    currency: "NGN",
    eventUrl: item.link ?? null,
    ticketUrl: item.link ?? null,
    organiserName: "Eventbrite",
    status: item.cancelled ? "CANCELLED" : "SCHEDULED",
    raw: item,
  };
}

async function search(location: string, key: string): Promise<EventbriteItem[]> {
  const url = new URL("https://serpapi.com/search.json");
  url.searchParams.set("engine", "eventbrite");
  url.searchParams.set("location", location);
  url.searchParams.set("sort_by", "date");
  url.searchParams.set("api_key", key);
  const res = await fetch(url, { headers: { accept: "application/json" }, cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as { events_results?: EventbriteItem[]; error?: string };
  if (!res.ok) throw new Error(body.error ?? `Eventbrite answered ${res.status}.`);
  if (body.error && !/hasn't returned any results|no results/i.test(body.error)) throw new Error(body.error);
  return body.events_results ?? [];
}

export const eventbriteProvider: EventProvider = {
  name: "EVENTBRITE",
  label: "Listed on Eventbrite",
  configured: () => Boolean(env().SERPAPI_API_KEY),
  help: "Uses the same SERPAPI_API_KEY as Google Events (one search a day).",
  async fetchEvents(_cities, opts) {
    const key = env().SERPAPI_API_KEY!;
    const now = new Date();
    const results = await mapLimit(eventbriteCities(now, opts?.sweep), 3, async (city) =>
      (await search(city.location, key)).map((item) => eventbriteToNormalized(item, city, now)).filter((e): e is NormalizedEvent => e !== null),
    );
    const ok = results.filter((r): r is PromiseFulfilledResult<NormalizedEvent[]> => r.status === "fulfilled");
    if (!ok.length && results.length) throw (results[0] as PromiseRejectedResult).reason;
    return ok.flatMap((r) => r.value);
  },
};
