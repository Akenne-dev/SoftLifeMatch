# SoftLifeMatch — Build Log

A step-by-step record of how SoftLifeMatch is being built: **what** was done at each step, **why** it was done that way, and **how to check it**. New entries are added at the bottom as the build progresses.

> Started: 23 November 2026

---

## Step 1 — Inspect the working folder

**What I did**
- Listed the contents of the project folder.
- Checked the tools installed on the machine: Node.js `v22.18.0`, npm `10.9.3`, Git `2.51`, Docker `29.5`.

**What I found**
- The folder was completely empty: no existing code to preserve and no `package.json`.
- No Supabase project credentials, OpenAI key, Paystack keys, Resend key, PostHog key or Sentry DSN were available.

**Why it matters**
- An empty folder means the project can be set up cleanly from scratch.
- Missing credentials means every external service needs two paths: the **real integration** (switched on by adding keys to `.env.local`) and a clearly labelled **demo mode**, so the app still runs end to end on a laptop. Demo mode never pretends that an external service has connected.

---

## Step 2 — Check the latest library versions

**What I did**
Asked the npm registry for the current version of every major library the brief requires:

| Library | Version | Role |
|---|---|---|
| Next.js | 16.4.6 | Web framework (App Router) |
| React | 19.3 | UI library |
| Tailwind CSS | 4.3 | Styling |
| GraphQL Yoga | 6.1 | GraphQL server |
| graphql (reference implementation) | 16.x (pinned) | GraphQL engine |
| urql | 5.0 | Typed GraphQL client for React |
| GraphQL Code Generator | 8.0 | Generates TypeScript types from the schema |
| PGlite | 0.5 | Real PostgreSQL compiled to WebAssembly (demo database) |
| pg | 8.23 | PostgreSQL driver (Supabase / production database) |
| Supabase JS | 2.119 | Supabase Auth, Storage, Realtime |
| Zod | 4.6 | Input validation |
| Motion | 14 | Animations |
| Vitest | 5.1 | Unit and integration tests |
| Playwright | 1.65 | End-to-end browser tests |

**Why**
- Using current versions avoids starting the project already out of date.
- `graphql` is pinned to v16 on purpose: every GraphQL tool used here supports it, and it is the most widely used and stable release line. This lowers the risk of compatibility problems.
- **urql** was chosen over Apollo Client. The brief allows "Apollo Client or another properly typed GraphQL client". urql is smaller, fully typed with Code Generator's `TypedDocumentNode`, and connects easily to the Server-Sent Events transport used for realtime subscriptions.

---

## Step 3 — Create the Next.js project skeleton

**What I did**
- Ran `create-next-app` with TypeScript, Tailwind CSS, ESLint, the App Router, a `src/` folder and the `@/*` import alias.
- Generated it in a temporary folder and copied it into the project.

**Why it was generated elsewhere first**
npm package names cannot contain capital letters, and the project folder is called `SoftLifeMatch`. Generating the skeleton in a lower-case folder (`softlifematch`) and copying it in avoids that error without renaming your folder.

**Important finding**
The generated `AGENTS.md` warns that Next.js 16.4 has breaking changes compared with older versions (for example, `cacheComponents` is switched on and `middleware` has become `proxy`). The documentation bundled in `node_modules/next/dist/docs/` is therefore treated as the source of truth, rather than assumptions about older Next.js versions.

**TypeScript strict mode** is on (`"strict": true` in `tsconfig.json`), as the brief requires.

---

## Step 4 — Install dependencies

**What I did**
Installed runtime and development dependencies in two batches with npm.

**Problem hit and fix**
- The first development install failed. Vitest 5 needs `@types/node` version 20.19 or 22.12 and above, but the skeleton pinned `@types/node@^20`.
- **Fix:** upgraded to `@types/node@^22`, which matches the installed Node.js 22 runtime. This was not forced with `--force` or `--legacy-peer-deps`, so the dependency tree stays consistent.

**Deliberate omissions**
- **Sentry SDK**: `@sentry/nextjs` 11 declares unusual peer dependencies (`@sentry/bun`, `@sentry/deno`). Instead, a small server-side error reporter sends events to Sentry over its HTTP API when `SENTRY_DSN` is set, and stays off otherwise. Documented in `docs/ARCHITECTURE.md`.
- **Resend SDK**: email is sent with a direct, typed `fetch` to Resend's HTTP API, which avoids an extra dependency.

---

## Step 5 — Read the Next.js 16.4 documentation bundled with the project

**What I did**
Read the bundled guides for authentication with Cache Components, Proxy (the replacement for Middleware), Route Handlers and the version 16 upgrade notes.

**Key rules taken from the docs and applied in this project**
1. `cacheComponents: true` and `partialPrefetching: true` stay switched on (the framework's recommended model). Consequence: any server component that reads cookies or headers must sit inside a `<Suspense>` boundary, otherwise the build fails.
2. `middleware.ts` is now `proxy.ts`, and it runs on the Node.js runtime. SoftLifeMatch uses `src/proxy.ts` to keep signed-out visitors out of `/app/*` and `/admin/*`.
3. The marketing pages (landing page, legal pages) don't read cookies, so they are prerendered as fast static HTML.
4. App pages load their data from GraphQL in the browser, with skeleton loading states. **Real security is enforced in the GraphQL resolvers and the database (RLS), never only by hiding things in the UI.**

---

## Step 6 — Prove the demo database supports real security (PGlite test)

**What I did**
Wrote a throwaway script that started PGlite (real PostgreSQL 17 compiled to WebAssembly, running inside Node.js) and tested:
- creating the Supabase-style roles (`authenticated`),
- an `auth.uid()` function that reads the logged-in user from a per-transaction setting, exactly how Supabase does it,
- Row Level Security policies,
- `SET LOCAL ROLE authenticated` inside a transaction.

**Result**

```
User 1 query result: [{"body":"a"}]  ← sees only their own row, not user 2's
Insert as user 2:    "new row violates row-level security policy"  ← blocked
```

**Problems found and fixed**
- `pgcrypto` isn't available in PGlite. Not needed: `gen_random_uuid()` is built into PostgreSQL 13 and later, so the migrations use no extensions at all.
- A failed statement aborts a PostgreSQL transaction. That is correct behaviour, so the data layer uses savepoints where a statement is allowed to fail.

**Why this matters**
The **same SQL migrations and the same RLS policies** run in three places:
1. **Demo mode** (PGlite, zero setup: just run `npm run dev`).
2. **Automated tests** (an in-memory PGlite per test file, so RLS really is tested).
3. **Production** (Supabase PostgreSQL via `DATABASE_URL`).

There is no fake in-memory database, and security is not skipped in development.

---

## Step 7 — Architecture decisions (summary)

| Decision | Choice | Reason |
|---|---|---|
| Primary API | GraphQL Yoga at `/api/graphql` | The brief requires GraphQL-first; Yoga runs natively in a Next.js Route Handler |
| Schema style | SDL-first, one folder per domain (`src/server/graphql/modules/*`) | Readable schema; Code Generator produces typed resolvers |
| Client | urql + generated `TypedDocumentNode`s | Fully typed queries and mutations, small bundle |
| Realtime | GraphQL subscriptions over Server-Sent Events (SSE) | Works through a normal HTTP route with no extra server; Yoga supports it out of the box |
| Database access | Every query runs either **as the user** (`SET LOCAL ROLE authenticated` + JWT claims, so RLS applies) or **as the service** (bypasses RLS, used only in server code after an explicit permission check) | RLS is a second security boundary behind the resolver checks |
| Money-like operations | PostgreSQL functions with row locks (`SELECT … FOR UPDATE`) and idempotency keys | Two simultaneous gift sends can never spend the same gift twice |
| Badges and verification | Column-level `GRANT`s: users cannot update `is_photo_verified` even on their own row | Verification badges cannot be forged, even with direct database access |
| Auth | `AuthProvider` interface: **Supabase Auth** when keys exist, a **local provider** (scrypt password hashing + signed httpOnly JWT cookie) in demo mode | The app works now; switching to Supabase means adding keys, not rewriting code |
| External services | OpenAI, Paystack, Resend, PostHog, Sentry each sit behind a small adapter that reports "not configured" honestly | Never pretend a service connected |

---

## Step 8 — Design and write the database (SQL migrations)

**Files**
| File | Purpose |
|---|---|
| `supabase/local/00000000000000_local_auth_shim.sql` | **Demo/test only.** Recreates the small part of Supabase the app relies on: the `auth` schema, `auth.users`, the `anon`/`authenticated`/`service_role` roles and `auth.uid()`. It is never applied to a real Supabase project. |
| `supabase/migrations/20261123090000_core_schema.sql` | All tables, constraints, indexes and `updated_at` triggers (64 tables) |
| `supabase/migrations/20261123090100_functions.sql` | Security helper functions plus transaction-safe business functions |
| `supabase/migrations/20261123090200_rls_policies.sql` | Privileges and Row Level Security (101 policies) |
| `supabase/migrations/20261123090300_reference_data.sql` | Catalogues: interests, activity categories, 24 gifts, Love DNA questions, 36 Vibe Check questions, 8 challenges, plans, communities |

**Key design choices (and why)**
1. **Enumerations are `text` + `CHECK`**, and their values equal the GraphQL enum names (e.g. `'DATING'`). No translation layer is needed between the database and the API.
2. **Adults only, enforced in the database**: a trigger rejects any date of birth under 18, even if the form were bypassed.
3. **Duplicate matches are impossible**: `matches` stores each pair in canonical order (`user_a < user_b`) with `UNIQUE (user_a, user_b, mode)`. Likes are `UNIQUE (from_user, to_user, mode)`.
4. **Separate dating and friendship preferences**: `user_preferences` has one row per user **per mode**.
5. **Money is stored as integer kobo**, never floats. Gift inventory has `CHECK (quantity >= 0)`, so it can never go negative.
6. **`record_like()`** creates the like and, if the other person already liked back, creates the match, conversation, journey and notifications in **one transaction**. It also handles two people liking each other at the same moment.
7. **`send_gift()`** locks the sender's inventory row (`FOR UPDATE`), checks blocks, privacy, relationship type and daily limits, and uses an **idempotency key**. A double-click or network retry returns the original gift instead of spending twice.
8. **Exact location is never exposed**: coordinates are rounded to about 1 km and have no `SELECT` grant for users at all.
9. **Anonymous compliments stay anonymous**: the sender column isn't granted to users, but moderators (service role) can see it for abuse handling.

**Bugs I caught during review, before running anything**
- A policy on `chemistry_answers` queried its own table. PostgreSQL would reject that with "infinite recursion detected in policy".
- The double-date group and member policies referenced each other, which also recurses.
- **Privacy leak:** the Love DNA / Vibe Check visibility check read the owner's `privacy_settings` row *under the viewer's RLS*. The viewer can't see that row, so the lookup returned nothing and silently defaulted to "EVERYONE".
- **Fix for all three:** small `SECURITY DEFINER` helper functions (`has_answered_chemistry`, `is_double_date_member`, and a `can_view_section` that reads the setting itself).

**Verification**
All 5 migrations were applied to a fresh PGlite database in about 0.7 seconds with no errors (64 tables, 101 policies).

---

## Step 9 — Business rules as pure, testable TypeScript (`src/server/domain/`)

These modules contain no database or network code, so they can be unit tested directly.

| Module | What it decides |
|---|---|
| `intentions.ts` | Whether two people's relationship intentions are compatible. In dating mode, "casual" and "serious" are **never** matched just to boost engagement; a large connection-energy gap also blocks matching. |
| `compatibility.ts` | A weighted score from 7 named factors, plus **plain-language reasons** ("You both love hiking"). Dating weights favour intentions, values and lifestyle; friendship weights favour interests and activities. |
| `ranking.ts` | Orders eligible candidates and **dampens repetition and over-exposure** so the same few profiles don't dominate everyone's feed. Picks a stable "Daily Connection" per day. |
| `loveDna.ts` | Turns answers into 7 dimensions and a playful archetype ("The Soft Romantic"…). Compares two people's results without claiming scientific validity. |
| `streaks.ts` | Optional streaks. A missed day is a "fresh start", never a penalty, and streaks never affect matches. |
| `journey.ts` | Connection Journey stages. Progress comes only from objective events or **both people confirming**. Relationship labels need mutual agreement. |
| `gifts.ts` | Gift rules mirrored from the database, so the UI can explain why a gift can't be sent. |
| `chemistry.ts` | Chemistry Mode stages. Nothing advances, reveals or connects without **both** people's consent. |
| `moderation.ts` | First-line spam and scam screening (money requests, crypto, link floods). |
| `achievements.ts` | Cosmetic achievements and a transparent profile-completion checklist. |

`src/lib/validation.ts` holds the **Zod schemas shared by the forms and the server**, so the browser and the API apply the same rules. The server always re-validates.

---

## Step 10 — Demonstration data (`src/server/db/seed.ts`)

**What gets created** (demo mode only, automatically on first start)
- 24 fictional personas across Lagos, Abuja, Port Harcourt, Ibadan and Enugu, with varied genders, intentions and modes, plus one deliberately spammy fictional account so the moderation queue has real work to show.
- A member account to sign in with, plus admin and moderator accounts. Logins are listed in `README.md`.
- Matches, conversations, 11 upcoming activities, 13 moments with reactions, comments and poll votes, reports, a pending photo verification, chemistry queue entries and double-date groups.

**Honesty rules followed**
- Every seeded account has `is_demo = true`, and the UI labels them "Demo persona".
- **No persona is marked as verified.** A badge appears only after a moderator approves a verification in the admin console.
- Photos are generated artwork, not pictures of real people.
- Likes and matches are created through the real `record_like()` function, and the seeded gift through the real `send_gift()` function, so the demo exercises production code paths.

**Verification (as the demo member, through RLS)**
```
visible messages: 12   (only her own conversations, out of 21 in the database)
visible user rows: 1   (only her own private account row)
attempt to set her own verified badge → "permission denied for table profiles"
```

---

## Step 11 — The GraphQL API (server)

**Structure** (`src/server/graphql/`)
| Piece | File(s) | Role |
|---|---|---|
| Schema (SDL) | `modules/*.graphql.ts` | 18 domain modules: account, profile, Love DNA, Vibe Check, discovery/matching, messaging, activities, chemistry, gifts, journey/challenges/streaks, moments, AI, notifications, safety, payments, double dates, admin |
| Resolvers | `modules/*.resolvers.ts` | Thin resolvers that validate input, check permissions and call the database or a service |
| Typed resolvers | `generated/resolvers-types.ts` | Produced by GraphQL Code Generator; parent, argument, context and return types are all checked by TypeScript |
| Context | `context.ts` | Builds the viewer **from a verified session cookie**, never from client input. Suspended or banned accounts are blocked by `requireViewer()`. |
| DataLoaders | `loaders.ts` | Batch lookups so a list of 20 profiles costs 1 query per field, not 20 (no N+1). Profile loaders run as the viewer, so RLS decides visibility. |
| Security | `security.ts`, `rateLimit.ts`, `server.ts` | Query depth limit, cost (complexity) limit, alias limit, introspection off in production, per-IP and per-action rate limits, CSRF protection (JSON-only POSTs, CORS off), safe error masking |
| Realtime | `pubsub.ts` | Subscriptions over Server-Sent Events. Each event is **re-read through RLS** before delivery, so subscriptions follow the same rules as queries. |

**HTTP exceptions** (where plain HTTP is technically required, all documented in code)
1. `PUT /api/uploads`: signed direct file uploads (local storage only)
2. `GET /api/media/...`: signed media downloads
3. `POST /api/webhooks/paystack`: payment provider webhook, signature verified
4. `GET /api/auth/callback`: Supabase email-link callback
5. `GET /api/cron/safety-checkins`: scheduled job, protected by `CRON_SECRET`

**External services** (`src/server/services/`): email (Resend), SMS (Termii), storage (local or Supabase), AI (OpenAI), payments (Paystack), observability (Sentry, PostHog). Each one returns an honest "not configured" result when its keys are missing.

**Problems found and fixed**
- 90 TypeScript errors on the first strict check. Almost all came from one generic constraint (`T extends Row`) that interfaces can't satisfy. I loosened the query generics, which brought it down to 2 errors, then fixed those (a love-DNA string array typed too narrowly, and a Yoga generic).
- A Chemistry helper used the global database instead of the request's. That would have broken test isolation, so it now uses the request context.
- Activity join requests could notify the host twice. The handler now returns early if a request is already pending.

**Verification**
`tests/integration/smoke.test.ts` runs the real server against a fresh in-memory PostgreSQL. Both flows passed on the first run:
- register → onboard → discover profiles with explanations
- demo login → matches with journeys → conversations → messages

---

## Step 12 — Design system and component library

**Files**: `src/app/globals.css`, `src/components/ui/*`

- **Colour tokens** follow the brief exactly: cream `#FAF6F0`, plum `#2D142C`, coral `#FF6B5B`, lavender `#C8B6FF`, plus blush, mint, muted lavender and charcoal, and semantic colours for success, warning, danger, verified and unread.
- **Mode theming**: setting `data-mode="DATING" | "FRIENDSHIP" | "COMBINED"` on the page swaps the accent palette (coral/rose for dating, lavender/mint for friendship) with a smooth transition. The mode switcher only changes this one attribute.
- **Accessibility**: white text sits only on darker accent shades (`--accent-strong`), never on light coral, to keep readable contrast. Focus rings are visible, forms use proper labels with `aria-describedby` for errors, dialogs come from Radix (keyboard and screen-reader support built in), and all animation turns off for people who prefer reduced motion.
- **Components**: buttons, cards, badges, inputs, a `Field` wrapper, chips, switches, tabs, dialogs, confirm dialogs, skeletons, empty states, error notices, progress bars, an icon registry and generated profile artwork.
- **No stock photos of real people.** Demo personas and members without photos get abstract generated artwork. Only real uploaded photos are shown as photos.

---

## Step 13 — The long-form landing page (19 sections)

**Files**: `src/app/(marketing)/page.tsx`, `src/components/marketing/*`

All 19 sections from the brief are present: announcement bar, sticky navigation, hero, social proof, intentions, Dating vs Friendship (interactive), how it works, an 8-feature showcase, activity discovery, connection journey (interactive), virtual gifting (interactive), fun meets intentional, safety and trust, privacy promise, user stories, pricing, FAQ, final CTA and footer.

**Honesty rules applied**
- **No invented numbers, testimonials, ratings or press.** The social-proof section shows clearly labelled beta information instead.
- The user-stories section uses **illustrative scenarios with fictional people**, labelled as such.
- Every product mockup carries a "Product preview · sample data" label.
- No fake "Download on the App Store" buttons. It's a web app, and the CTAs go to real signup.
- Pricing is shown transparently, but paid plans say "Coming soon" because payments aren't live.

**Performance**: the page is prerendered as static HTML. Only the animated parts (hero mockup, mode demo, journey, gifts, scroll reveals) are client-side "islands".

**Legal and support pages**: `/about`, `/contact`, `/help`, `/community-guidelines`, `/privacy`, `/terms`, `/safety`, `/cookies`, `/careers`, `/press`. Legal documents carry a visible **"Draft, pending legal review"** banner.

---

## Step 14 — The GraphQL client and the app screens

- **Client**: urql with GraphQL Code Generator's typed documents. All operations live in `src/graphql/documents/*`, with no raw query strings in components. Subscriptions run over Server-Sent Events.
- **Screens built**: signup, login (with one-click demo accounts in demo mode), forgot/reset password, email verification, a 7-step onboarding (including "What's Your Connection Energy?"), home, discover, profile view, own-profile editor (signed photo uploads), matches and likes, match detail with Connection Journey and challenges, messages with realtime delivery, typing indicator and read receipts, activities (browse, host, detail, approvals), Chemistry Mode, Moments, gifts, Love DNA quiz and shareable card, Vibe Check, Cupid AI, double dates, notifications, settings and safety, plans, a public Love DNA card page, and the **admin console** (dashboard, reports queue, photo verifications, users, audit log).
- The admin signups chart follows the dataviz skill: a single validated colour (the validator passed every check), hover and focus tooltips, and a table view.

**Problems found and fixed during verification**
| Problem | Fix |
|---|---|
| Lint flagged 8 places calling `setState` inside effects (causes extra re-renders) | Rewrote each properly: derived state during render, state initialised from props in a keyed child component, or updates in event handlers. **No lint rule was disabled.** |
| Build: a route handler was prerendered at build time and hit the "SESSION_SECRET required in production" guard | Request-time route handlers now call `await connection()` (the documented Next 16 API) |
| Build: `new Date()` in the footer during prerender | The year is now produced by a `"use cache"` component cached for a day |
| Build: the app shell reads the URL, which is request-time data | Wrapped the app shell, admin shell and public card in `<Suspense>` |
| Build: signup computed a date during render | Removed (the 18+ rule is enforced by validation and by the database) |
| Emoji were used as reaction icons, which the brief forbids | Replaced with Lucide icons |
| Discovery showed people you're already matched with in the other mode | Eligibility now excludes anyone you have an active connection with in any mode |

---

## Step 15 — Proof it runs (not just compiles)

**Production build**: `next build` succeeds: 56 routes, with the landing and legal pages prerendered as static HTML.

**Live checks against the running dev server** (real HTTP requests):
```
GET  /                                    → 200
POST /api/graphql { health appConfig }    → demoMode: true, aiConfigured: false, paymentsConfigured: false
POST demoLogin                            → signed in as demo@softlifematch.example
POST discoverProfiles                     → recommendations with plain-language reasons
POST (form-encoded)                       → 415 rejected (CSRF protection)
SSE  subscription messageReceived         → received the message the instant it was sent
SSE  subscription without a session       → UNAUTHENTICATED
```
The embedded database migrated and seeded itself automatically on the first request.

---

## Step 16 — Automated tests

**Why:** pages that render are not proof that features work.

| Layer | Where | What it proves |
|---|---|---|
| Unit | `tests/unit` | Matching, intentions, ranking, gifts, streaks, journey, Chemistry consent, Love DNA, validation, query limits |
| Integration | `tests/integration` | The real GraphQL server on a real database: sign-in, permissions, privacy attacks, gifts, payments, activities, admin |
| End to end | `tests/e2e` | A real browser using the production build |

The first integration runs found that activities and posts could not be created: the security rule for reading a new row couldn't see the row being inserted. Fixed in a new migration. They also showed demo automation could act for the demo member; only fictional accounts without passwords are automated now.

---

## Step 17 — Testing everything that had never run

**What I did:** wrote a test that runs every query used by every screen, then covered the remaining actions.

**Found and fixed**
- Vibe Check, "pass" and poll voting: "permission denied" (updating on conflict needs update permission).
- The database driver ignored its date settings, which broke profile pages and would have broken streaks.
- The admin gift summary crashed (a database transaction inside another).
- Chemistry partners received no live notification.

---

## Step 18 — Browser testing

**Found and fixed**
- The sign-up form could not register anyone (empty referral code rejected).
- Entering a referral code crashed registration.
- Background page loading caused a "404" error right after sign-in.
- Editing an activity crashed (database type error).
- A new-activity form kept the previous activity's details.

**How to repeat:** `npm run build`, then `npm run test:e2e`.

---

## Step 19 — Looking at the screens

I captured screenshots of the landing page, app and admin console on desktop and phone sizes.
- The landing page was mostly blank for visitors who turn motion off. Scroll effects are now pure CSS, so content is always there.
- The selected "Both" mode label was invisible on desktop.

---

## Step 20 — Closing gaps

Added screens for editing an activity, uploading a voice introduction, undoing a like, deleting your own comment and setting an anniversary. Added the install manifest, app icons, error and "not found" pages, `robots.txt` and the sitemap.

Security: demo mode can no longer switch itself on in production. Supabase email confirmation now marks the account as verified.

---

## Step 21 — Real PostgreSQL and simultaneous actions

**Why:** the embedded database handles one request at a time, so it can't reveal two people acting at once.

**What I did:** ran the whole suite on a temporary PostgreSQL server (your project was not changed to need it), then added race tests.

**Found and fixed**
- Two likes at the same instant created no match.
- A challenge finished by both at once never completed.
- Simultaneous Chemistry actions overwrote each other.

**How to repeat:** point `TEST_DATABASE_URL` at a disposable PostgreSQL server and run `npm test`.

---

## Step 22 — Final verification and documents

`npm run verify` passes: code generation, type check, lint, **167 tests** and production build. **21 browser tests** pass.

Documents written: `README.md`, `.env.example`, `ARCHITECTURE.md`, `ENVIRONMENT.md`, `INTEGRATIONS.md`, `COMPLIANCE.md` and `IMPLEMENTATION_REPORT.md`, which lists everything partial, missing or unverified.

## Step 23 — Changes after your first review (29 November 2026)

| You asked for | What changed |
|---|---|
| A landing page about half as long | Desktop went from 17,385px to about 7,600px; phone from 27,878px to about 12,200px. Removed the beta strip, activity gallery, journey and gift demos, "fun meets intentional", and the sample stories. The privacy promise merged into Safety, eight full-width feature rows became one grid, the FAQ went from 11 questions to 5, and cards sit two across on phones |
| A darker, attractive background instead of cream | Dusty mauve (#E7DBE6) with soft off-white cards. Muted text and accent colours were darkened to stay readable |
| Don't limit the app to Lagos and Abuja | Wording now says it's made for Nigeria and open to adults everywhere. Sign-up asks for a country. "Same country only" is now off unless a person switches it on |
| Show/hide password, and confirm password | Eye button on sign-up, log-in and reset. Sign-up now asks for the password twice |
| Fix the "Blocking Route" / Date.now() error | The data library was running requests during server rendering and reading the clock. Requests now run only in the browser (src/graphql/client.ts). Reproduced the exact error with the fix removed, and confirmed it's gone with the fix in |
| Remove the "N" logo | Switched off in next.config.ts. A second development badge ("1 Insight") appeared in the same corner on signed-in pages, so that page-by-page check is now off too. Real errors still show |
| All Nigerian states | All 36 states plus Abuja (FCT) in sign-up, profile, filters and activities. Outside Nigeria it becomes a free-text city box. A migration moves old city values (e.g. Ibadan) to their state (Oyo) |
| Unlimited interests | The 15 limit is gone (at least 3 are still required to finish sign-up) |
| Answer all prompts | The limit of 3 is gone; all 7 can be answered (at least 1 required) |

Also fixed while checking: dropdown menus had no background colour of their own.

Tests added for the new behaviour. Results: type check, lint and build pass; 171 unit and integration tests pass; 23 browser tests pass.

## Step 24 — Oxblood theme, setup guide and GitHub (29 November 2026)

- The mauve background still looked too bright, so the whole app moved to a **deep, glossy oxblood** theme: layered light on the background, a soft sheen and highlight on cards, warm off-white text, coral and lavender accents. Colour roles are now named in `src/app/globals.css` (canvas, surface, panel, ink).
- Checked text contrast on the main screens in a real browser and fixed the weak spots (unread badges, footer text, one teal label).
- Wrote [ACCOUNT_SETUP_GUIDE.md](ACCOUNT_SETUP_GUIDE.md): how to get each account and key, with provider details checked online. Notable: Paystack eligibility for a dating app needs confirming in writing.
- Published the code to the public GitHub repository.

## Step 25 — Photo section, names, log out and card colours (29 November 2026)

| Asked for | What changed |
|---|---|
| A large photo of a smiling man and woman after the first section | Added, then made smaller on request. Free stock photo by Eric Froehling (Unsplash licence), labelled as not showing members |
| Headline on two lines | "Real smiles." and "Real spark." each stay on one line (checked from 360px to 1366px wide) |
| Rename Tobi to Chidera and Ngozi to Aisha | Changed on the landing page and in the demo data. An existing demo database keeps old names until `npm run db:reset` |
| A log out button | In the sidebar, the top bar on phones, settings and the sign-up steps |
| Coral (#FF7566) on cards, footer, phone frame and navigation bars | Applied through one `.theme-coral` style in `src/app/globals.css`. You then said you weren't happy with the look |
| Oxblood stays; suggest a better partner colour | Previewed champagne ivory with gold (recommended), blush pink with rose gold, and warm peach. **Waiting for your choice**; the code still shows coral |

Results: type check, lint and build pass; 171 unit and integration tests pass; 23 browser tests passed (before a last comment-only change); log out checked on desktop and phone widths.

## Step 26 — Champagne ivory and gold, and a fix for the live demo (29 November 2026)

- You chose champagne ivory and gold beside the permanent oxblood. The card style is now `.theme-ivory`; app icons were redrawn.
- The photo section is now a compact banner (400px tall on desktop) with the photo filling one side.
- Your Render site loaded pages but its data address returned error 502. Measured locally, creating the demo database on the first visit peaks near 670 MB, above the free server's 512 MB. A demo build now creates it during the build (`postbuild`), which brings the peak to about 340 MB.

## Step 27 — Real accounts and member content (29 November 2026)

| Asked for | What changed |
|---|---|
| Sign in with Google | `/api/auth/google` (OAuth with PKCE, checked ID token). New Google users give their date of birth before the account exists |
| Verify email | A bar on every screen until confirmed, with "Send the link again". Brevo added so no domain is needed |
| Permanent data on every device | `DATABASE_PROVIDER=postgres` for a hosted database, migrated during the build. Photos go to Cloudinary |
| Remove anything demo | Demo sign-in, sample people, automatic replies and labels removed. Sample accounts now exist only inside the tests |
| Activities posted by members | "Post an activity"; your state is listed first |
| Real communities | Members create them; each has a group chat |
| Match animation | The two pictures slide together, merge into one circle and the names join. The other person sees it live |
| Remove Moments and voice introductions | Screens and API removed (old tables are left unused) |
| Gifts as emoji | Catalogue, picker, history and chat |
| Love DNA too long | Ten questions |
| Profile picture and preview | A clear "Upload profile picture" button, also in sign-up. Large phone photos are resized before upload |
| Delete account | Settings → Delete account removes everything immediately |
| Admin | Added content moderation (activities, communities, photos), announcements, account deletion, and `ADMIN_EMAILS` |
| Intentions section on the landing page | An endless ticker that keeps moving on hover, and stays still for reduced motion |

Bugs found by testing and fixed: a chat screen could request "mark as read" in an endless loop; the phone top bar was 22px too wide; database setup failed when its roles already existed; a hosted database closing an idle connection would have stopped the server.

Verified with stand-ins, not real accounts: Google, Cloudinary, Brevo and Neon have not been connected.

## Step 28 - Sign-up, discovery and fixes (30 November 2026)

- Sign-up steps: ivory fields and log out button, gold progress bar and Continue button. The age range box is gone.
- One intention per person. Friendship is open for everyone (a migration switches it on for existing members).
- Discover shows everyone: preferences and intentions now order people instead of hiding them. Added Search (name and place) and swiping. Swiping over a photo was fixed after a browser test caught it.
- Removed two money-safety lines (activity tips and the chat header).
- Clearer server warnings for a mistyped Google client ID or a Cloudinary address with hidden characters.
- Wine colour previews were made; the colour has not been changed.

Results: type check and lint pass; 194 code tests and 26 browser tests pass.

## Step 29 - Connections, gifts, editing and phone layout (30 November 2026)

- A mistyped photo setting now only turns uploads off (pushed separately).
- Sign-up: up to 2 connection energies and 3 to 10 interests (recommended, replacing the earlier unlimited choice).
- Two people hold one connection only: dating or friends. Existing doubles keep the one used most recently.
- Profile likes, and totals of likes and gifts received on every profile (gift names are no longer shown).
- Gifts show how many are left; used-up gifts stay visible but can't be chosen.
- A gift pops up for two seconds in the chat, and can be sent from the chat.
- Messages can be edited and are marked "edited"; moderators can still see the first wording.
- Fixed unreadable "Be friends" and "Stage" text on ivory cards.
- Shorter bottom bar and one-line email notice on phones; the chat fits the screen.

## Step 30 - Quiz, topics, capitals, gifts and links (30 November 2026)

- Match page shows both pictures. Challenge cards in chat open the challenge.
- Gift pop-up lasts four seconds. Received gifts are collected on the Gifts page; they cannot be sent on.
- Ten interest topics, up to two from each (the earlier total of ten is gone).
- Love DNA: six questions, all answered.
- Typed text and saved names, bios and messages start with a capital.
- Unfinished profile steps are links; the progress card disappears at 100%.
- Anonymous compliments carry a tag.
- The staff-only page says which account is signed in.

Results: type check and lint pass; 201 code tests and 32 browser tests pass.

## Step 31 - Refined colour system (1 December 2026)

- Colours are defined once in `src/app/globals.css`: brand palette, then light and wine themes, then mode accents, then the names components use.
- Pages are now warm cream with off-white cards. Deep burgundy is kept for the announcement bar, opening section, safety section, closing card, footer and sign-in panel. This replaces the darker `#2B050C` look.
- Champagne gold marks the main call to action and highlights. Muted sage marks friendship, activities and communities.
- Dating mode uses wine and blush; Friendship & Activities uses sage and cream. The Activities pages always use the friendship accent.
- Buttons, fields, dropdowns, notices, charts, browser theme colour, install manifest, generated profile art and email templates use the same palette.
- The logo drawing is unchanged.

Results: type check, lint and build pass; 201 code tests and 32 browser tests pass. Screens checked in Chromium at 390px and 1366px wide.

## Step 32 - Photos, saving, Vibe Check and profile details (1 December 2026)

- Several photos can be chosen at once (six at most, extras are skipped with a notice). Profiles now show all six; before, only four appeared.
- Each profile section shows "Saved" until something changes, then a "not saved" bar with the save button. Closing or reloading the tab with unsaved changes asks first.
- An answered Vibe Check question folds into one line, with a Change button.
- Location, gender, pronouns and work each have an icon on profiles.

Results: type check, lint and build pass; code tests and 35 browser tests pass. The six-photo display fix came after that run and was checked by type check and lint.

## Step 33 - Staff sign-in page (1 December 2026)

- New page at `/admin/login`, with email and password or Continue with Google. It returns to the dashboard.
- Signed-out visitors to admin screens are sent there.
- A signed-in account without admin access sees which email it is and why it was refused, with a log out button.
- Who counts as an admin is unchanged: a confirmed email listed in `ADMIN_EMAILS`, or a role already granted.

## Step 34 - One connection, shown clearly (1 December 2026)

- Connected people see "Dating" or "Friends" with its icon, and an "Undate" or "Unfriend" button, on profiles and the match page.
- Fixed: requests made before the one-connection rule could still appear and could not be accepted. A migration removes them and the likes list skips connected people.

## Step 35 - Phone notifications (1 December 2026)

- Web Push: messages, matches, likes, gifts and updates appear as device notifications with the system sound, including when the site is closed.
- Turned on per device in Settings or from the home screen prompt. iPhones and iPads need the site added to the home screen first.
- Message text is not included. Logging out removes the device. No new keys to configure: they are derived from SESSION_SECRET.
- New dependency: web-push.

## Step 36 - Intention on profiles (1 December 2026)

- Profiles read "Intention:" with the choice, above "Connection energy:", each with an icon.

## Step 37 - New landing page (1 December 2026)

- The top of the landing page follows two supplied designs, one for wide screens and one for phones, built in HTML and CSS. The earlier sections remain below.
- Navigation: Home, Features, Community, Safety and About. The beta bar shows on wide screens only, as in the designs.
- Photographs are free Unsplash photos (see `public/images/landing/CREDITS.txt`), marked as not members.
- The design's member quotes were not used, as no member has given them; that row gives reasons to join in the same layout.

## Step 38 - One landing page for phone and desktop (1 December 2026)

- Phones now show the same sections as wide screens below the opening picture, with the wording shared in `landing-content.ts`. "More than just dating" and its group photo were replaced by them.
- Removed the sample-profiles note and the "Real smiles. Real spark." section. Its photo is now only a browser-test file.

## Step 39 - Phone hero carousel (1 December 2026)

- Four slides: dating, friendship, activities, and chemistry. Swipe, tap a dot or use the arrow keys; the headline and buttons stay still.
- The active dot becomes a gold bar that fills while playing; the slide changes when it finishes (5.5 seconds). It pauses on touch, mouse hover, keyboard focus and a hidden page, stops once you choose a slide, and does not play with reduced motion. A pause/play button is provided.
- Removed the "Product preview · sample data" label.
- No new libraries.

## Step 40 - Sharper landing photos (1 December 2026)

- Stock photos were downloaded again at higher resolution with the same framing; many had been smaller than the space they filled.
- Landing photos are now served at quality 90, and the carousel's small cards ask for a large enough version.
- The owner's new photos (couple, women meeting, headphones) and card names are included. The two smallest were enlarged and sharpened; full-size originals would be sharper still.

## Step 41 - Discover and profile fixes (1 December 2026)

- Discover cards offer "Be friends" and "Interested" in every tab when both people are open to each. A request of either kind removes the person from suggestions.
- Wide screens show a plain card with previous and next arrows; swiping and its hint remain on narrow screens.
- Corrected the Discover description: the person you ask does see your request.
- Own profile no longer says "same as you". On wide screens the profile is two independent columns; an empty "How they connect" box is hidden.
- Phone carousel: the heart no longer covers the verified tick.

## Step 42 - Notifications, join requests and long messages (1 December 2026)

- A red count on Activities (side menu and phone bar) and a label on the host's own cards show who is waiting to join; it clears when each request is answered.
- Notifications is in the side menu and in the phone's bottom bar ("Alerts").
- Long messages no longer stretch phone screens: one-column grids declare their column, and long words wrap.
- Removed the "no honest app can promise zero bad actors" sentences, "Never send money..." from the safety tips and pages, and "arrange your own transport". The in-chat warning on suspected money requests remains.

## Step 43 - Activity reminders (1 December 2026)

- The host and approved guests get a notification (in Alerts, and on their phone if allowed) about a day before an activity and again about two hours before. Each is sent once; moving the start time earns new ones; cancelled activities send none. Someone who joined or posted after a reminder's moment is not sent it.
- The server checks every 5 minutes while awake; `GET /api/cron/activity-reminders` (with `CRON_SECRET`) lets an outside timer wake a sleeping server. See ACCOUNT_SETUP_GUIDE.md.
- Removed "Illustrations are generated art, not real people" from the sign-in pages.
