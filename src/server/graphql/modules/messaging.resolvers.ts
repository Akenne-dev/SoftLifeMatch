import { messageBodySchema } from "@/lib/validation";
import { GIFT_EMOJI } from "@/server/domain/gifts";
import { SAFETY_TIP, screenText } from "@/server/domain/moderation";
import { recordMessageMilestones, recordStreak } from "@/server/services/engagement";
import { pushChatMessage } from "@/server/services/push";
import { confirmUpload, mediaUrl } from "@/server/services/storage";
import { requireViewer, type GraphQLContext } from "../context";
import { badInput, forbidden, fromDatabaseError, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { ConversationModel, MessageModel, NotificationModel } from "../models";
import { enforce } from "../rateLimit";
import { assertUuid, clampFirst, decodeCursor, encodeCursor, parseInput } from "../util";

const MESSAGE_COLUMNS = `id, conversation_id, sender_id, kind, body, media_path, gift_transaction_id, metadata, created_at, deleted_at, edited_at, reply_to`;

const CONVERSATION_SELECT = `select c.id, c.kind, c.title, c.created_at, c.last_message_at, c.closed_at, c.activity_id,
    m.id as match_id, m.mode as match_mode, m.ended_at as match_ended_at, cm.last_read_at
  from public.conversations c
  join public.conversation_members cm on cm.conversation_id = c.id and cm.user_id = auth.uid() and cm.left_at is null
  left join public.matches m on m.conversation_id = c.id`;

async function assertMember(ctx: GraphQLContext, conversationId: string): Promise<void> {
  const viewer = requireViewer(ctx);
  const ok = await ctx.db.asUser(viewer.id, (q) =>
    q.one<{ ok: boolean }>(`select public.is_conversation_member($1, auth.uid()) as ok`, [assertUuid(conversationId, "conversation id")]),
  );
  if (!ok?.ok) throw notFound("That conversation");
}

async function fetchMessage(ctx: GraphQLContext, viewerId: string, messageId: string): Promise<MessageModel | null> {
  return ctx.db.asUser(viewerId, (q) => q.one<MessageModel>(`select ${MESSAGE_COLUMNS} from public.messages where id = $1`, [messageId]));
}

async function otherMemberId(ctx: GraphQLContext, conversationId: string): Promise<string | null> {
  const viewer = requireViewer(ctx);
  const row = await ctx.db.asUser(viewer.id, (q) =>
    q.one<{ user_id: string }>(
      `select user_id from public.conversation_members where conversation_id = $1 and user_id <> auth.uid() and left_at is null limit 1`,
      [conversationId],
    ),
  );
  return row?.user_id ?? null;
}

export const messagingResolvers: Resolvers = {
  Conversation: {
    title: async (c, _a, ctx) => {
      if (c.kind === "MATCH" || c.kind === "CHEMISTRY") {
        const other = await otherMemberId(ctx, c.id);
        const p = other ? await ctx.loaders.profile.load(other) : null;
        return p?.display_name ?? "Conversation";
      }
      return c.title ?? "Group chat";
    },
    members: async (c, _a, ctx) => {
      const viewer = requireViewer(ctx);
      const rows = await ctx.db.asUser(viewer.id, (q) =>
        q.query<{ user_id: string }>(`select user_id from public.conversation_members where conversation_id = $1 and left_at is null order by joined_at`, [c.id]),
      );
      return rows.map((r) => ({ userId: r.user_id, isMe: r.user_id === viewer.id, profile: null }));
    },
    otherProfile: async (c, _a, ctx) => {
      if (c.kind !== "MATCH" && c.kind !== "CHEMISTRY") return null;
      const other = await otherMemberId(ctx, c.id);
      return other ? ctx.loaders.profile.load(other) : null;
    },
    lastMessage: (c, _a, ctx) => ctx.loaders.lastMessage.load(c.id),
    unreadCount: (c, _a, ctx) => ctx.loaders.unreadCount.load(c.id),
    closed: (c) => Boolean(c.closed_at || c.match_ended_at),
    canSend: async (c, _a, ctx) => {
      const viewer = requireViewer(ctx);
      const row = await ctx.db.asUser(viewer.id, (q) => q.one<{ ok: boolean }>(`select public.can_send_message($1, auth.uid()) as ok`, [c.id]));
      return Boolean(row?.ok);
    },
    matchId: (c) => c.match_id,
    matchMode: (c) => c.match_mode,
    activityId: (c) => c.activity_id,
    hostId: async (c, _a, ctx) => {
      if (!c.activity_id || !ctx.viewer) return null;
      const row = await ctx.db.asUser(ctx.viewer.id, (q) => q.one<{ host_id: string }>(`select host_id from public.activities where id = $1`, [c.activity_id]));
      return row?.host_id ?? null;
    },
    imageUrl: async (c, _a, ctx) => {
      if (!c.activity_id || !ctx.viewer) return null;
      // The conversation row was read through the viewer's membership, so they may see its cover.
      const row = await ctx.db.asService((q) =>
        q.one<{ image_path: string | null; event_image: string | null }>(
          `select a.image_path, e.image_url as event_image from public.activities a
             left join public.external_events e on e.id = a.external_event_id and not e.hidden
            where a.id = $1`,
          [c.activity_id],
        ),
      );
      if (!row) return null;
      return row.image_path ? mediaUrl(row.image_path) : row.event_image;
    },
    updatedAt: (c) => c.last_message_at ?? c.created_at,
  },

  ConversationMember: {
    profile: (m, _a, ctx) => ctx.loaders.profile.load(m.userId),
  },

  Message: {
    conversationId: (m) => m.conversation_id,
    senderId: (m) => m.sender_id,
    sender: (m, _a, ctx) => ctx.loaders.profile.load(m.sender_id),
    isMine: (m, _a, ctx) => m.sender_id === ctx.viewer?.id,
    body: (m) => (m.deleted_at ? null : m.body),
    mediaUrl: (m) => (m.deleted_at ? null : mediaUrl(m.media_path)),
    gift: (m) => {
      const slug = m.metadata?.giftSlug;
      const name = m.metadata?.giftName;
      return m.kind === "GIFT" && typeof slug === "string" && typeof name === "string" ? { slug, name, emoji: GIFT_EMOJI[slug] ?? "🎁" } : null;
    },
    safetyTip: (m, _a, ctx) => {
      if (m.sender_id === ctx.viewer?.id || !m.body || m.deleted_at) return null;
      return screenText(m.body).verdict === "FLAG" ? SAFETY_TIP : null;
    },
    replyTo: async (m, _a, ctx) => {
      if (!m.reply_to || !ctx.viewer) return null;
      const r = await ctx.db.asUser(ctx.viewer.id, (q) =>
        q.one<{ id: string; sender_id: string; kind: string; body: string | null; deleted_at: Date | null }>(
          `select id, sender_id, kind, body, deleted_at from public.messages where id = $1 and conversation_id = $2`,
          [m.reply_to, m.conversation_id],
        ),
      );
      if (!r) return null;
      const mine = r.sender_id === ctx.viewer.id;
      const name = mine ? "You" : ((await ctx.loaders.profile.load(r.sender_id))?.display_name ?? "Someone");
      const preview = r.deleted_at ? "Message deleted" : r.kind === "IMAGE" ? "Photo" : r.kind === "VOICE" ? "Voice message" : r.kind === "GIFT" ? "A gift" : (r.body ?? "").slice(0, 140);
      return { id: r.id, senderName: name, isMine: mine, preview, deleted: Boolean(r.deleted_at) };
    },
    createdAt: (m) => m.created_at,
    edited: (m) => Boolean(m.edited_at) && !m.deleted_at,
    editedAt: (m) => (m.deleted_at ? null : m.edited_at),
    deleted: (m) => Boolean(m.deleted_at),
    readByOthers: async (m, _a, ctx) => {
      if (m.sender_id !== ctx.viewer?.id) return false;
      const readAt = await ctx.loaders.othersReadAt.load(m.conversation_id);
      return Boolean(readAt && new Date(readAt).getTime() >= new Date(m.created_at).getTime());
    },
  },

  Query: {
    conversations: (_p, { first, after }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const n = clampFirst(first, 30);
        const cursor = decodeCursor(after);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<ConversationModel & { sort_at: Date }>(
            `select * from (
               select x.*, coalesce(x.last_message_at, x.created_at) as sort_at from (${CONVERSATION_SELECT}) x
               where (x.kind <> 'MATCH' or (x.match_id is not null and x.match_ended_at is null))
             ) s
             where ($1::timestamptz is null or (s.sort_at, s.id) < ($1::timestamptz, $2::uuid))
             order by s.sort_at desc, s.id desc limit $3`,
            [cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        const hasNextPage = rows.length > n;
        const nodes = hasNextPage ? rows.slice(0, n) : rows;
        const last = nodes[nodes.length - 1];
        return { nodes, pageInfo: { hasNextPage, endCursor: last ? encodeCursor(last.sort_at, last.id) : null } };
      }),

    conversation: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return ctx.db.asUser(viewer.id, (q) => q.one<ConversationModel>(`${CONVERSATION_SELECT} where c.id = $1`, [assertUuid(id, "conversation id")]));
      }),

    messages: (_p, { conversationId, first, before }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await assertMember(ctx, conversationId);
        const n = clampFirst(first, 30, 100);
        const cursor = decodeCursor(before);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<MessageModel & { created_at: Date }>(
            `select ${MESSAGE_COLUMNS} from public.messages
             where conversation_id = $1 and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3::uuid))
             order by created_at desc, id desc limit $4`,
            [conversationId, cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        const hasNextPage = rows.length > n;
        const nodes = hasNextPage ? rows.slice(0, n) : rows;
        const last = nodes[nodes.length - 1];
        return { nodes, pageInfo: { hasNextPage, endCursor: last ? encodeCursor(last.created_at, last.id) : null } };
      }),
  },

  Mutation: {
    sendMessage: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("message", viewer.id);
        const conversationId = assertUuid(input.conversationId, "conversation id");
        const kind = input.kind ?? "TEXT";
        if (!["TEXT", "VOICE", "IMAGE"].includes(kind)) throw badInput("That message type can't be sent directly.");
        if (!/^[A-Za-z0-9_-]{8,64}$/.test(input.clientId)) throw badInput("Invalid client message id.");
        const body = kind === "TEXT" ? parseInput(messageBodySchema, input.body ?? "") : input.body?.trim().slice(0, 500) || null;
        let mediaPath: string | null = null;
        if (kind !== "TEXT") {
          if (!input.uploadToken) throw badInput("Attach a file to send.");
          mediaPath = (await confirmUpload(input.uploadToken, viewer.id, ["MESSAGE_MEDIA"])).path;
        }
        const screen = body ? screenText(body) : { verdict: "ALLOW" as const, reasons: [] };
        if (screen.verdict === "BLOCK") throw badInput("That message looks like spam, so it wasn't sent.");

        let replyTo: string | null = null;
        if (input.replyToId) {
          const original = await fetchMessage(ctx, viewer.id, assertUuid(input.replyToId, "message id"));
          if (!original || original.conversation_id !== conversationId) throw badInput("The message you're replying to isn't in this conversation.");
          replyTo = original.id;
        }

        let message: MessageModel | null;
        try {
          message = await ctx.db.asUser(viewer.id, async (q) => {
            const inserted = await q.one<MessageModel>(
              `insert into public.messages (conversation_id, sender_id, kind, body, media_path, metadata, client_id, reply_to)
               values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
               on conflict (sender_id, client_id) do nothing
               returning ${MESSAGE_COLUMNS}`,
              [conversationId, viewer.id, kind, body, mediaPath, JSON.stringify(screen.reasons.length ? { flags: screen.reasons } : {}), input.clientId, replyTo],
            );
            return inserted ?? q.one<MessageModel>(`select ${MESSAGE_COLUMNS} from public.messages where sender_id = $1 and client_id = $2`, [viewer.id, input.clientId]);
          });
        } catch (error) {
          const mapped = fromDatabaseError(error);
          if (mapped?.extensions.code === "FORBIDDEN") throw forbidden("You can't send messages in this conversation.");
          throw error;
        }
        if (!message) throw forbidden("You can't send messages in this conversation.");

        const { members, matchMode, matchId } = await ctx.db.asService(async (q) => {
          await recordMessageMilestones(q, conversationId);
          const rows = await q.query<{ user_id: string }>(`select user_id from public.conversation_members where conversation_id = $1 and left_at is null`, [conversationId]);
          const m = await q.one<{ id: string; mode: string }>(`select id, mode from public.matches where conversation_id = $1`, [conversationId]);
          return { members: rows.map((r) => r.user_id), matchMode: m?.mode ?? null, matchId: m?.id ?? null };
        });
        if (matchMode === "FRIENDSHIP") await recordStreak(ctx.db, viewer.id, "FRIENDSHIP", { matchId });
        for (const userId of members) ctx.pubsub.publish("MESSAGE", userId, { messageId: message.id, conversationId });
        ctx.pubsub.publish("TYPING", conversationId, { conversationId, userId: viewer.id, typing: false, at: new Date().toISOString() });
        pushChatMessage(ctx.db, conversationId, viewer.id);
        return message;
      }),

    markMessageRead: (_p, { conversationId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await assertMember(ctx, conversationId);
        await ctx.db.asUser(viewer.id, async (q) => {
          await q.query(
            `insert into public.message_receipts (message_id, user_id)
             select m.id, auth.uid() from public.messages m
             join public.conversation_members cm on cm.conversation_id = m.conversation_id and cm.user_id = auth.uid()
             where m.conversation_id = $1 and m.sender_id <> auth.uid() and (cm.last_read_at is null or m.created_at > cm.last_read_at)
             order by m.created_at desc limit 100
             on conflict do nothing`,
            [conversationId],
          );
          await q.query(`update public.conversation_members set last_read_at = now() where conversation_id = $1 and user_id = auth.uid()`, [conversationId]);
        });
        return true;
      }),

    editMessage: (_p, { messageId, body }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        enforce("message", viewer.id);
        const id = assertUuid(messageId, "message id");
        const text = parseInput(messageBodySchema, body);
        const current = await fetchMessage(ctx, viewer.id, id);
        if (!current || current.sender_id !== viewer.id || current.deleted_at) throw notFound("That message");
        if (current.kind !== "TEXT") throw badInput("Only text messages can be edited.");
        if (current.body === text) return current;
        const screen = screenText(text);
        if (screen.verdict === "BLOCK") throw badInput("That message looks like spam, so it wasn't saved.");
        const allowed = await ctx.db.asUser(viewer.id, (q) => q.one<{ ok: boolean }>(`select public.can_send_message($1, auth.uid()) as ok`, [current.conversation_id]));
        if (!allowed?.ok) throw forbidden("You can't edit messages in this conversation.");
        const members = await ctx.db.asService(async (q) => {
          // The first wording is kept for moderators, so a reported message can't be quietly rewritten.
          await q.query(
            `update public.messages set
               metadata = (case when metadata ? 'originalBody' then metadata else metadata || jsonb_build_object('originalBody', body) end) - 'flags' || $3::jsonb,
               body = $2, edited_at = now()
             where id = $1`,
            [id, text, JSON.stringify(screen.reasons.length ? { flags: screen.reasons } : {})],
          );
          return q.query<{ user_id: string }>(`select user_id from public.conversation_members where conversation_id = $1 and left_at is null`, [current.conversation_id]);
        });
        for (const m of members) ctx.pubsub.publish("MESSAGE", m.user_id, { messageId: id, conversationId: current.conversation_id });
        ctx.loaders.lastMessage.clear(current.conversation_id);
        return (await fetchMessage(ctx, viewer.id, id))!;
      }),

    deleteMessage: (_p, { messageId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query(`update public.messages set deleted_at = now(), body = null where id = $1 and sender_id = auth.uid() and deleted_at is null returning id`, [
            assertUuid(messageId, "message id"),
          ]),
        );
        if (rows.length === 0) throw notFound("That message");
        return true;
      }),

    setTyping: (_p, { conversationId, typing }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await assertMember(ctx, conversationId);
        ctx.pubsub.publish("TYPING", conversationId, { conversationId, userId: viewer.id, typing, at: new Date().toISOString() });
        return true;
      }),
  },

  Subscription: {
    messageReceived: {
      // Same access rules as queries: membership is checked on subscribe AND
      // every event is re-read through RLS before delivery.
      subscribe: async function* (_p, { conversationId }, ctx) {
        const viewer = requireViewer(ctx);
        if (conversationId) await assertMember(ctx, conversationId);
        for await (const event of ctx.pubsub.subscribe("MESSAGE", viewer.id)) {
          if (conversationId && event.conversationId !== conversationId) continue;
          const message = await fetchMessage(ctx, viewer.id, event.messageId);
          if (message) yield { messageReceived: message };
        }
      },
    },
    typingStatus: {
      subscribe: async function* (_p, { conversationId }, ctx) {
        const viewer = requireViewer(ctx);
        await assertMember(ctx, conversationId);
        for await (const event of ctx.pubsub.subscribe("TYPING", conversationId)) {
          if (event.userId === viewer.id) continue;
          const profile = await ctx.loaders.profile.load(event.userId);
          yield { typingStatus: { conversationId, typing: event.typing, profile } };
        }
      },
    },
    notificationReceived: {
      subscribe: async function* (_p, _a, ctx) {
        const viewer = requireViewer(ctx, { allowRestricted: true });
        for await (const event of ctx.pubsub.subscribe("NOTIFICATION", viewer.id)) {
          const n = await ctx.db.asUser(viewer.id, (q) =>
            q.one<NotificationModel>(`select id, kind, title, body, link, read_at, created_at from public.notifications where id = $1`, [event.notificationId]),
          );
          if (n) yield { notificationReceived: n };
        }
      },
    },
  },
};
