# SoftLifeMatch

**Meet people. Catch vibes. Find your person.**
A web app for friendship, activity partners, casual dating, slow dating and serious relationships. Adults 18+ only. Starting in Nigeria.

## Run it (no accounts or keys needed)

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The first request creates and fills a local demo database (a real PostgreSQL running inside Node), so give it a few seconds.

### Demo logins

On the login page, use the demo buttons, or sign in with password `softlife-demo-2026`:

| Account | Email | What you can see |
|---|---|---|
| Member (Tolu) | `demo@softlifematch.example` | Matches, messages, activities, gifts and more |
| Moderator | `moderator@softlifematch.example` | `/admin`: reports, verifications, users |
| Admin | `admin@softlifematch.example` | Everything above plus bans, roles, audit log, finances |

All demo people are fictional and labelled "Demo persona". Some reply automatically (liking back, playing Chemistry) so you can try features alone.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run verify` | Codegen, type check, lint, tests and build |
| `npm test` | Unit and integration tests |
| `npm run test:e2e` | Browser tests (run `npm run build` first; once: `npx playwright install chromium`) |
| `npm run codegen` | Regenerate GraphQL types after changing the schema or a query |
| `npm run db:migrate` | Apply SQL migrations |
| `npm run db:reset` | Wipe and re-seed the local demo database (stop the server first) |
| `npm run admin:grant -- you@example.com ADMIN` | Give an account a staff role |

## Documentation

| File | Contents |
|---|---|
| [docs/BUILD_LOG.md](docs/BUILD_LOG.md) | Step-by-step record of how it was built, and why |
| [docs/IMPLEMENTATION_REPORT.md](docs/IMPLEMENTATION_REPORT.md) | What works, what's partial, what's missing |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Structure, GraphQL, database, security, scaling |
| [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) | Every setting, and how to deploy |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) | Supabase, Paystack, OpenAI, email, SMS, monitoring |
| [docs/COMPLIANCE.md](docs/COMPLIANCE.md) | Legal, privacy, safety and retention items to resolve before launch |

## Before a public launch

This is not yet ready for real users. Read [docs/IMPLEMENTATION_REPORT.md](docs/IMPLEMENTATION_REPORT.md) and [docs/COMPLIANCE.md](docs/COMPLIANCE.md) first. In short: connect real services, set `DEMO_MODE=false`, have the legal drafts reviewed, and staff the moderation queue.
