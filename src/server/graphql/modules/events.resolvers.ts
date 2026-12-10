import { randomUUID } from "node:crypto";
import { audit } from "@/server/services/activityLog";
import { cleanEvent } from "@/server/services/events/sanitize";
import { env } from "@/server/env";
import { nextCities, PROVIDERS, syncEvents, upsertEvent } from "@/server/services/events/sync";
import { requireRole, requireViewer } from "../context";
import { badInput, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import { nowShowing } from "@/server/services/cinema";
import type { ActivityModel, ExternalEventModel } from "../models";
import { ACTIVITY_COLUMNS, EVENT_COLUMNS } from "../models";
import { enforce } from "../rateLimit";
import { assertUuid, clampFirst, decodeCursor, encodeCursor } from "../util";

const SELECT_EVENT = `select ${EVENT_COLUMNS} from public.external_events e`;
/** An event still counts as upcoming until it has finished (or three hours after it began, if no end is known). */
const UPCOMING = `coalesce(e.ends_at, e.starts_at + interval '3 hours') > now() and e.status = 'SCHEDULED'`;

/** Upcoming, visible events listed in a city (used beside each city's name). */
const CITY_COUNT = `(select count(*) from public.external_events e where lower(e.city) = lower(c.name) and not e.hidden and ${UPCOMING})::int`;

function priceLabel(e: ExternalEventModel): string | null {
  if (e.is_free) return "Free entry";
  if (e.price_kobo === null || e.price_kobo === undefined) return null;
  const amount = Number(e.price_kobo) / 100;
  if (!amount) return "Free entry";
  return `From ${new Intl.NumberFormat("en-NG", { style: "currency", currency: e.currency, maximumFractionDigits: 0 }).format(amount)}`;
}

function sourceLabel(provider: string): string {
  if (provider === "MANUAL") return "Added by SoftLifeMatch";
  if (provider === "GOOGLE_EVENTS") return "Listed on Google Events";
  if (provider === "EVENTBRITE") return "Listed on Eventbrite";
  return provider.charAt(0) + provider.slice(1).toLowerCase();
}

export const eventsResolvers: Resolvers = {
  PublicEvent: {
    category: (e, _a, ctx) => (e.category_id ? ctx.loaders.activityCategory.load(e.category_id) : null),
    imageUrl: (e) => e.image_url,
    startsAt: (e) => e.starts_at,
    endsAt: (e) => e.ends_at,
    venueName: (e) => e.venue_name,
    areaLabel: (e) => e.area_label,
    isFree: (e) => e.is_free,
    priceLabel: (e) => priceLabel(e),
    eventUrl: (e) => e.event_url,
    ticketUrl: (e) => e.ticket_url,
    organiserName: (e) => e.organiser_name,
    sourceLabel: (e) => sourceLabel(e.provider),
    plans: async (e, _a, ctx) => {
      const viewer = ctx.viewer;
      if (!viewer) return [];
      return ctx.db.asUser(viewer.id, (q) =>
        q.query<ActivityModel>(
          `select ${ACTIVITY_COLUMNS} from public.activities a
           where a.external_event_id = $1 and a.status in ('OPEN', 'FULL') and a.starts_at > now() order by a.starts_at limit 20`,
          [e.id],
        ),
      );
    },
    planCount: async (e, _a, ctx) => {
      const viewer = ctx.viewer;
      if (!viewer) return 0;
      const row = await ctx.db.asUser(viewer.id, (q) =>
        q.one<{ n: number }>(`select count(*)::int as n from public.activities a where a.external_event_id = $1 and a.status in ('OPEN', 'FULL') and a.starts_at > now()`, [e.id]),
      );
      return row?.n ?? 0;
    },
  },

  Query: {
    nowShowing: (_p, _a, ctx) =>
      guard(async () => {
        requireViewer(ctx);
        return nowShowing();
      }),

    publicEvents: (_p, { filter, first, after }, ctx) =>
      guard(async () => {
        requireViewer(ctx);
        const n = clampFirst(first, 12, 40);
        const cursor = decodeCursor(after);
        const search = filter?.search?.trim().slice(0, 60) || null;
        const rows = await ctx.db.asService((q) =>
          q.query<ExternalEventModel>(
            `${SELECT_EVENT}
             where not e.hidden and ${UPCOMING}
               and e.starts_at >= coalesce($1::timestamptz, e.starts_at)
               and ($2::timestamptz is null or e.starts_at <= $2::timestamptz)
               and ($3::uuid is null or e.category_id = $3::uuid)
               and ($4::text is null or lower(e.city) = lower($4))
               and ($5::text is null or lower(e.state) = lower($5))
               and ($6::text is null or e.title ilike '%' || $6 || '%' or e.venue_name ilike '%' || $6 || '%' or e.organiser_name ilike '%' || $6 || '%')
               and (not coalesce($7::boolean, false) or e.is_free)
               and ($8::timestamptz is null or (e.starts_at, e.id) > ($8::timestamptz, $9::uuid))
             order by e.starts_at, e.id limit $10`,
            [
              filter?.from ?? null,
              filter?.to ?? null,
              filter?.categoryId ? assertUuid(filter.categoryId, "category id") : null,
              filter?.city ?? null,
              filter?.state ?? null,
              search ? search.replace(/[%_\\]/g, "") : null,
              filter?.freeOnly ?? false,
              cursor?.createdAt ?? null,
              cursor?.id ?? null,
              n + 1,
            ],
          ),
        );
        const hasNextPage = rows.length > n;
        const nodes = hasNextPage ? rows.slice(0, n) : rows;
        const last = nodes[nodes.length - 1];
        return { nodes, pageInfo: { hasNextPage, endCursor: last ? encodeCursor(last.starts_at, last.id) : null } };
      }),

    publicEvent: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const staff = viewer.role !== "USER";
        return ctx.db.asService((q) => q.one<ExternalEventModel>(`${SELECT_EVENT} where e.id = $1 and ($2::boolean or not e.hidden)`, [assertUuid(id, "event id"), staff]));
      }),

    eventCities: (_p, _a, ctx) =>
      guard(async () => {
        requireViewer(ctx);
        return ctx.db.asService((q) =>
          q.query<{ slug: string; name: string; state: string | null; active: boolean; upcomingCount: number }>(
            `select c.slug, c.name, c.state, c.active, ${CITY_COUNT} as "upcomingCount"
               from public.event_cities c where c.active order by c.position, c.name`,
          ),
        );
      }),

    adminExternalEvents: (_p, { first, after }, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        const n = clampFirst(first, 30, 100);
        const cursor = decodeCursor(after);
        const rows = await ctx.db.asService((q) =>
          q.query<ExternalEventModel>(
            `${SELECT_EVENT} where ($1::timestamptz is null or (e.created_at, e.id) < ($1::timestamptz, $2::uuid)) order by e.created_at desc, e.id desc limit $3`,
            [cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        const hasNextPage = rows.length > n;
        const nodes = hasNextPage ? rows.slice(0, n) : rows;
        const last = nodes[nodes.length - 1];
        return { nodes, pageInfo: { hasNextPage, endCursor: last ? encodeCursor(last.created_at, last.id) : null } };
      }),

    adminEventSyncStatus: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        return ctx.db.asService(async (q) => {
          const counts = await q.one<{ total: number; hidden: number; manual: number }>(
            `select count(*)::int as total, count(*) filter (where hidden)::int as hidden, count(*) filter (where provider = 'MANUAL')::int as manual from public.external_events`,
          );
          const providers = [];
          for (const p of PROVIDERS) {
            const last = await q.one<{ finished_at: Date | null; ok: boolean | null; error: string | null; upserted: number }>(
              `select finished_at, ok, error, upserted from public.event_sync_runs where provider = $1 order by started_at desc limit 1`,
              [p.name],
            );
            providers.push({ name: p.name, label: p.label, configured: p.configured(), help: p.help, lastRunAt: last?.finished_at ?? null, lastOk: last?.ok ?? null, lastError: last?.error ?? null, lastUpserted: last?.upserted ?? null });
          }
          return { providers, total: counts?.total ?? 0, hidden: counts?.hidden ?? 0, addedByStaff: counts?.manual ?? 0 };
        });
      }),

    adminEventCities: (_p, _a, ctx) =>
      guard(async () => {
        requireRole(ctx, "MODERATOR");
        return ctx.db.asService((q) =>
          q.query<{ slug: string; name: string; state: string | null; active: boolean; upcomingCount: number }>(`select c.slug, c.name, c.state, c.active, ${CITY_COUNT} as "upcomingCount" from public.event_cities c order by c.position, c.name`),
        );
      }),
  },

  Mutation: {
    adminCreateExternalEvent: (_p, { input }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "MODERATOR");
        enforce("activity", actor.id);
        const price = input.priceNaira === null || input.priceNaira === undefined ? null : input.priceNaira * 100;
        if (price !== null && (price < 0 || !Number.isFinite(price))) throw badInput("The price must be zero or more.");
        const clean = cleanEvent({
          provider: "MANUAL",
          providerEventId: `manual_${randomUUID()}`,
          title: input.title,
          description: input.description,
          imageUrl: input.imageUrl,
          startsAt: new Date(input.startsAt),
          endsAt: input.endsAt ? new Date(input.endsAt) : null,
          city: input.city,
          state: input.state,
          venueName: input.venueName,
          areaLabel: input.areaLabel,
          isFree: input.isFree ?? null,
          priceKobo: price,
          eventUrl: input.eventUrl,
          ticketUrl: input.ticketUrl,
          organiserName: input.organiserName,
        });
        if (!clean) throw badInput("Add a title, a city and a valid start time.");
        if (input.eventUrl && !clean.eventUrl) throw badInput("The event link must be a web address starting with https://.");
        if (input.ticketUrl && !clean.ticketUrl) throw badInput("The ticket link must be a web address starting with https://.");
        if (input.imageUrl && !clean.imageUrl) throw badInput("The image link must be a web address starting with https://.");
        const category = input.categoryId ? assertUuid(input.categoryId, "category id") : null;
        return ctx.db.asService(async (q) => {
          await upsertEvent(q, clean, { createdBy: actor.id });
          const row = await q.one<ExternalEventModel>(`${SELECT_EVENT} where e.provider = 'MANUAL' and e.provider_event_id = $1`, [clean.providerEventId]);
          if (!row) throw badInput("That event already exists.");
          if (category) await q.query(`update public.external_events set category_id = $2 where id = $1`, [row.id, category]);
          await audit(q, { actorId: actor.id, action: "events.created", targetType: "external_event", targetId: row.id, metadata: { title: clean.title, city: clean.city }, ip: ctx.ip });
          return (await q.one<ExternalEventModel>(`${SELECT_EVENT} where e.id = $1`, [row.id]))!;
        });
      }),

    adminSetEventHidden: (_p, { id, hidden, reason }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "MODERATOR");
        const eventId = assertUuid(id, "event id");
        const why = reason?.trim().slice(0, 200) || null;
        return ctx.db.asService(async (q) => {
          const done = await q.one(`update public.external_events set hidden = $2, hidden_reason = $3 where id = $1 returning id`, [eventId, hidden, hidden ? why : null]);
          if (!done) throw notFound("Event");
          await audit(q, { actorId: actor.id, action: hidden ? "events.hidden" : "events.unhidden", targetType: "external_event", targetId: eventId, metadata: { reason: why }, ip: ctx.ip });
          return (await q.one<ExternalEventModel>(`${SELECT_EVENT} where e.id = $1`, [eventId]))!;
        });
      }),

    adminRunEventSync: (_p, { everyState }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "ADMIN");
        enforce("checkout", actor.id);
        const cities = everyState ? await nextCities(ctx.db, 200) : await nextCities(ctx.db, env().EVENTS_CITIES_PER_RUN);
        const n = await syncEvents(ctx.db, PROVIDERS, cities, { sweep: Boolean(everyState) });
        await ctx.db.asService((q) => audit(q, { actorId: actor.id, action: "events.sync_run", metadata: { upserted: n, everyState: Boolean(everyState), cities: cities.length }, ip: ctx.ip }));
        return n;
      }),

    adminAddEventCity: (_p, { name, state }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "ADMIN");
        const clean = name.trim().replace(/\s+/g, " ");
        if (clean.length < 2 || clean.length > 60) throw badInput("Enter a city name.");
        const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        if (!slug) throw badInput("Enter a city name.");
        return ctx.db.asService(async (q) => {
          const row = await q.one<{ slug: string; name: string; state: string | null; active: boolean; upcomingCount: number }>(
            `insert into public.event_cities (slug, name, state, position) values ($1, $2, $3, (select coalesce(max(position), 0) + 1 from public.event_cities))
             on conflict (slug) do update set active = true returning slug, name, state, active, 0 as "upcomingCount"`,
            [slug, clean, state?.trim().slice(0, 60) || null],
          );
          await audit(q, { actorId: actor.id, action: "events.city_added", metadata: { slug }, ip: ctx.ip });
          return row!;
        });
      }),

    adminSetEventCityActive: (_p, { slug, active }, ctx) =>
      guard(async () => {
        const actor = requireRole(ctx, "ADMIN");
        return ctx.db.asService(async (q) => {
          const row = await q.one<{ slug: string; name: string; state: string | null; active: boolean; upcomingCount: number }>(`update public.event_cities set active = $2 where slug = $1 returning slug, name, state, active, 0 as "upcomingCount"`, [slug, active]);
          if (!row) throw notFound("City");
          await audit(q, { actorId: actor.id, action: active ? "events.city_enabled" : "events.city_disabled", metadata: { slug }, ip: ctx.ip });
          return row;
        });
      }),
  },
};
