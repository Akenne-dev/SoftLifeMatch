# Production checklist

Where SoftLifeMatch stands, item by item. **Done** = built and in use. **Partly** = works, with a gap named. **Not yet** = missing.

## Security

| Item | Status | What is in place, and what is missing |
|---|---|---|
| Authentication | Done | Email and password, Google, optional two-factor (authenticator app). |
| Authorization | Done | Every request works out who is asking on the server; the database also enforces Row Level Security. |
| Role-based access | Done | Member, moderator and admin, with a staff audit log. |
| API security | Done | GraphQL depth, complexity and alias limits; introspection off in production; internal errors hidden. |
| Input validation | Done | Server-side schemas; uploads checked by type, size and file contents. |
| SQL injection | Done | Values are always passed as parameters. |
| XSS | Partly | React escapes text. A full script-blocking Content Security Policy is not set. |
| CSRF | Done | Same-site cookies, JSON-only API, cross-origin requests off. |
| CORS | Done | Disabled: only this site can call the API. |
| Rate limiting | Partly | Limits on sign-in, sign-up and the API. Counts are held in memory, so they reset on restart and do not add up across several servers. The visitor address comes from a header that should be verified against the host. |
| Secrets and environment variables | Done | Kept in the host's settings, never in the code. |
| Database permissions | Partly | Row Level Security and column grants; many server operations use the service role. |
| Encryption | Done | HTTPS in transit, host encryption at rest, hashed passwords, encrypted two-factor keys. Chats are not end-to-end encrypted. |
| Sessions | Partly | Signed, HTTP-only, secure cookies (30 days), idle sign-out after 1 hour. Logging out on one device does not cancel a copied cookie. |
| Password hashing | Done | scrypt with a salt. |
| Dependency scanning | Partly | No known problems in the packages the live app uses (16 December 2026); the CI run fails on serious ones. A few developer-only tools still have moderate warnings. |
| Payment verification and webhooks | Done | Paystack signature checked and each payment confirmed with Paystack. |
| HTTPS | Done | Provided by the host, with HSTS. |

## Experience

| Item | Status | Notes |
|---|---|---|
| Mobile responsiveness | Done | Browser tests check phone and desktop widths. |
| Cross-browser | Partly | Automated tests run in Chromium only. Safari and Firefox need checking by hand. |
| Loading and empty states, form validation | Done | |
| Accessibility | Partly | Labels, keyboard focus, contrast checks and reduced motion. No full audit. |
| Code, image and lazy loading, caching | Done | Images are resized and cached; each page loads only its own queries. |
| Indexing and pagination | Done | |
| SEO | Done | Page titles, descriptions, sitemap, robots and a share picture. |
| Error handling | Done | Friendly messages and error pages. |

## Testing and operations

| Item | Status | Notes |
|---|---|---|
| Unit, integration and end-to-end tests | Done | Vitest and Playwright. |
| Load testing | Partly | `node scripts/load-test.mjs <address>`. On a laptop, 50 visitors at once: 184 requests a second, none failed, 95% answered within 0.6 s. Public pages only, and not the live host. |
| Security testing | Not yet | No outside penetration test. |
| CI/CD | Partly | GitHub Actions checks every push. The host still deploys without waiting for it. |
| Database backups | Partly | The database host keeps a short restore window; no separate copy is made. |
| Error logging | Partly | Server logs; set `SENTRY_DSN` for alerts. |
| Uptime monitoring | Partly | A scheduled ping; add an alerting monitor on `/api/ping`. |
| Performance monitoring | Not yet | |
| Staging environment | Not yet | Needs a second service and database. |
| Rollback | Done | See below. |
| Disaster recovery | Partly | See below; never rehearsed. |

## Legal and account

Privacy policy, terms of service and account deletion are **Done**. The legal pages still need a lawyer's review.

## Rolling back a bad release

1. In Render, open the service, then **Events**.
2. Find the last good deploy and choose **Rollback**.
3. Fix the problem, then push again. Database changes are only ever added, so the older version keeps working.

## If something serious goes wrong

| Problem | Do this |
|---|---|
| The site is down | Check Render's status and logs; roll back if it started with a release. |
| Data was damaged or deleted | Restore the database to a time before it happened from the database host, then point `DATABASE_URL` at the restored copy. |
| A key leaked | Make a new key with that provider, replace it in Render, delete the old one. |
| `SESSION_SECRET` leaked | Replace it. Everyone is signed out, and two-factor must be set up again, because its keys are encrypted with it. |

## Do next

1. Ask the database host how far back it can restore, and add a weekly copy of the database.
2. Add `SENTRY_DSN` and an uptime monitor that emails you.
3. In Render, deploy only after the CI checks pass.
4. Test in Safari on an iPhone and in Firefox.
5. Get a lawyer's review and a security test before inviting the public.
