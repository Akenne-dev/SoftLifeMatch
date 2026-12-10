# Environment and deployment

Settings are validated at start-up (`src/server/env.ts`). Copy `.env.example` to `.env.local`.

## Local and production

| | Local (default) | Production |
|---|---|---|
| `DATABASE_PROVIDER` | `pglite` | `postgres` (Neon or any PostgreSQL 15+) |
| Sign-in | email and password | email and password, plus Google |
| Photos | local folder | Cloudinary |
| `SESSION_SECRET` | development default | **required**, 32+ random characters |

The app never creates sample people. Both new databases start empty.

## Variables

| Variable | Needed for |
|---|---|
| `APP_URL` | Links in emails, share links, payment return URL |
| `DATABASE_PROVIDER`, `DATABASE_URL` | Database |
| `PGLITE_DATA_DIR`, `LOCAL_UPLOAD_DIR` | Local data folders |
| `AUTH_PROVIDER`, `SESSION_SECRET` | Sign-in; signed upload and media links |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Continue with Google |
| `ADMIN_EMAILS` | Accounts promoted to admin once their email is confirmed |
| `CLOUDINARY_URL` | Photo storage |
| `BREVO_API_KEY` | Email without a domain |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase |
| `STORAGE_PROVIDER`, `SUPABASE_STORAGE_BUCKET` | Media storage |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Cupid AI and AI moderation |
| `PAYSTACK_SECRET_KEY` | Payments |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email |
| `SMS_PROVIDER`, `TERMII_API_KEY`, `TERMII_SENDER_ID` | Phone verification |
| `SENTRY_DSN` | Error reporting |
| `POSTHOG_KEY`, `POSTHOG_HOST` | Reserved; no events are sent yet |
| `SERPAPI_API_KEY` | Real public events from Google Events and Eventbrite on the Activities page (free plan: 250 searches/month) |
| `TMDB_API_KEY` | Films now in Nigerian cinemas on the Activities "Cinema" tab (free key at themoviedb.org) |
| `EVENTS_SYNC_HOURS` | How often public events refresh (default 24) |
| `EVENTS_CITIES_PER_RUN` | Cities searched on Google Events per refresh (default 4; raise on a paid SerpApi plan) |
| `CRON_SECRET` | Activity reminder and safety check-in jobs |
| `GRAPHQL_MAX_DEPTH`, `GRAPHQL_MAX_COMPLEXITY`, `ALLOW_INTROSPECTION` | API limits |

`SESSION_SECRET` is needed even with Supabase Auth, because it signs upload and media links.

## Deploying

Follow [ACCOUNT_SETUP_GUIDE.md](ACCOUNT_SETUP_GUIDE.md). `npm run build` migrates the database named in `DATABASE_URL` (`scripts/db-prepare.ts`), then `npm start` serves the app. Run one instance until the items in "Scaling limits" (ARCHITECTURE.md) are addressed. For safety check-ins, schedule `GET /api/cron/safety-checkins` every 10 minutes with `Authorization: Bearer $CRON_SECRET`.
