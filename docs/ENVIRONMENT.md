# Environment and deployment

Settings are validated at start-up (`src/server/env.ts`). Copy `.env.example` to `.env.local`.

## Modes

| | Local demo (default) | Production |
|---|---|---|
| `DATABASE_PROVIDER` | `pglite` | `supabase` |
| Auth | local | Supabase Auth |
| Storage | local folder | Supabase Storage |
| `DEMO_MODE` | on | **off** |
| `SESSION_SECRET` | development default | **required**, 32+ random characters |

Demo mode lets anyone sign in as a demo admin. In production it stays off unless you set `DEMO_MODE=true`. Never do that with real data.

## Variables

| Variable | Needed for |
|---|---|
| `APP_URL` | Links in emails, share links, payment return URL |
| `DATABASE_PROVIDER`, `DATABASE_URL` | Database |
| `PGLITE_DATA_DIR`, `LOCAL_UPLOAD_DIR` | Local data folders |
| `AUTH_PROVIDER`, `SESSION_SECRET` | Sign-in; signed upload and media links |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase |
| `STORAGE_PROVIDER`, `SUPABASE_STORAGE_BUCKET` | Media storage |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Cupid AI and AI moderation |
| `PAYSTACK_SECRET_KEY` | Payments |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email |
| `SMS_PROVIDER`, `TERMII_API_KEY`, `TERMII_SENDER_ID` | Phone verification |
| `SENTRY_DSN` | Error reporting |
| `POSTHOG_KEY`, `POSTHOG_HOST` | Reserved; no events are sent yet |
| `CRON_SECRET` | Safety check-in job |
| `GRAPHQL_MAX_DEPTH`, `GRAPHQL_MAX_COMPLEXITY`, `ALLOW_INTROSPECTION` | API limits |

`SESSION_SECRET` is needed even with Supabase Auth, because it signs upload and media links.

## Deploying (outline, not yet performed)

For a step-by-step version with every account and key, see [ACCOUNT_SETUP_GUIDE.md](ACCOUNT_SETUP_GUIDE.md).

1. Create a Supabase project and a **private** storage bucket named `media`.
2. Apply the migrations: `supabase db push`, or `DATABASE_PROVIDER=supabase DATABASE_URL=… npm run db:migrate`. The local auth shim is skipped for Supabase. **Do not run the demo seed.**
3. In Supabase Auth, require email confirmation and add `APP_URL/api/auth/callback` to the redirect URLs.
4. Set the variables above on your host. `npm run build`, then `npm start`.
5. Register your own account, then `npm run admin:grant -- you@example.com ADMIN` with the same database variables.
6. Schedule `GET /api/cron/safety-checkins` every 10 minutes with `Authorization: Bearer $CRON_SECRET`.
7. Schedule `select public.purge_deleted_accounts();` daily (pg_cron).
8. Run one app instance until the items in "Scaling limits" (ARCHITECTURE.md) are addressed.
