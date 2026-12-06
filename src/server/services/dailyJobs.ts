import "server-only";
import type { Database } from "@/server/db";
import { goldenStatus, lagosDay, lagosParts } from "@/server/domain/events";
import type { AppPubSub } from "@/server/graphql/pubsub";
import { publishNotifications, type PublishedNotification } from "./activityLog";

/**
 * Once-a-day announcements, sent when the scheduled job calls in at the right time of day in Lagos:
 * the Golden Hour match at 7pm, and on Saturdays a heads-up at 7pm and "it's on" at 8pm for Owambe Hour.
 * Each goes out once: the job records that it ran. They show in Notifications and on devices (no email).
 */
async function announce(db: Database, pubsub: AppPubSub, job: string, day: string, kind: string, title: string, body: string, link: string): Promise<number> {
  const rows = await db.asService(async (q) => {
    const claimed = await q.one(`insert into public.daily_job_runs (job, day) values ($1, $2::date) on conflict do nothing returning job`, [job, day]);
    if (!claimed) return [] as PublishedNotification[];
    return q.query<PublishedNotification>(
      `insert into public.notifications (user_id, kind, title, body, link)
       select id, $1, $2, $3, $4 from public.users where status = 'ACTIVE' and deleted_at is null and onboarding_completed_at is not null
       returning id, user_id, title, body, link`,
      [kind, title, body, link],
    );
  });
  publishNotifications(db, pubsub, rows);
  return rows.length;
}

export async function sendTimedAnnouncements(db: Database, pubsub: AppPubSub, now: Date = new Date()): Promise<number> {
  const { hour, weekday } = lagosParts(now);
  const day = lagosDay(now);
  let sent = 0;
  if (goldenStatus(now).revealed) {
    sent += await announce(db, pubsub, "golden-hour", day, "EVENT", "Your Golden Hour match is ready ✨", "Today's handpicked person is waiting. Say yes before midnight!", "/app");
  }
  if (weekday === 6 && hour === 19) {
    sent += await announce(db, pubsub, "owambe-soon", day, "EVENT", "Owambe Hour starts in about an hour 🎉", "Tonight at 8pm: cash rain, a free ₦10,000,000 bonus and live leaderboards.", "/app/softcash");
  }
  if (weekday === 6 && hour === 20) {
    sent += await announce(db, pubsub, "owambe-live", day, "EVENT", "Owambe Hour is LIVE 💸", "Claim your free ₦10,000,000 bonus and spray somebody!", "/app/softcash");
  }
  return sent;
}
