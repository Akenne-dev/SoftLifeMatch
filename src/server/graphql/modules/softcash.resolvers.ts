import { isoWeekPeriod } from "@/server/domain/gifts";
import { screenText } from "@/server/domain/moderation";
import {
  formatNaira,
  nextRefillAt,
  SOFTCASH_DAILY_CAP_PER_PERSON,
  SOFTCASH_MIN,
  SOFTCASH_START,
  softCashNotice,
  softCashTitle,
  startOfWeekUtc,
  type SoftCashStyle,
} from "@/server/domain/softcash";
import { notify, publishNotificationsSince } from "@/server/services/activityLog";
import type { Queryable } from "@/server/db";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { badInput, forbidden, guard, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import { enforce } from "../rateLimit";
import { assertUuid } from "../util";

interface WalletRow {
  balance: string;
  total_sent: string;
  total_received: string;
}

/** Makes sure a wallet exists and has had this week's top-up. */
async function wallet(q: Queryable, userId: string): Promise<{ balance: number; sent: number; received: number }> {
  const period = isoWeekPeriod(new Date());
  await q.query(`insert into public.softcash_wallets (user_id, balance, last_refill_period) values ($1, $2, $3) on conflict (user_id) do nothing`, [userId, SOFTCASH_START, period]);
  await q.query(
    `update public.softcash_wallets set balance = greatest(balance, $2), last_refill_period = $3, updated_at = now() where user_id = $1 and last_refill_period <> $3`,
    [userId, SOFTCASH_START, period],
  );
  const row = await q.one<WalletRow>(`select balance, total_sent, total_received from public.softcash_wallets where user_id = $1`, [userId]);
  return { balance: Number(row!.balance), sent: Number(row!.total_sent), received: Number(row!.total_received) };
}

function shape(w: { balance: number; sent: number; received: number }) {
  return {
    balance: w.balance,
    totalSent: w.sent,
    totalReceived: w.received,
    title: softCashTitle(w.sent, w.received),
    startingAmount: SOFTCASH_START,
    minimumSend: SOFTCASH_MIN,
    dailyCapPerPerson: SOFTCASH_DAILY_CAP_PER_PERSON,
    nextRefillAt: nextRefillAt(new Date()),
  };
}

async function totals(ctx: GraphQLContext, userId: string) {
  const row = await ctx.db.asService((q) => q.one<{ total_sent: string; total_received: string }>(`select total_sent, total_received from public.softcash_wallets where user_id = $1`, [userId]));
  return { sent: Number(row?.total_sent ?? 0), received: Number(row?.total_received ?? 0) };
}

export const softCashResolvers: Resolvers = {
  Profile: {
    softCashReceived: async (p, _a, ctx) => (await totals(ctx, p.user_id)).received,
    softCashTitle: async (p, _a, ctx) => {
      const t = await totals(ctx, p.user_id);
      return softCashTitle(t.sent, t.received);
    },
  },
  Query: {
    mySoftCash: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        return shape(await ctx.db.asService((q) => wallet(q, viewer.id)));
      }),
    mySoftCashHistory: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const rows = await ctx.db.asService((q) =>
          q.query<{ id: string; sender_id: string; recipient_id: string; amount: string; style: SoftCashStyle; note: string | null; created_at: Date }>(
            `select id, sender_id, recipient_id, amount, style, note, created_at from public.softcash_transfers
             where sender_id = $1 or recipient_id = $1 order by created_at desc limit 40`,
            [viewer.id],
          ),
        );
        const out = [];
        for (const r of rows) {
          const mine = r.sender_id === viewer.id;
          const counterpart = await ctx.loaders.profile.load(mine ? r.recipient_id : r.sender_id);
          if (!counterpart) continue;
          out.push({ id: r.id, direction: mine ? "SENT" : "RECEIVED", counterpart, amount: Number(r.amount), style: r.style, note: r.note, createdAt: r.created_at });
        }
        return out;
      }),
    softCashLeaderboard: (_p, { board }, ctx) =>
      guard(async () => {
        requireViewer(ctx);
        const col = board === "GENEROUS" ? "sender_id" : "recipient_id";
        const rows = await ctx.db.asService((q) =>
          q.query<{ user_id: string; total: string }>(
            `select t.${col} as user_id, sum(t.amount) as total
             from public.softcash_transfers t join public.users u on u.id = t.${col}
             where t.created_at >= $1 and u.status = 'ACTIVE' and u.deleted_at is null
             group by t.${col} order by total desc limit 10`,
            [startOfWeekUtc(new Date())],
          ),
        );
        const out = [];
        for (const r of rows) {
          const profile = await ctx.loaders.profile.load(r.user_id);
          if (!profile) continue;
          const t = await totals(ctx, r.user_id);
          out.push({ rank: out.length + 1, profile, amount: Number(r.total), title: softCashTitle(t.sent, t.received) });
        }
        return out;
      }),
  },
  Mutation: {
    sendSoftCash: (_p, { recipientId: rawRecipient, amount, style, note: rawNote }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("softcash", viewer.id);
        const recipientId = assertUuid(rawRecipient, "recipient id");
        if (recipientId === viewer.id) throw badInput("Dashing yourself? Abeg, pick someone else 😄");
        if (!Number.isFinite(amount) || !Number.isInteger(amount)) throw badInput("Enter a whole amount in naira.");
        if (amount < SOFTCASH_MIN) throw badInput(`The smallest dash is ${formatNaira(SOFTCASH_MIN)}.`);
        if (amount > 1_000_000_000_000) throw badInput("That's too much even for pretend money.");
        const note = (rawNote ?? "").trim() || null;
        if (note && note.length > 80) throw badInput("Keep the note under 80 characters.");
        if (note && screenText(note).verdict === "BLOCK") throw badInput("That note looks like spam.");

        const since = new Date(Date.now() - 1000);
        const result = await ctx.db.asService(async (q) => {
          const target = await q.one<{ name: string }>(
            `select p.display_name as name from public.users u join public.profiles p on p.user_id = u.id
             where u.id = $1 and u.status = 'ACTIVE' and u.deleted_at is null`,
            [recipientId],
          );
          if (!target) throw notFound("Member");
          const blocked = await q.one(
            `select 1 from public.blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)`,
            [viewer.id, recipientId],
          );
          if (blocked) throw forbidden("You can't send SoftCash to this person.");

          const mine = await wallet(q, viewer.id);
          await wallet(q, recipientId);
          const today = await q.one<{ n: string }>(
            `select coalesce(sum(amount), 0) as n from public.softcash_transfers where sender_id = $1 and recipient_id = $2 and created_at > now() - interval '1 day'`,
            [viewer.id, recipientId],
          );
          if (Number(today!.n) + amount > SOFTCASH_DAILY_CAP_PER_PERSON) {
            throw badInput(`Easy, big spender! You can send one person up to ${formatNaira(SOFTCASH_DAILY_CAP_PER_PERSON)} a day.`);
          }
          const debit = await q.one<{ balance: string }>(
            `update public.softcash_wallets set balance = balance - $2, total_sent = total_sent + $2, updated_at = now()
             where user_id = $1 and balance >= $2 returning balance`,
            [viewer.id, amount],
          );
          if (!debit) throw badInput(`Sapa don catch you! You only have ${formatNaira(mine.balance)}. Your wallet tops up on Monday.`);
          await q.query(`update public.softcash_wallets set balance = balance + $2, total_received = total_received + $2, updated_at = now() where user_id = $1`, [recipientId, amount]);
          await q.query(`insert into public.softcash_transfers (sender_id, recipient_id, amount, style, note) values ($1, $2, $3, $4, $5)`, [viewer.id, recipientId, amount, style, note]);
          const me = await q.one<{ name: string }>(`select display_name as name from public.profiles where user_id = $1`, [viewer.id]);
          await notify(q, { userId: recipientId, kind: "SOFTCASH", title: softCashNotice(me?.name ?? "Someone", style, amount), body: note, link: "/app/softcash" });
          return wallet(q, viewer.id);
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [recipientId], since, viewer.id);
        return shape(result);
      }),
  },
};
