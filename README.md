<div align="center">

<img src="public/brand/app-icon-1024.png" alt="" width="96" />

# SoftLifeMatch

### Meet people. Catch vibes. Find your person.

A web app for **friendship, activity partners, casual dating, slow dating and serious relationships**.
For adults (18+), everywhere.

**[Open the live app →](https://softlifematch.onrender.com)**

<img src="docs/images/hero.webp" alt="SoftLifeMatch on a computer and on phones" width="100%" />

</div>

---

## Why it's different

Most apps show you a list of faces. SoftLifeMatch helps you meet people **safely, on your own terms, and gives you something to do together**.

| | Feature | What happens |
|---|---|---|
| 🧪 | **Chemistry Mode** | A blind introduction. Answer questions together first; photos and names appear only if you **both** agree. |
| 🧬 | **Love DNA** | A short quiz becomes a card about how you love, which you can share or compare with a connection. |
| 🌅 | **Golden Hour** | Every day from 7pm, one handpicked person is revealed until midnight. |
| 🎉 | **Owambe Hour** | A Saturday-night party where everyone claims bonus SoftCash. |
| 💵 | **SoftCash** | Play money to dash, spray and shower on people. It is not real money. |
| 🫶 | **Double Dates** | Team up with a friend and meet another pair. |
| 🤝 | **Go Together** | Pick a real event and find people to go with. |
| 💘 | **Cupid AI** | Bio ideas, conversation starters and date ideas. It never sends anything for you. |
| 🛟 | **Safety check-ins** | Set a check-in for a date. If you don't confirm you're safe, your trusted contact is emailed. |

## The home page

<img src="docs/images/landing.webp" alt="The SoftLifeMatch home page on a computer and a phone" width="100%" />

## On the web

<img src="docs/images/web.webp" alt="Home, Discover, Activities and Matches on a computer" width="100%" />

## On your phone

<img src="docs/images/phones.webp" alt="Home, Discover, chat and Love DNA on a phone" width="100%" />

## Light or dark

<img src="docs/images/dark.webp" alt="The dark theme on a computer and a phone" width="100%" />

<sub>Screens show made-up sample accounts, not real members.</sub>

---

## Everything inside

**Getting started**
Sign up with email or Google · 4-step onboarding · "Show people close to me" (approximate location, off until you allow it) · two-factor sign-in with an authenticator app

**Finding people**
Dating, Friends or Both · Discover cards that explain why you might click · search by name · likes with a note · matches and a six-stage Connection Journey

**Talking**
Text, photos, voice notes, gifts, replies, edit and delete · typing indicator · optional read receipts · photos that clear up as you chat (Slow Reveal)

**Things to do**
Community plans with group chats · real public events and concerts · cinema listings · communities · Double Dates · Vibe Check and Weekly Wrapped

**Staying safe**
Block and report everywhere · human moderation · photo verification · safety check-ins · detailed privacy settings · download or delete your data

The full list, with how each part works, is in **[docs/FEATURES.md](docs/FEATURES.md)**.

---

## Built with

| Part | Technology |
|---|---|
| Frontend | React 19, Next.js 16 (App Router), TypeScript, Tailwind CSS 4, urql, Motion |
| Backend | GraphQL API (GraphQL Yoga) on Node.js, with live updates over Server-Sent Events |
| Database | PostgreSQL with Row Level Security (Neon in production, PGlite locally) |
| Sign-in | Email and password (scrypt hashes, signed cookies), Google, TOTP two-factor |
| Services | Cloudinary (photos), Brevo (email), Web Push, Paystack, TMDB, SerpApi |
| Tests | Vitest (unit and integration) and Playwright (browser, desktop and phone) |
| Hosting | Render |

## Run it on your computer

No accounts or keys needed. Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The first request creates a local database, so give it a few seconds. To make yourself an admin, stop the server and run `npm run admin:grant -- you@example.com ADMIN`.

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run verify` | Codegen, type check, lint, tests and build |
| `npm test` | Unit and integration tests |
| `npm run test:e2e` | Browser tests (build first; once: `npx playwright install chromium`) |
| `npm run codegen` | Regenerate GraphQL types |
| `npm run db:migrate` / `npm run db:reset` | Apply migrations / erase the local database |

## Documentation

| File | Contents |
|---|---|
| [docs/FEATURES.md](docs/FEATURES.md) | Every feature and how it works |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Structure, GraphQL, database, security, scaling |
| [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) | Every setting, and how to deploy |
| [docs/ACCOUNT_SETUP_GUIDE.md](docs/ACCOUNT_SETUP_GUIDE.md) | Connecting the outside services |
| [docs/BUILD_LOG.md](docs/BUILD_LOG.md) | Step-by-step record of how it was built |
| [docs/IMPLEMENTATION_REPORT.md](docs/IMPLEMENTATION_REPORT.md) | What works, what's partial, what's missing |
| [docs/COMPLIANCE.md](docs/COMPLIANCE.md) | Legal, privacy and safety items to resolve before a public launch |

The app is in beta. Identity and liveness checks by a verification provider are not yet built.
