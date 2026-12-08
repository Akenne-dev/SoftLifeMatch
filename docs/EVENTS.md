# Public events and Go Together

Activities has two tabs: **Public events** (real events, listed by their organisers) and **Community plans**
(plans members post themselves). A **Go Together** plan is an ordinary community plan that is linked to a public
event, so it reuses everything plans already have: the host, join requests, approval, capacity, the group chat,
notifications and moderation.

## What is live today

* **Google Events (via SerpApi)** lists real public events in every state: the 36 state capitals, Abuja and a few
  big cities (`event_cities`). Set `SERPAPI_API_KEY` on Render (free account at https://serpapi.com: 250 searches a
  month). Each run makes one search per city ("Events in <city>, <state>, Nigeria") for `EVENTS_CITIES_PER_RUN` cities
  (6 by default): Lagos, Ibadan and Abuja every run, the rest in turn, so every state refreshes about once a week and a half.
  The scheduled job `/api/cron/activity-reminders` starts a run when the last is older than `EVENTS_SYNC_HOURS`
  (24 by default): about 180 searches a month.
* **Eventbrite (via SerpApi)** uses the same key: two searches a run, Lagos every day plus Abuja, Port Harcourt,
  Ibadan, Benin City or Enugu in turn (about 60 a month). Code: `src/server/services/events/eventbrite.ts`.
  Together the two stay at about 240 searches a month, inside the free plan. On a paid plan, raise `EVENTS_CITIES_PER_RUN` to refresh more often.
  Admins can press **Sync now**. Each card says "Listed on Google Events" and links to the organiser's or ticket page.
  Members see city chips with counts, and under "All of Nigeria" events are grouped by city.
  Code: `src/server/services/events/googleEvents.ts`.

* Staff add events by hand at **Admin → Public events** (organiser details only, linking to the organiser's own page).
* Hidden events disappear for members; hiding, adding and city changes are written to the audit log.
* Supported cities live in the `event_cities` table (Lagos, Ibadan and Abuja to start). Admins add more on that page.
* Members browse by city, category, date (today, weekend, next 30 days), free entry and search.
* Nothing is fabricated: with no events listed, members see an honest empty state and the Community plans tab opens first.

## About AllEvents

The brief asked for AllEvents as the first provider. I read what AllEvents publishes:

* `https://allevents.in/pages/events-api` describes an "Events API" but says access is by request ("Request Trial Access",
  "get in touch with us to know more about the pricing and API access"). No endpoints, authentication, parameters, response
  fields, quotas or prices are published.
* Their Terms of Use (`https://allevents.in/conditions`) forbid crawling or scraping, and grant no licence to store or
  republish listings. Commercial use needs a written agreement.
* Nothing published mentions Nigeria, Lagos, Ibadan or Abuja, so coverage can't be confirmed without an account.

So there is **no AllEvents adapter in the code**: it would mean guessing undocumented endpoints, which isn't safe and wouldn't be
authorised. Do not scrape their site.

### To connect AllEvents (or another provider)

1. Request access at https://allevents.in/pages/events-api. Ask for: the endpoint reference, authentication method,
   response schema, rate limits, and a **written licence to store, cache and display listings** in a commercial app,
   plus the attribution wording they require. Ask them to confirm Lagos, Ibadan and Abuja coverage with sample results.
2. Put the key in an environment variable on Render (for example `ALLEVENTS_API_KEY`). Never put it in the browser.
3. Add one file that implements `EventProvider` (see `src/server/services/events/types.ts`): `configured()` (true only when
   the key is set), `fetchEvents(cities)` (server-side, using the documented endpoint) returning `NormalizedEvent[]`,
   and `label` (the attribution text shown on each card). Register it in `PROVIDERS` in `src/server/services/events/sync.ts`.
4. Run **Sync now** in the admin screen, or call `syncEvents(db)` from the scheduled job. Each run is recorded in
   `event_sync_runs`, so Admin → Public events shows when it last ran and any error.

Everything downstream is already provider-independent: validation and text/link cleaning (`sanitize.ts`), duplicate
prevention (same provider id, or same title + day + city), expiry (events disappear after they end), and the pages.

Other options to evaluate if AllEvents can't serve Nigeria: a licensed local aggregator, direct partnerships with venues
and promoters (staff add their events by hand), or an organiser-submission form.

## Safety rules built in

* Provider text is stripped of markup; only plain http(s) links without credentials are kept.
* Event pages always say SoftLifeMatch doesn't organise the event or sell tickets; buttons open the organiser's own page.
* A Go Together plan shows a general area (existing rule), never makes someone's attendance public, and everyone joins by
  asking and being approved. One event can have many independent groups.
