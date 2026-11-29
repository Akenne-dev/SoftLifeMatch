# Going live: accounts and keys, step by step

Checked on 29 November 2026. Prices and dashboard menus change, so trust the provider's own page if it differs.

**This app has never been run against any of these services.** Expect to hit problems the first time. Start with a private test site, test each part, and only then invite people.

## Rules for keys

- A "key" is a password for a service. **Never** put one in a file that goes to GitHub, a screenshot or a chat. The repository is public.
- Keys go in your host's **Environment** settings (step 4). On your own computer they go in `.env.local`, which Git ignores.
- If a key leaks, delete it in that service's dashboard and make a new one.

## Order and rough cost

| Step | Service | Needed? | Starting cost |
|---|---|---|---|
| 1 | Domain name | Yes | A yearly fee, depends on the name |
| 2 | Supabase (database, sign-in, photos) | Yes | Free to test; Pro from $25 a month |
| 3 | Resend (email) | Yes | Free: 3,000 emails a month, 100 a day |
| 4 | Render (hosting) | Yes | Free to test (sleeps); about $7 a month to stay on |
| 5 | First admin and scheduled jobs | Yes | Free options exist |
| 6 | Paystack (payments) | Later | Fee per payment |
| 7 | Termii (SMS) | Later | Prepaid credit |
| 8 | OpenAI (Cupid AI) | Optional | Prepaid credit |
| 9 | Sentry (error alerts) | Optional | Free tier |
| 10 | Lawyer and moderators | Before real users | Varies |

---

## 1. Buy a domain

1. Pick a name, for example `softlifematch.com` or `softlifematch.com.ng`.
2. Buy it from a registrar. For `.com.ng`, use a registrar accredited by NiRA (Nigeria's registry). For `.com`, any well-known registrar works.
3. Turn on two-step sign-in for the registrar account.
4. Keep the **DNS settings** page handy. Steps 3 and 4 ask you to add records there.

Below, replace `yourdomain.com` with your domain.

## 2. Supabase: database, sign-in and photo storage

1. Sign up at https://supabase.com and click **New project**.
2. Name it `softlifematch-staging` (your test copy). Choose a region in Europe.
3. Set a long database password using **letters and numbers only** (symbols break the connection address). Save it in a password manager.
4. **Keys.** Open the project settings, then **API Keys**. Copy:

| In Supabase | Put it in |
|---|---|
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` |
| Publishable key (`sb_publishable_…`), or the older `anon` key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| Secret key (`sb_secret_…`), or the older `service_role` key | `SUPABASE_SERVICE_ROLE_KEY` |

   The secret key can read everything. Server settings only. Supabase is retiring the older keys, so prefer the new ones; if sign-in fails with them, tell your developer.

5. **Connection address.** Click **Connect** at the top and copy the **Session pooler** string (port 5432). Put your database password into it.
6. **Certificate.** In the database settings, find **SSL configuration** and download the certificate. Save it as `supabase-ca.crt` outside the project folder. Add this to the end of the connection string, using the file's real location:

   `?sslmode=verify-full&sslrootcert=C:/keys/supabase-ca.crt`

7. **Storage.** Open **Storage**, click **New bucket**, name it `media`, and leave **Public** switched **off**.
8. **Create the tables.** In PowerShell, inside the project folder:

   ```powershell
   $env:DATABASE_PROVIDER = "supabase"
   $env:DATABASE_URL = "paste the full connection string here"
   npm run db:migrate
   ```

   It should end with "Applied … migration(s)". **Never run `db:seed` or `db:reset` against this database.** Close the PowerShell window afterwards so the password isn't left in it.
9. **Sign-in settings.** Under **Authentication**:
   - Keep email confirmation **on**.
   - In **URL configuration**, set the Site URL to `https://yourdomain.com` and add the redirect URL `https://yourdomain.com/api/auth/callback**`.

Free projects pause after a week without activity. Move to Pro before real users arrive.

## 3. Resend: email

1. Sign up at https://resend.com.
2. **Domains → Add domain**. Enter `yourdomain.com`.
3. Resend shows several DNS records. Add each one at your registrar exactly as shown, then click **Verify**. This can take a few hours.
4. **API Keys → Create**, with "Sending access". Copy it into `RESEND_API_KEY`.
5. Set `EMAIL_FROM` to `SoftLifeMatch <hello@yourdomain.com>`.
6. **Connect Supabase to Resend**, so sign-up and password emails use your domain. In Supabase: **Authentication → SMTP settings**, enable custom SMTP:

| Field | Value |
|---|---|
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | your Resend API key |
| Sender | `hello@yourdomain.com` |

Then check **Authentication → Rate limits**: the starting email limit is low (about 30 an hour). Resend's free plan also stops at 100 a day.

## 4. Render: hosting

Render is suggested because this app needs **one server that stays running** (live chat and request limits are held in memory). Don't run several copies, and avoid "serverless" hosting for now.

1. Sign up at https://render.com with your GitHub account.
2. **New → Web Service**, and choose the `SoftLifeMatch` repository.
3. Settings:

| Setting | Value |
|---|---|
| Runtime | Node |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Instances | 1 |

   If the build runs out of memory on the free size, use a larger one.
4. Under **Environment → Secret Files**, add `supabase-ca.crt` and paste the certificate's contents. In `DATABASE_URL` on Render, the end becomes `sslrootcert=/etc/secrets/supabase-ca.crt`.
5. Make two long random secrets. Run this twice on your computer:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

6. Add these **Environment variables**:

| Name | Value |
|---|---|
| `NODE_VERSION` | `22` |
| `APP_URL` | `https://yourdomain.com` |
| `DATABASE_PROVIDER` | `supabase` |
| `DATABASE_URL` | the connection string |
| `AUTH_PROVIDER` | `supabase` |
| `STORAGE_PROVIDER` | `supabase` |
| `SUPABASE_STORAGE_BUCKET` | `media` |
| `NEXT_PUBLIC_SUPABASE_URL` | from step 2 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from step 2 |
| `SUPABASE_SERVICE_ROLE_KEY` | from step 2 |
| `RESEND_API_KEY` | from step 3 |
| `EMAIL_FROM` | from step 3 |
| `SESSION_SECRET` | first random secret |
| `CRON_SECRET` | second random secret |
| `DEMO_MODE` | `false` |

   **`DEMO_MODE` must be `false`.** Demo mode lets anyone sign in as an admin. Don't add `NODE_ENV`.
7. Click deploy. When it works on the `onrender.com` address, open **Settings → Custom Domains**, add your domain and create the DNS records Render shows. Sign-in links only work on the address in `APP_URL`.

While testing, you can use the `onrender.com` address as `APP_URL` and in Supabase's URL settings.

## 5. First admin and scheduled jobs

1. Register on your live site with your own email and confirm it.
2. On your computer:

   ```powershell
   $env:DATABASE_PROVIDER = "supabase"
   $env:DATABASE_URL = "paste the connection string"
   npm run admin:grant -- you@yourdomain.com ADMIN
   ```

3. **Safety check-ins** (important: this alerts people when someone doesn't confirm they're safe). At a scheduler such as https://cron-job.org, create a job:
   - Address: `https://yourdomain.com/api/cron/safety-checkins`
   - Every 10 minutes
   - Request header: `Authorization` with the value `Bearer YOUR_CRON_SECRET`
   - Turn on failure notifications, then run it once and check it reports `"ok": true`.
4. **Delete closed accounts daily.** In Supabase's **SQL editor**:

   ```sql
   create extension if not exists pg_cron;
   select cron.schedule('purge-deleted-accounts', '0 2 * * *', $$select public.purge_deleted_accounts();$$);
   ```

### Test before going further

- Register, confirm the email, log out, log in, reset the password.
- Upload a profile photo and see it from a second account.
- Match two accounts and chat both ways.
- Report and block someone, then act on the report as admin.
- Schedule a safety check-in, let it lapse, and confirm the email arrives.

## 6. Paystack: payments

**Check eligibility first.** Paystack's [ineligible businesses page](https://support.paystack.com/en/articles/2127042) lists "Dating and escort services" under Ghana card payments, and "certain sexually oriented materials or services" for everyone. Its Nigeria list does not name dating. Email Paystack support, describe the app honestly (friendship, activities and dating; no adult content) and get a written yes before relying on it. If they say no, ask another processor the same question.

Paid plans aren't finished in the app (no renewals, cancellations or refunds, and premium features aren't built), so you can launch free and do this later.

1. Sign up at https://paystack.com.
2. Activate the business. A **Starter** account needs your government ID, BVN and a personal bank account in the same name, and has a lifetime collection limit. A **Registered** account needs a CAC certificate, a director's BVN and a company bank account.
3. **Settings → API Keys & Webhooks**. Copy the **test** secret key (`sk_test_…`) into `PAYSTACK_SECRET_KEY`.
4. Set the webhook URL to `https://yourdomain.com/api/webhooks/paystack`.
5. Test payments in test mode. Switch to the live key only when refunds and renewals are handled.

## 7. Termii: SMS codes

1. Sign up at https://termii.com and complete their verification.
2. Request a **Sender ID** of 3 to 11 characters with no spaces, such as `SoftLife`. It is reviewed manually, which can take days.
3. Ask support to switch on the **DND route** for verification codes. The app sends on that route, so codes fail without it.
4. Add credit, then set `SMS_PROVIDER` = `termii`, `TERMII_API_KEY` and `TERMII_SENDER_ID`.
5. Send a code to your own phone. The code is written for Nigerian delivery; test numbers from other countries before promising it.

## 8. OpenAI (optional)

1. Sign up at https://platform.openai.com (separate from a ChatGPT subscription).
2. Add a little credit and set a **monthly spending limit**.
3. Create an API key and put it in `OPENAI_API_KEY`.
4. Check that the model named in `OPENAI_MODEL` (default `gpt-4o-mini`) is still offered. Without a key, Cupid AI shows labelled built-in suggestions.

## 9. Sentry (optional)

1. Sign up at https://sentry.io and create a **Node.js** project.
2. Copy its **DSN** into `SENTRY_DSN`.
3. Only server errors are sent. Errors in people's browsers are not captured yet.

## 10. Before real users

- **Lawyer:** have the privacy policy, terms, cookie policy and community guidelines reviewed, and ask about registering with the Nigeria Data Protection Commission (https://ndpc.gov.ng). Dating apps hold sensitive data, and you accept people from other countries, whose laws may also apply.
- **Moderators:** someone must review reports and verification photos every day.
- **Known gaps:** photos are not checked automatically and deleted files stay in storage. See [the implementation report](IMPLEMENTATION_REPORT.md).
- **Separate live copy:** when testing is done, create a second Supabase project and Render service for real users, with new secrets.
