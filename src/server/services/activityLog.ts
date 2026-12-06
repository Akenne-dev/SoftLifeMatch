import "server-only";
import { createHash } from "node:crypto";
import type { Database, Queryable } from "@/server/db";
import type { AppPubSub } from "@/server/graphql/pubsub";
import { emailNotificationsLater } from "./notificationEmail";
import { pushLater } from "./push";

/**
 * Audit logging for sensitive operations and notification fan-out.
 * Audit rows are service-role only and store a hashed IP, never the raw value.
 */
export async function audit(
  q: Queryable,
  entry: { actorId: string | null; action: string; targetType?: string; targetId?: string; metadata?: Record<string, unknown>; ip?: string },
): Promise<void> {
  const ipHash = entry.ip ? createHash("sha256").update(`softlife:${entry.ip}`).digest("hex").slice(0, 32) : null;
  await q.query(
    `insert into public.audit_logs (actor_id, action, target_type, target_id, metadata, ip_hash) values ($1, $2, $3, $4, $5::jsonb, $6)`,
    [entry.actorId, entry.action, entry.targetType ?? null, entry.targetId ?? null, JSON.stringify(entry.metadata ?? {}), ipHash],
  );
}

export async function notify(
  q: Queryable,
  n: { userId: string; kind: string; title: string; body?: string | null; link?: string | null; data?: Record<string, unknown> },
): Promise<string> {
  const row = await q.one<{ id: string }>(
    `insert into public.notifications (user_id, kind, title, body, link, data) values ($1, $2, $3, $4, $5, $6::jsonb) returning id`,
    [n.userId, n.kind, n.title, n.body ?? null, n.link ?? null, JSON.stringify(n.data ?? {})],
  );
  return row!.id;
}

/**
 * Publish notifications created since `since` (e.g. inside SQL functions) to open
 * screens and to members' devices. `actorId` is whoever caused them: they are
 * looking at the screen already, so their devices are left alone.
 */
export async function publishNotificationsSince(db: Database, pubsub: AppPubSub, userIds: string[], since: Date, actorId?: string): Promise<void> {
  if (userIds.length === 0) return;
  const rows = await db.asService((q) =>
    q.query<PublishedNotification>(
      `select id, user_id, title, body, link from public.notifications where user_id = any($1::uuid[]) and created_at >= $2 order by created_at`,
      [userIds, since.toISOString()],
    ),
  );
  publishNotifications(db, pubsub, rows, actorId);
}

export interface PublishedNotification {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  link: string | null;
}

/** Sends saved notifications to open screens and to members' devices. */
export function publishNotifications(db: Database, pubsub: AppPubSub, rows: PublishedNotification[], actorId?: string): void {
  for (const r of rows) pubsub.publish("NOTIFICATION", r.user_id, { notificationId: r.id });
  emailNotificationsLater(db, rows.filter((r) => r.user_id !== actorId).map((r) => r.id));
  pushLater(
    db,
    rows.filter((r) => r.user_id !== actorId).map((r) => ({ userId: r.user_id, title: r.title, body: r.body, link: r.link, tag: r.id })),
  );
}
