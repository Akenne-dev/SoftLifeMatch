import "server-only";
import { createECDH, hkdfSync } from "node:crypto";
import webpush from "web-push";
import type { Database } from "@/server/db";
import { env } from "@/server/env";
import { reportError } from "./observability";

/**
 * Phone and desktop notifications through the browser's own push service
 * (Web Push). Nothing needs configuring: the signing keys are derived from
 * SESSION_SECRET, so they stay the same until that secret changes.
 */
export function vapidKeys(secret: string): { publicKey: string; privateKey: string } {
  const privateKey = Buffer.from(hkdfSync("sha256", secret, "softlifematch", "web-push-vapid", 32));
  const curve = createECDH("prime256v1");
  curve.setPrivateKey(privateKey);
  return { publicKey: curve.getPublicKey().toString("base64url"), privateKey: privateKey.toString("base64url") };
}

/** The server posts to this address, so only the browser makers' push services are accepted. */
export function isPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      ["fcm.googleapis.com", "push.services.mozilla.com", "notify.windows.com", "push.apple.com"].some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
    );
  } catch {
    return false;
  }
}

export interface PushMessage {
  userId: string;
  title: string;
  body?: string | null;
  /** The page to open when tapped. */
  link?: string | null;
  /** A newer notification with the same tag replaces the older one. */
  tag: string;
}

const pending = new Set<Promise<void>>();

/** Sends in the background, so nobody's request waits for a push service. */
function later(task: Promise<void>): void {
  const tracked = task.catch((error) => reportError(error, { area: "push" }));
  pending.add(tracked);
  void tracked.finally(() => pending.delete(tracked));
}

/** Resolves once everything queued so far has been sent (used by tests). */
export async function pushSettled(): Promise<void> {
  await Promise.all(pending);
}

export function pushLater(db: Database, messages: PushMessage[]): void {
  if (messages.length) later(deliver(db, messages));
}

/**
 * A new chat message. The text itself stays out of the notification, because
 * lock screens are easy to read over someone's shoulder.
 */
export function pushChatMessage(db: Database, conversationId: string, senderId: string): void {
  later(
    (async () => {
      const rows = await db.asService((q) =>
        q.query<{ user_id: string; kind: string; title: string | null; sender: string }>(
          `select cm.user_id, c.kind, c.title, p.display_name as sender
           from public.conversation_members cm
           join public.conversations c on c.id = cm.conversation_id
           join public.profiles p on p.user_id = $2
           where cm.conversation_id = $1 and cm.user_id <> $2 and cm.left_at is null
             and not exists (select 1 from public.blocks b where (b.blocker_id = cm.user_id and b.blocked_id = $2) or (b.blocker_id = $2 and b.blocked_id = cm.user_id))`,
          [conversationId, senderId],
        ),
      );
      await deliver(
        db,
        rows.map((r) => {
          // Chemistry introductions are blind, so no name is shown.
          const [title, body] =
            r.kind === "CHEMISTRY" ? ["Chemistry", "You have a new message"] : r.kind === "MATCH" ? [r.sender, "Sent you a message"] : [r.title ?? "Group chat", `${r.sender} sent a message`];
          return { userId: r.user_id, title, body, link: `/app/messages/${conversationId}`, tag: `chat-${conversationId}` };
        }),
      );
    })(),
  );
}

async function deliver(db: Database, messages: PushMessage[]): Promise<void> {
  if (messages.length === 0) return;
  // A password reset signs devices out, so older subscriptions stop too.
  const devices = await db.asService((q) =>
    q.query<{ id: string; user_id: string; endpoint: string; p256dh: string; auth: string }>(
      `select s.id, s.user_id, s.endpoint, s.p256dh, s.auth
       from public.push_subscriptions s join public.users u on u.id = s.user_id
       where s.user_id = any($1::uuid[]) and u.status = 'ACTIVE' and u.deleted_at is null
         and (u.sessions_valid_after is null or s.created_at >= u.sessions_valid_after)`,
      [[...new Set(messages.map((m) => m.userId))]],
    ),
  );
  if (devices.length === 0) return;
  const { APP_URL, sessionSecret } = env();
  const vapidDetails = { subject: APP_URL.startsWith("https://") ? APP_URL : "mailto:push@softlifematch.example", ...vapidKeys(sessionSecret) };

  await Promise.all(
    messages.flatMap((m) =>
      devices
        .filter((d) => d.user_id === m.userId)
        .map(async (d) => {
          try {
            await webpush.sendNotification(
              { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
              JSON.stringify({ title: m.title.slice(0, 100), body: m.body?.slice(0, 180) ?? "", url: m.link ?? "/app/notifications", tag: m.tag }),
              { vapidDetails, TTL: 24 * 60 * 60, urgency: "high", timeout: 10_000 },
            );
          } catch (error) {
            const status = (error as { statusCode?: number }).statusCode;
            // The browser dropped this subscription: forget it.
            if (status === 404 || status === 410) await db.asService((q) => q.query(`delete from public.push_subscriptions where id = $1`, [d.id]));
            else reportError(error, { area: "push" });
          }
        }),
    ),
  );
}
