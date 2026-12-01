# Architecture

One Next.js application (no microservices): UI, GraphQL API and server logic in one deployable unit.

```
Browser (React, urql)
   │  POST /api/graphql  ·  subscriptions over Server-Sent Events
   ▼
GraphQL Yoga ── security rules (depth, cost, aliases, rate limits)
   │  context: viewer from a verified session, DataLoaders
   ▼
Resolvers (validate, authorise) ──► domain rules (pure TypeScript)
   │                              └► services (email, SMS, storage, AI, payments)
   ▼
PostgreSQL  asUser(): role "authenticated" + RLS   ·   asService(): privileged
```

## Folders

| Path | Contents |
|---|---|
| `src/app` | Pages. `(marketing)`, `(auth)`, `onboarding`, `app`, `admin`, `api` |
| `src/components` | `ui` (design system), `marketing`, `app`, `admin` |
| `src/graphql` | Client: documents, generated types, urql setup |
| `src/server/graphql` | Schema modules, resolvers, loaders, context, security |
| `src/server/domain` | Business rules with no database or network code |
| `src/server/services` | Integrations and shared server logic |
| `src/server/db` | Drivers, access modes, migration runner |
| `src/lib` | Code shared by browser and server (validation, constants) |
| `supabase/migrations` | SQL schema, functions, security policies, reference data |

## API policy

All application data goes through GraphQL. Five plain HTTP routes exist where HTTP is required:

| Route | Why | Protection |
|---|---|---|
| `PUT /api/uploads` | Raw file bytes (local storage only) | 10-minute signed token; type, size and file-signature checks |
| `GET /api/media/*` | `<img>` and `<audio>` need URLs | Short-lived signed token issued only after an access check |
| `POST /api/webhooks/paystack` | Called by Paystack | HMAC-SHA512 signature; idempotent |
| `GET /api/auth/callback` | Supabase email links | One-time code exchange |
| `GET /api/cron/activity-reminders` | Scheduler | `CRON_SECRET` bearer token |
| `GET /api/cron/safety-checkins` | Scheduler | `CRON_SECRET` bearer token |

## Security layers

1. **Proxy** (`src/proxy.ts`) redirects signed-out visitors. Convenience only.
2. **Resolvers** derive identity from the session, never from client input, and check permissions.
3. **Database**: Row Level Security on every table, plus column-level grants (verification badges, coordinates, compliment senders).
4. **Functions** (`record_like`, `send_gift`, …) take the caller from `auth.uid()` and run in one transaction with row locks.

`asService()` bypasses RLS. Every use must follow an explicit permission check in the same code path. Review new uses carefully.

GraphQL protection: depth 12, estimated cost 5000, 30 aliases, introspection off in production, JSON-only POSTs with CORS disabled, masked internal errors, per-IP and per-action rate limits. Subscriptions check membership on subscribe and re-read each event through RLS.

## Data access rules

- A database transaction cannot be nested. Call DataLoaders **outside** `asUser`/`asService` blocks.
- `ON CONFLICT DO UPDATE` needs `UPDATE` privilege and a policy.
- `INSERT … RETURNING` is checked against the `SELECT` policy, so owner rows must match directly.

## Decisions

| Decision | Reason | Trade-off |
|---|---|---|
| GraphQL Yoga, SDL-first | Runs in a route handler, built-in SSE subscriptions | — |
| urql | Small, fully typed with codegen | Simpler document cache than Apollo |
| PGlite for local work and tests | Real PostgreSQL with RLS, zero setup | Single connection; not for production |
| SQL migrations, no ORM | RLS and transactional functions are first-class | Row types are maintained by hand |
| Local auth fallback | App works without Supabase | Use Supabase Auth in production |
| Sentry and Resend over HTTP | Fewer dependencies | No Sentry stack traces or tracing |
| CSS scroll reveals | Content visible without JavaScript | No effect in browsers without scroll timelines |

## Scaling limits (read before running more than one instance)

- **Realtime** pub/sub is in memory. Use a Redis event target or Supabase Realtime.
- **Rate limits** are in memory. Move to Redis or Upstash.
- Rate limits trust `X-Forwarded-For`, so deploy behind a proxy that **overwrites** that header.
- **Serverless** hosts limit connection time, which affects subscriptions, and need a connection pooler for PostgreSQL.
- Some resolvers run one query per item (conversation titles, chat members, public facts for chemistry). Batch them before large traffic.
- Discovery ranks up to 250 recently active candidates in application code. Move pre-filtering by distance into SQL (PostGIS) as the user base grows.

## Not yet in place

Content-Security-Policy header, database connection TLS defaults (set it in `DATABASE_URL`), and a CI pipeline.
