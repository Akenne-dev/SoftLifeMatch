import { requireViewer } from "../context";
import { guard } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { NotificationModel } from "../models";
import { assertUuid, clampFirst, decodeCursor, paginate } from "../util";

export const notificationResolvers: Resolvers = {
  Notification: {
    readAt: (n) => n.read_at,
    createdAt: (n) => n.created_at,
  },
  Query: {
    notifications: (_p, { first, after, unreadOnly }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        const n = clampFirst(first, 20);
        const cursor = decodeCursor(after);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<NotificationModel & { created_at: Date }>(
            `select id, kind, title, body, link, read_at, created_at from public.notifications
             where user_id = auth.uid() and (not $1::boolean or read_at is null)
               and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3::uuid))
             order by created_at desc, id desc limit $4`,
            [Boolean(unreadOnly), cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        return paginate(rows, n);
      }),
    unreadCounts: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        const row = await ctx.db.asUser(viewer.id, (q) =>
          q.one<{ notifications: number; messages: number; likes: number; activityRequests: number }>(
            `select
               (select count(*)::int from public.notifications where user_id = auth.uid() and read_at is null) as notifications,
               (select count(*)::int from public.messages m
                  join public.conversation_members cm on cm.conversation_id = m.conversation_id and cm.user_id = auth.uid() and cm.left_at is null
                  left join public.matches mt on mt.conversation_id = m.conversation_id
                  where m.sender_id <> auth.uid() and m.deleted_at is null and m.kind <> 'SYSTEM'
                    and (mt.id is null or mt.ended_at is null)
                    and (cm.last_read_at is null or m.created_at > cm.last_read_at)) as messages,
               (select count(*)::int from public.likes l where l.to_user = auth.uid()
                  and not exists (select 1 from public.matches m where m.user_a = least(l.from_user, l.to_user) and m.user_b = greatest(l.from_user, l.to_user) and m.mode = l.mode and m.ended_at is null)
                  and not exists (select 1 from public.passes ps where ps.from_user = auth.uid() and ps.to_user = l.from_user and ps.mode = l.mode and ps.expires_at > now())
                  and not public.is_blocked_between(l.from_user, l.to_user)) as likes,
               (select count(*)::int from public.activity_requests r join public.activities a on a.id = r.activity_id
                  where a.host_id = auth.uid() and r.status = 'PENDING' and a.status in ('OPEN', 'FULL') and a.starts_at > now()) as "activityRequests"`,
          ),
        );
        return row ?? { notifications: 0, messages: 0, likes: 0, activityRequests: 0 };
      }),
  },
  Mutation: {
    markNotificationRead: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        await ctx.db.asUser(viewer.id, (q) =>
          id
            ? q.query(`update public.notifications set read_at = now() where id = $1 and user_id = auth.uid() and read_at is null`, [assertUuid(id, "notification id")])
            : q.query(`update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null`),
        );
        return true;
      }),
  },
};
