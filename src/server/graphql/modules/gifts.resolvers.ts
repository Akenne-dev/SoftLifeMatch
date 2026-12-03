import { giftMessageSchema } from "@/lib/validation";
import { formatKobo, giftAudience, giftFitsConnection, isoWeekPeriod, nextWeeklyClaimAt } from "@/server/domain/gifts";
import { screenText } from "@/server/domain/moderation";
import { publishNotificationsSince } from "@/server/services/activityLog";
import { activeMatchBetween, recordMilestone } from "@/server/services/engagement";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { badInput, forbidden, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import type { GiftModel, GiftTransactionModel } from "../models";
import { assertUuid, clampFirst, decodeCursor, paginate, parseInput } from "../util";

const GIFT_COLUMNS = `id, slug, name, description, category, is_premium, price_kobo, romantic, icon, tone, animation, weekly_allowance, active`;
const TX_COLUMNS = `id, sender_id, recipient_id, gift_id, message, show_on_profile, created_at`;

async function inventory(ctx: GraphQLContext, userId: string) {
  const stock = await ctx.db.asUser(userId, async (q) => {
    const items = await q.query<GiftModel & { quantity: number }>(
      `select g.id, g.slug, g.name, g.description, g.category, g.is_premium, g.price_kobo, g.romantic, g.icon, g.tone, g.animation,
              g.weekly_allowance, g.active, i.quantity
       from public.gift_inventory i join public.gifts g on g.id = i.gift_id
       where i.user_id = $1 and i.quantity > 0 order by g.position`,
      [userId],
    );
    const claimed = await q.one(`select 1 from public.gift_allowance_claims where user_id = $1 and period = $2`, [userId, isoWeekPeriod(new Date())]);
    const total = await q.one<{ n: number }>(`select coalesce(sum(weekly_allowance), 0)::int as n from public.gifts where active and not is_premium`);
    return {
      items: items.map(({ quantity, ...gift }) => ({ gift, quantity })),
      canClaimWeekly: !claimed,
      nextClaimAt: claimed ? nextWeeklyClaimAt(new Date()) : new Date(),
      weeklyAllowanceTotal: total?.n ?? 0,
    };
  });
  const rows = await ctx.db.asUser(userId, (q) =>
    q.query<GiftModel & { received: number }>(
      `select g.id, g.slug, g.name, g.description, g.category, g.is_premium, g.price_kobo, g.romantic, g.icon, g.tone, g.animation,
              g.weekly_allowance, g.active, count(*)::int as received
       from public.gift_transactions t join public.gifts g on g.id = t.gift_id
       where t.recipient_id = $1 group by g.id order by received desc, g.position`,
      [userId],
    ),
  );
  return { ...stock, received: rows.map(({ received, ...gift }) => ({ gift, count: received })) };
}

export const giftResolvers: Resolvers = {
  Gift: {
    audience: (g) => giftAudience(g),
    isPremium: (g) => g.is_premium,
    priceKobo: (g) => g.price_kobo,
    priceLabel: (g) => (g.price_kobo ? formatKobo(g.price_kobo) : null),
    weeklyAllowance: (g) => g.weekly_allowance,
    // Premium gifts come with a paid plan: they only show up in your collection after a verified payment.
    available: (g) => g.active,
    availabilityNote: (g) => (!g.active ? "Coming soon with partner venues." : g.is_premium ? "Comes with the Plus and Premium plans." : null),
  },

  GiftTransaction: {
    gift: async (t, _a, ctx) => {
      const g = await ctx.loaders.gift.load(t.gift_id);
      if (!g) throw notFound("Gift");
      return g;
    },
    direction: (t, _a, ctx) => (t.sender_id === ctx.viewer?.id ? "SENT" : "RECEIVED"),
    counterpart: (t, _a, ctx) => ctx.loaders.profile.load(t.sender_id === ctx.viewer?.id ? t.recipient_id : t.sender_id),
    showOnProfile: (t) => t.show_on_profile,
    createdAt: (t) => t.created_at,
  },

  Query: {
    giftCatalogue: (_p, _a, ctx) => ctx.db.asService((q) => q.query<GiftModel>(`select ${GIFT_COLUMNS} from public.gifts where active or is_premium order by position`)),
    myGiftInventory: (_p, _a, ctx) => guard(() => inventory(ctx, requireViewer(ctx).id)),
    giftHistory: (_p, { direction, first, after }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const n = clampFirst(first, 20);
        const cursor = decodeCursor(after);
        const rows = await ctx.db.asUser(viewer.id, (q) =>
          q.query<GiftTransactionModel & { created_at: Date }>(
            `select ${TX_COLUMNS} from public.gift_transactions
             where (($1::text is null and (sender_id = auth.uid() or recipient_id = auth.uid()))
                    or ($1 = 'SENT' and sender_id = auth.uid()) or ($1 = 'RECEIVED' and recipient_id = auth.uid()))
               and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3::uuid))
             order by created_at desc, id desc limit $4`,
            [direction ?? null, cursor?.createdAt ?? null, cursor?.id ?? null, n + 1],
          ),
        );
        return paginate(rows, n);
      }),
  },

  Mutation: {
    claimWeeklyGifts: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asUser(viewer.id, (q) => q.query(`select public.claim_weekly_gift_allowance()`));
        return inventory(ctx, viewer.id);
      }),

    sendGift: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const recipientId = assertUuid(input.recipientId, "recipient id");
        const giftId = assertUuid(input.giftId, "gift id");
        if (!/^[A-Za-z0-9_-]{8,64}$/.test(input.idempotencyKey)) throw badInput("Invalid idempotency key.");
        const message = parseInput(giftMessageSchema, input.message) || null;
        if (message && screenText(message).verdict === "BLOCK") throw badInput("That note looks like spam.");
        // Friends send friendly gifts and dating partners send romantic ones; everyday gifts suit both.
        const gift = await ctx.loaders.gift.load(giftId);
        const connection = gift ? await ctx.db.asService((q) => activeMatchBetween(q, viewer.id, recipientId)) : null;
        const mode = connection?.mode === "DATING" || connection?.mode === "FRIENDSHIP" ? connection.mode : null;
        if (gift && !giftFitsConnection(giftAudience(gift), mode)) {
          throw forbidden(mode === "DATING" ? "That gift is for friends. Choose a romantic or everyday gift for someone you're dating." : "That gift is for people you're dating. Choose a friendly or everyday gift for a friend.");
        }
        const since = new Date(Date.now() - 1000);
        const txId = await ctx.db.asUser(viewer.id, async (q) =>
          (await q.one<{ id: string }>(`select public.send_gift($1, $2, $3, $4) as id`, [recipientId, giftId, message, input.idempotencyKey]))!.id,
        );
        const conversationId = await ctx.db.asService(async (q) => {
          const match = await activeMatchBetween(q, viewer.id, recipientId);
          if (match) await recordMilestone(q, match.id, "FIRST_GIFT");
          return (await q.one<{ conversation_id: string; id: string }>(`select conversation_id, id from public.messages where gift_transaction_id = $1`, [txId])) ?? null;
        });
        if (conversationId) {
          for (const u of [viewer.id, recipientId]) ctx.pubsub.publish("MESSAGE", u, { messageId: conversationId.id, conversationId: conversationId.conversation_id });
        }
        await publishNotificationsSince(ctx.db, ctx.pubsub, [recipientId], since);
        const tx = await ctx.db.asUser(viewer.id, (q) => q.one<GiftTransactionModel>(`select ${TX_COLUMNS} from public.gift_transactions where id = $1`, [txId]));
        return tx!;
      }),

    receiveGift: (_p, { transactionId, showOnProfile }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const tx = await ctx.db.asUser(viewer.id, (q) =>
          q.one<GiftTransactionModel>(`update public.gift_transactions set show_on_profile = $2 where id = $1 and recipient_id = auth.uid() returning ${TX_COLUMNS}`, [
            assertUuid(transactionId, "gift id"),
            showOnProfile,
          ]),
        );
        if (!tx) throw notFound("That gift");
        return tx;
      }),
  },
};
