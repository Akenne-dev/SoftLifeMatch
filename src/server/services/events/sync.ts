import "server-only";
import type { Database, Queryable } from "@/server/db";
import { reportError } from "../observability";
import { cleanEvent, type CleanEvent } from "./sanitize";
import type { EventProvider, NormalizedEvent } from "./types";

/**
 * Event providers. A provider appears here only once it has a documented, authorised API and credentials.
 * AllEvents does not publish API documentation: access, endpoints and terms come from a written agreement
 * (see docs/EVENTS.md), so nothing here pretends to call it. Staff add events by hand until one is connected.
 */
export const PROVIDERS: EventProvider[] = [];

/** Inserts or updates one validated event. Returns true if a row was written. Duplicates are never created. */
export async function upsertEvent(q: Queryable, e: CleanEvent, opts: { createdBy?: string | null } = {}): Promise<boolean> {
  // The same event from two providers, or typed twice: same title, same day, same city.
  const twin = await q.one<{ id: string }>(
    `select id from public.external_events
     where not (provider = $1 and provider_event_id = $2)
       and lower(title) = lower($3) and lower(city) = lower($4) and (starts_at at time zone 'Africa/Lagos')::date = ($5::timestamptz at time zone 'Africa/Lagos')::date`,
    [e.provider, e.providerEventId, e.title, e.city, e.startsAt.toISOString()],
  );
  if (twin) return false;
  const row = await q.one<{ id: string }>(
    `insert into public.external_events
       (provider, provider_event_id, title, description, category_id, image_url, starts_at, ends_at, city, state, country_code, venue_name, area_label,
        is_free, price_kobo, currency, event_url, ticket_url, organiser_name, status, raw, synced_at, verified_at, created_by)
     values ($1, $2, $3, $4, (select id from public.activity_categories where slug = $5), $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21::jsonb, now(), now(), $22)
     on conflict (provider, provider_event_id) do update set
       title = excluded.title, description = excluded.description, category_id = excluded.category_id, image_url = excluded.image_url,
       starts_at = excluded.starts_at, ends_at = excluded.ends_at, city = excluded.city, state = excluded.state, venue_name = excluded.venue_name,
       area_label = excluded.area_label, is_free = excluded.is_free, price_kobo = excluded.price_kobo, currency = excluded.currency,
       event_url = excluded.event_url, ticket_url = excluded.ticket_url, organiser_name = excluded.organiser_name, status = excluded.status,
       raw = excluded.raw, synced_at = now(), verified_at = now()
     returning id`,
    [
      e.provider, e.providerEventId, e.title, e.description, e.categorySlug, e.imageUrl, e.startsAt.toISOString(), e.endsAt?.toISOString() ?? null, e.city, e.state,
      e.countryCode, e.venueName, e.areaLabel, e.isFree, e.priceKobo, e.currency, e.eventUrl, e.ticketUrl, e.organiserName, e.status,
      e.raw === null ? null : JSON.stringify(e.raw), opts.createdBy ?? null,
    ],
  );
  return Boolean(row);
}

/** Validates a batch and writes what is usable. Bad records are skipped, never trusted. */
export async function importEvents(q: Queryable, events: NormalizedEvent[]): Promise<{ fetched: number; upserted: number }> {
  let upserted = 0;
  for (const raw of events) {
    const clean = cleanEvent(raw);
    if (clean && (await upsertEvent(q, clean))) upserted += 1;
  }
  return { fetched: events.length, upserted };
}

/** Runs every configured provider once, recording the result. A failing provider never breaks the others or the page. */
export async function syncEvents(db: Database, providers: EventProvider[] = PROVIDERS): Promise<number> {
  const cities = await db.asService((q) => q.query<{ slug: string; name: string; state: string | null }>(`select slug, name, state from public.event_cities where active order by position`));
  let total = 0;
  for (const p of providers) {
    if (!p.configured()) continue;
    const run = await db.asService((q) => q.one<{ id: string }>(`insert into public.event_sync_runs (provider) values ($1) returning id`, [p.name]));
    try {
      const events = await Promise.race([p.fetchEvents(cities), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("The provider took too long to answer.")), 20_000))]);
      const result = await db.asService((q) => importEvents(q, events));
      total += result.upserted;
      await db.asService((q) => q.query(`update public.event_sync_runs set finished_at = now(), ok = true, fetched = $2, upserted = $3 where id = $1`, [run!.id, result.fetched, result.upserted]));
    } catch (error) {
      reportError(error, { area: "event-sync", provider: p.name });
      await db.asService((q) => q.query(`update public.event_sync_runs set finished_at = now(), ok = false, error = $2 where id = $1`, [run!.id, String((error as Error).message).slice(0, 300)]));
    }
  }
  return total;
}
