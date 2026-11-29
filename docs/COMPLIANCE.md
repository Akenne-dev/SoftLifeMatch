# Compliance, privacy and safety: open items

This is an engineering checklist, **not legal advice**. A qualified lawyer should confirm what applies.

## Decisions needed before launch

- [ ] Legal review of Privacy Policy, Terms, Cookie Policy and Community Guidelines (all marked draft).
- [ ] Company details and real contact addresses (the pages use `.example` placeholders).
- [ ] Nigeria Data Protection Act 2023: confirm NDPC registration duties, appoint a data protection officer if required, run a data protection impact assessment (dating data can reveal sensitive information), record lawful bases, sign processor agreements, review cross-border transfers, and set a breach-response process.
- [ ] Review wording on the landing page that makes promises (privacy, moderation team, "we don't sell your data") and make sure operations match it. A **moderation team must exist** before launch.
- [ ] Age assurance: today the 18+ rule relies on a self-declared birthday (enforced by the database).
- [ ] Law-enforcement request and emergency-escalation procedures.
- [ ] Photo verification: how long selfies are kept and who may view them.
- [ ] Rules for each new market (for example GDPR or UK GDPR).

## What the product does today

| Topic | Behaviour |
|---|---|
| Location | City shown; coordinates rounded to about 1 km, never readable through the API |
| Private fields | Email, phone, birthday not on profiles; moderators see masked emails |
| Consent | Analytics off by default; Love DNA public sharing opt-in |
| Moderation | Reports, blocks, suspensions, bans, documented actions, audit log |
| Content screening | Spam blocked; scam phrases flagged with a safety tip; 3 reports hide a post pending review |
| Deletion | Hidden at once; 30-day grace period |

## Retention (as built, plus gaps)

| Data | Today | Gap |
|---|---|---|
| Deleted accounts | `purge_deleted_accounts()` removes them after 30 days | Must be **scheduled** |
| Uploaded files | Removed photos are hidden | Files are **never deleted** from storage, including after account purge |
| Messages | Deleting clears the text | Attachments remain in storage |
| Reports, moderation, audit | Kept; account links cleared on purge | Define a retention period |
| Verification selfies | Kept | Define and automate deletion |
| Data export | Not available | Needed for access and portability requests |

## Safety gaps

- No automated image or video moderation: uploaded media is published immediately.
- Suspicious-account detection is limited to text screening and report counts.
- Missed check-in emails depend on email being configured and the job being scheduled.
