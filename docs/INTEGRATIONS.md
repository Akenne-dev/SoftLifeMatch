# Integrations

**None of these have been run against a live account**, because no credentials were available. The code follows each provider's documented API. Test every one in a sandbox before relying on it.

| Service | Code | Without keys | With keys | Still to do |
|---|---|---|---|---|
| Supabase database | `server/db` | Embedded PostgreSQL | Same migrations and RLS | Apply and re-run security tests against Supabase |
| Supabase Auth | `server/auth/providers.ts` | Local auth | Sign-up, login, reset, callback | End-to-end test; check cookie refresh behaviour |
| Supabase Storage | `server/services/storage.ts` | Local folder | Signed upload and download | Bucket setup; verify file contents after upload (local uploads are checked, Supabase uploads are only checked for existence) |
| OpenAI | `server/services/ai.ts` | Labelled built-in suggestions | Suggestions and text moderation | Test output quality; set spending limits |
| Paystack | `server/services/payments.ts`, `billing.ts` | "Not available"; buttons disabled | Checkout and signed webhook | Set webhook URL; renewals, failed charges, cancellations and refunds are **not handled** (only `charge.success`); premium features and premium gifts are not built |
| Brevo or Resend (email) | `server/services/email.ts` | Says email isn't set up | Sends verification, reset and safety emails | Verify a sender (Brevo) or domain (Resend) |
| Google sign-in | `server/auth/google.ts` | Button hidden | Signs people in | Create an OAuth client |
| Cloudinary (photos) | `server/services/cloudinary.ts` | Local disk | Stores photos privately | Copy `CLOUDINARY_URL` |
| Termii (SMS) | `server/services/sms.ts` | Phone section hidden | Sends codes | Register sender ID. Twilio is listed as a setting but **not implemented** |
| Sentry | `server/services/observability.ts` | Console only | Server errors sent over HTTP | Browser errors and stack frames are not sent |
| PostHog | `server/services/observability.ts` | Off | A consent-gated helper exists | **No events are wired up** |

## Paystack webhook

URL: `APP_URL/api/webhooks/paystack`. A payment is marked successful only when the signature verifies, the status is `success`, and amount and currency match the order. Duplicate deliveries do nothing.
