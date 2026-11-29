# SoftLifeMatch

**Meet people. Catch vibes. Find your person.**
A web app for friendship, activity partners, casual dating, slow dating and serious relationships. Adults 18+ only. Starting in Nigeria.

## Run it (no accounts or keys needed)

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The first request creates an empty database on your computer (a real PostgreSQL running inside Node), so give it a few seconds. Sign up to create accounts. To make yourself an admin locally, run `npm run admin:grant -- you@example.com ADMIN` while the server is stopped.

## Built with

| Part | Technology |
|---|---|
| Frontend | React 19 with Next.js 16 (App Router), TypeScript, Tailwind CSS 4, urql, Motion |
| Backend | The same Next.js server, with a GraphQL API (GraphQL Yoga) on Node.js; live updates over Server-Sent Events |
| Database | PostgreSQL with Row Level Security (Neon or any host in production, PGlite locally) |
| Sign-in | Email and password (scrypt hashes, signed cookies) and Google OAuth |
| Photos | Cloudinary |
| Email | Brevo or Resend |
| Hosting | Render |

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
| `npm run db:reset` | Erase the local database (stop the server first) |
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

Follow [docs/ACCOUNT_SETUP_GUIDE.md](docs/ACCOUNT_SETUP_GUIDE.md) to connect the services. Before opening it to the public, read [docs/COMPLIANCE.md](docs/COMPLIANCE.md), have the legal drafts reviewed and decide who handles reports.
