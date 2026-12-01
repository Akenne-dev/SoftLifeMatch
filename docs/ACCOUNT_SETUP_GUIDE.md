# Going live without a domain: step by step

Checked on 29 November 2026. Dashboard menus change, so trust the provider's own page if it differs.

**Everything here is free and needs no domain.** The app's code for these services has been tested with stand-ins on a developer computer, but **never against your real accounts**, so test each part after you set it up.

## Rules for keys

- A "key" is a password for a service. **Never** put one in a file that goes to GitHub, a screenshot or a chat. The repository is public.
- On Render, keys go in **Environment**. On your own computer they go in `.env.local`, which Git ignores.
- If a key leaks, delete it in that service's dashboard and make a new one.

## What you are setting up

| Step | Service | What it does | Without it |
|---|---|---|---|
| 1 | Neon | Saves accounts, matches and messages permanently | Everything is lost when the server restarts |
| 2 | Cloudinary | Saves photos permanently | Photos disappear when the server restarts |
| 3 | Google Cloud | "Continue with Google" | The button is hidden |
| 4 | Brevo | Confirmation and password-reset emails | No emails are sent |
| 5 | Render settings | Connects the app to the four services | |

Below, `https://softlifematch.onrender.com` is your site. If yours differs, use yours everywhere.

## 1. Neon: the database

1. Go to https://neon.com and sign up (GitHub or Google login is fine).
2. **Create project**. Name it `softlifematch`. Choose the region closest to your Render service (check the region on Render's service page), because that keeps the app fast.
3. Click **Connect** and copy the connection string. It starts with `postgresql://` and ends with something like `?sslmode=require`.
4. That is your `DATABASE_URL`. You don't need to create any tables: Render does that when it builds.

## 2. Cloudinary: photos

1. Sign up at https://cloudinary.com (free plan).
2. Open **Settings → API Keys** (the dashboard also shows it).
3. Copy the **API environment variable**. It looks like `cloudinary://123456:abcdef@your-cloud-name`. Reveal the secret first so the real value is copied.
4. That is your `CLOUDINARY_URL`. Paste only the part starting with `cloudinary://`.

## 3. Google: "Continue with Google"

1. Go to https://console.cloud.google.com, sign in, and create a project called `SoftLifeMatch`.
2. Open **Google Auth Platform** (search for it) and click **Get started**:
   - App name `SoftLifeMatch`, and your email as support email.
   - Audience: **External**.
   - Add your contact email, accept the policy, create.
3. **Audience → Publish app**. Without this, only email addresses you list as test users can sign in.
4. **Clients → Create client**:
   - Type: **Web application**.
   - **Authorised JavaScript origins:** `https://softlifematch.onrender.com`
   - **Authorised redirect URIs:** `https://softlifematch.onrender.com/api/auth/google/callback`
5. Copy the **Client ID** (`GOOGLE_CLIENT_ID`) and **Client secret** (`GOOGLE_CLIENT_SECRET`). Copy the secret straight away; Google may not show it again.

The app asks only for name and email, which Google does not need to review.

## 4. Brevo: email

1. Sign up at https://www.brevo.com (free: 300 emails a day).
2. Open **Senders** (under your account menu → *Senders, domains & dedicated IPs*) and add your own email address as a sender. Click the confirmation link Brevo sends you.
3. Open **SMTP & API → API keys** and create a key. That is `BREVO_API_KEY`.
4. **Important:** in **Security → Authorised IPs**, switch off the blocking of unknown IP addresses for API keys. Render's address changes, so Brevo would otherwise refuse the app.
5. `EMAIL_FROM` is `SoftLifeMatch <the address you verified>`.

**Expect spam folders.** Without your own domain, Brevo sends from its own address on your behalf, and some providers file that as spam. Tell testers to look there. "Continue with Google" avoids the problem completely, because Google has already confirmed the email.

## 5. Render: connect everything

Open your service on https://dashboard.render.com → **Environment**.

**Delete** `DEMO_MODE`, then add or change:

| Name | Value |
|---|---|
| `DATABASE_PROVIDER` | `postgres` |
| `DATABASE_URL` | from step 1 |
| `CLOUDINARY_URL` | from step 2 |
| `GOOGLE_CLIENT_ID` | from step 3 |
| `GOOGLE_CLIENT_SECRET` | from step 3 |
| `BREVO_API_KEY` | from step 4 |
| `EMAIL_FROM` | from step 4 |
| `APP_URL` | `https://softlifematch.onrender.com` |
| `ADMIN_EMAILS` | your email address (several: separate with commas) |
| `SESSION_SECRET` | keep the one you have (32+ random characters) |
| `NODE_VERSION` | `22` |

Build command `npm ci --include=dev && npm run build`, start command `npm start`, one instance.

Save, then **Manual Deploy → Deploy latest commit**. In the build log you should see `Applying migration …` and `Applied … migration(s)`.

## Your admin account

1. Open your site and sign up with the address in `ADMIN_EMAILS` (or use Continue with Google with it).
2. Confirm the email (Google does this automatically).
3. Sign in at `https://softlifematch.onrender.com/admin/login`.

## Test before your boss does

On two phones, or one phone and one computer:

1. Sign up with email; open the confirmation email (check spam).
2. Sign up a second account with Google.
3. Add a profile picture on each. Log in on the other device and check it is there.
4. Like each other and watch the match animation. Chat, and send a gift.
5. Post an activity and start a community; open them from the other account.
6. On Render, **Restart** the service and check that everything is still there.
7. As admin, open Reports, Users and Content.

The free Render server sleeps after a quiet spell, so the first visit can take about a minute. Open the site yourself shortly before a demonstration.

## Optional, later

- **Activity reminders.** Needed on a server that sleeps when idle. Add `CRON_SECRET` (a long random value) on Render, and at https://cron-job.org call `https://softlifematch.onrender.com/api/cron/activity-reminders` every 10 minutes with the header `Authorization: Bearer YOUR_CRON_SECRET`.
- **Safety check-in emails.** Add `CRON_SECRET` (a long random value) on Render, and at https://cron-job.org call `https://softlifematch.onrender.com/api/cron/safety-checkins` every 10 minutes with the header `Authorization: Bearer YOUR_CRON_SECRET`.
- **Cupid AI:** `OPENAI_API_KEY` (paid). Without it, Cupid shows labelled built-in suggestions.
- **SMS phone codes:** Termii (paid). The phone section stays hidden without it.
- **Payments:** Paystack. Premium plans are not finished in the app, and Paystack's eligibility rules for dating apps need confirming in writing first.
- **Before real members of the public:** have a lawyer review the legal pages, and decide who handles reports every day.
