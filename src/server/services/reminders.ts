import "server-only";
import { getDb, type Database } from "@/server/db";
import { getPubSub, type AppPubSub } from "@/server/graphql/pubsub";
import { notify, publishNotifications, type PublishedNotification } from "./activityLog";
import { reportError } from "./observability";

/**
 * Reminders for the host and approved guests of an upcoming activity: one about a
 * day before and one about two hours before. They appear in Notifications and on
 * devices that allow them.
 *
 * Someone who joins (or posts) closer to the start than a reminder's lead time
 * has only just seen the plan, so that reminder is skipped.
 */

interface Due {
  activity_id: string;
  user_id: string;
  kind: "DAY" | "SOON";
  starts_at: Date | string;
  title: string;
  area_label: string;
  city: string;
  host_id: string;
  timezone: string;
}

const HOUR = 3_600_000;

/** "in about a day", "in about 2 hours", "in 35 minutes": true even if sent late. */
function lead(ms: number): string {
  const hours = Math.round(ms / HOUR);
  if (hours >= 20) return "in about a day";
  if (ms >= 1.75 * HOUR) return `in about ${hours} hours`;
  if (ms >= 0.75 * HOUR) return "in about an hour";
  return `in ${Math.max(1, Math.round(ms / 60_000))} minutes`;
}

/** The start time on the member's own clock. */
function clock(startsAt: Date, timeZone: string): string {
  const options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" };
  try {
    return startsAt.toLocaleString("en-NG", { ...options, timeZone });
  } catch {
    return startsAt.toLocaleString("en-NG", { ...options, timeZone: "Africa/Lagos" });
  }
}

/** Sends every reminder that is due and not yet sent. Returns how many. */
export async function sendActivityReminders(db: Database, pubsub: AppPubSub, now: Date = new Date()): Promise<number> {
  // Claiming and notifying share a transaction, so a reminder is sent exactly once.
  const sent = await db.asService(async (q) => {
    const due = await q.query<Due>(
      `with due as (
         select a.id as activity_id, p.user_id, k.kind, a.starts_at
         from public.activities a
         join public.activity_participants p on p.activity_id = a.id and p.left_at is null
         join public.users u on u.id = p.user_id and u.status = 'ACTIVE' and u.deleted_at is null
         cross join (values ('DAY', interval '2 hours', interval '24 hours'), ('SOON', interval '0', interval '2 hours')) as k (kind, nearest, furthest)
         where a.status in ('OPEN', 'FULL')
           and a.starts_at > $1::timestamptz + k.nearest and a.starts_at <= $1::timestamptz + k.furthest
           and p.joined_at <= a.starts_at - k.furthest
       ), claimed as (
         insert into public.activity_reminders (activity_id, user_id, kind, starts_at)
         select activity_id, user_id, kind, starts_at from due
         on conflict do nothing
         returning activity_id, user_id, kind, starts_at
       )
       select c.activity_id, c.user_id, c.kind, c.starts_at, a.title, a.area_label, a.city, a.host_id, u.timezone
       from claimed c
       join public.activities a on a.id = c.activity_id
       join public.users u on u.id = c.user_id`,
      [now.toISOString()],
    );
    const out: PublishedNotification[] = [];
    for (const r of due) {
      const startsAt = new Date(r.starts_at);
      const message = {
        userId: r.user_id,
        kind: "ACTIVITY_REMINDER",
        title: `“${r.title}” starts ${lead(startsAt.getTime() - now.getTime())}`,
        body: `${clock(startsAt, r.timezone)} · ${r.area_label}, ${r.city} · ${r.user_id === r.host_id ? "You're hosting" : "You're going"}`,
        link: `/app/activities/${r.activity_id}`,
      };
      const id = await notify(q, message);
      out.push({ id, user_id: r.user_id, title: message.title, body: message.body, link: message.link });
    }
    return out;
  });
  publishNotifications(db, pubsub, sent);
  return sent.length;
}

const EVERY_MS = 5 * 60_000;

declare global {
  var __softlifeReminderTimer: ReturnType<typeof setInterval> | undefined;
}

/**
 * Checks every few minutes while the server is running. A host that sleeps when
 * idle also needs an outside scheduler to call /api/cron/activity-reminders.
 */
export function startReminderTimer(): void {
  if (globalThis.__softlifeReminderTimer) return;
  const run = () =>
    void getDb()
      .then((db) => sendActivityReminders(db, getPubSub()))
      .catch((error) => reportError(error, { area: "activity-reminders" }));
  globalThis.__softlifeReminderTimer = setInterval(run, EVERY_MS);
  globalThis.__softlifeReminderTimer.unref?.();
  setTimeout(run, 30_000).unref?.();
}
