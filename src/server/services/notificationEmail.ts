import "server-only";
import type { Database } from "@/server/db";
import { env } from "@/server/env";
import { emailTemplates, sendEmail } from "./email";
import { reportError } from "./observability";

/** No one gets more than this many notification emails a day, so a busy day never floods an inbox. */
export const DAILY_EMAIL_LIMIT = 15;

const pending = new Set<Promise<void>>();

/** The button label for the kinds of notification that have an obvious next step. */
export function buttonLabel(kind: string, link: string | null): string {
  if (kind === "PROFILE_LIKE" || link?.includes("tab=likes")) return "See who liked you";
  if (kind === "NEW_MATCH") return "See your match";
  if (kind === "SOFTCASH" || kind === "SOFTCASH_REQUEST") return "See your wallet";
  if (kind === "GIFT") return "See your gift";
  if (kind === "PAYMENT") return "See your plan";
  return "Open SoftLifeMatch";
}

interface Row {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  email: string;
  name: string | null;
  sent_today: number;
}

/** Emails each notification to its owner, in the background. Respects the member's choice and a daily cap. */
export function emailNotificationsLater(db: Database, ids: string[]): void {
  if (!ids.length || !env().emailConfigured) return;
  const task = (async () => {
    const rows = await db.asService((q) =>
      q.query<Row>(
        `select n.id, n.kind, n.title, n.body, n.link, u.email, p.display_name as name,
                (select count(*)::int from public.notifications e where e.user_id = n.user_id and e.emailed_at > now() - interval '1 day') as sent_today
         from public.notifications n
         join public.users u on u.id = n.user_id
         left join public.profiles p on p.user_id = n.user_id
         where n.id = any($1::uuid[]) and n.emailed_at is null and n.kind <> 'EVENT'
           and u.status = 'ACTIVE' and u.deleted_at is null and u.email_notifications and u.email_verified_at is not null`,
        [ids],
      ),
    );
    const base = env().APP_URL.replace(/\/$/, "");
    for (const r of rows) {
      if (r.sent_today >= DAILY_EMAIL_LIMIT) continue;
      const mail = emailTemplates.notification({
        name: (r.name ?? "there").split(/\s+/)[0]!,
        title: r.title,
        body: r.body,
        buttonLabel: buttonLabel(r.kind, r.link),
        url: `${base}${r.link?.startsWith("/") ? r.link : "/app/notifications"}`,
        settingsUrl: `${base}/app/settings`,
      });
      const result = await sendEmail(r.email, mail.subject, mail.html, mail.text);
      if (result.delivered) await db.asService((q) => q.query(`update public.notifications set emailed_at = now() where id = $1`, [r.id]));
    }
  })().catch((error) => reportError(error, { area: "notification-email" }));
  pending.add(task);
  void task.finally(() => pending.delete(task));
}

/** Resolves once everything queued so far has been sent (used by tests). */
export async function emailsSettled(): Promise<void> {
  await Promise.all(pending);
}
