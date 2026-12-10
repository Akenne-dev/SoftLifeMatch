import "server-only";
import type { Database } from "@/server/db";
import { goldenStatus, lagosDay, lagosParts } from "@/server/domain/events";
import { env } from "@/server/env";
import type { AppPubSub } from "@/server/graphql/pubsub";
import { publishNotifications, type PublishedNotification } from "./activityLog";
import { emailTemplates, sendEmail } from "./email";
import { reportError } from "./observability";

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

/** Most "we miss you" emails in one day, so they never use up the email provider's free daily allowance. */
export const COMEBACK_DAILY_CAP = 60;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * "We miss you": once a day (between 10am and 8pm in Lagos), emails members who have been away for 7 to 35 days
 * and have email notifications on. That is about one email at a week and a gentle one at a month, then nothing
 * until they visit again. The email lists only what is really waiting: people who liked them and unread messages.
 */
export async function sendComebackEmails(db: Database, now: Date = new Date()): Promise<number> {
  if (!env().emailConfigured) return 0;
  const { hour } = lagosParts(now);
  if (hour < 10 || hour >= 20) return 0;
  const claimed = await db.asService((q) => q.one(`insert into public.daily_job_runs (job, day) values ('comeback', $1::date) on conflict do nothing returning job`, [lagosDay(now)]));
  if (!claimed) return 0;

  const rows = await db.asService((q) =>
    q.query<{ id: string; email: string; name: string | null; likes: number; unread: number }>(
      `select u.id, u.email, p.display_name as name,
              (select count(*)::int from public.likes l where l.to_user = u.id and l.created_at > u.last_active_at
                 and not exists (select 1 from public.matches m where (m.user_a = u.id and m.user_b = l.from_user) or (m.user_b = u.id and m.user_a = l.from_user))) as likes,
              (select count(*)::int from public.messages msg
                 join public.conversation_members cm on cm.conversation_id = msg.conversation_id and cm.user_id = u.id and cm.left_at is null
                where msg.sender_id <> u.id and msg.deleted_at is null and msg.created_at > coalesce(cm.last_read_at, 'epoch')) as unread
         from public.users u
         left join public.profiles p on p.user_id = u.id
        where u.status = 'ACTIVE' and u.deleted_at is null and u.onboarding_completed_at is not null
          and u.email_notifications and u.email_verified_at is not null and u.is_demo = false
          and u.last_active_at < $1::timestamptz - interval '7 days'
          and u.last_active_at > $1::timestamptz - interval '35 days'
          and (u.comeback_emailed_at is null or u.comeback_emailed_at < u.last_active_at or u.comeback_emailed_at < $1::timestamptz - interval '21 days')
        order by u.last_active_at desc
        limit $2`,
      [now.toISOString(), COMEBACK_DAILY_CAP],
    ),
  );

  const base = env().APP_URL.replace(/\/$/, "");
  let sent = 0;
  for (const r of rows) {
    try {
      const facts = [
        ...(r.likes ? [`${plural(r.likes, "person", "people")} liked you`] : []),
        ...(r.unread ? [`${plural(r.unread, "unread message", "unread messages")}`] : []),
        "A handpicked Golden Hour match is revealed every evening from 7pm",
        "New events and plans near you in Activities",
      ];
      const mail = emailTemplates.comeback({ name: (r.name ?? "there").split(/\s+/)[0]!, facts, url: `${base}/app`, settingsUrl: `${base}/app/settings` });
      const result = await sendEmail(r.email, mail.subject, mail.html, mail.text);
      if (result.delivered) {
        sent += 1;
        await db.asService((q) => q.query(`update public.users set comeback_emailed_at = now() where id = $1`, [r.id]));
      }
    } catch (error) {
      reportError(error, { area: "comeback-email" });
    }
  }
  return sent;
}

/**
 * The phone nudge for people who have been away: once a day (between noon and 6pm in Lagos) it notifies members
 * who turned notifications on and have not visited for 3 to 35 days, at most once a week each. Needs no email
 * service. (The 7pm "Golden Hour match is ready" announcement above already reaches everyone with push on.)
 */
export async function sendComebackPushes(db: Database, pubsub: AppPubSub, now: Date = new Date()): Promise<number> {
  const { hour } = lagosParts(now);
  if (hour < 12 || hour >= 18) return 0;
  const rows = await db.asService(async (q) => {
    const claimed = await q.one(`insert into public.daily_job_runs (job, day) values ('comeback-push', $1::date) on conflict do nothing returning job`, [lagosDay(now)]);
    if (!claimed) return [] as PublishedNotification[];
    return q.query<PublishedNotification>(
      `with due as (
         select u.id,
                (select count(*)::int from public.likes l where l.to_user = u.id and l.created_at > u.last_active_at
                   and not exists (select 1 from public.matches m where (m.user_a = u.id and m.user_b = l.from_user) or (m.user_b = u.id and m.user_a = l.from_user))) as likes
           from public.users u
          where u.status = 'ACTIVE' and u.deleted_at is null and u.onboarding_completed_at is not null and u.is_demo = false
            and u.last_active_at < $1::timestamptz - interval '3 days'
            and u.last_active_at > $1::timestamptz - interval '35 days'
            and (u.comeback_pushed_at is null or u.comeback_pushed_at < u.last_active_at or u.comeback_pushed_at < $1::timestamptz - interval '7 days')
            and exists (select 1 from public.push_subscriptions s where s.user_id = u.id)
       ), marked as (
         update public.users set comeback_pushed_at = $1::timestamptz where id in (select id from due)
       )
       insert into public.notifications (user_id, kind, title, body, link)
       select id, 'EVENT',
              case when likes > 0 then 'Someone likes you 💛' else 'Your Golden Hour match is waiting ✨' end,
              case when likes > 0 then 'You were liked since your last visit. Come and see who.' else 'We''ve missed you. A handpicked person is revealed tonight at 7pm.' end,
              '/app'
         from due
       returning id, user_id, title, body, link`,
      [now.toISOString()],
    );
  });
  publishNotifications(db, pubsub, rows);
  return rows.length;
}
