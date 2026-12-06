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
  welcome_seen?: boolean;
  balance: string;
  total_sent: string;
  total_received: string;
}

/** Makes sure a wallet exists and has had this week's top-up. */
export async function wallet(q: Queryable, userId: string): Promise<{ balance: number; sent: number; received: number; welcomeSeen: boolean }> {
  const period = isoWeekPeriod(new Date());
  await q.query(`insert into public.softcash_wallets (user_id, balance, last_refill_period) values ($1, $2, $3) on conflict (user_id) do nothing`, [userId, SOFTCASH_START, period]);
  await q.query(
    `update public.softcash_wallets set balance = greatest(balance, $2), last_refill_period = $3, updated_at = now() where user_id = $1 and last_refill_period <> $3`,
    [userId, SOFTCASH_START, period],
  );
  const row = await q.one<WalletRow>(`select balance, total_sent, total_received, welcome_seen from public.softcash_wallets where user_id = $1`, [userId]);
  return { balance: Number(row!.balance), sent: Number(row!.total_sent), received: Number(row!.total_received), welcomeSeen: Boolean(row!.welcome_seen) };
}

function shape(w: { balance: number; sent: number; received: number; welcomeSeen: boolean }) {
  return {
    welcomeSeen: w.welcomeSeen,
    balance: w.balance,
    totalSent: w.sent,
    totalReceived: w.received,
    title: softCashTitle(w.balance, w.sent),
    startingAmount: SOFTCASH_START,
    minimumSend: SOFTCASH_MIN,
    dailyCapPerPerson: SOFTCASH_DAILY_CAP_PER_PERSON,
    nextRefillAt: nextRefillAt(new Date()),
  };
}

async function totals(ctx: GraphQLContext, userId: string) {
  const row = await ctx.db.asService((q) => q.one<WalletRow>(`select balance, total_sent, total_received from public.softcash_wallets where user_id = $1`, [userId]));
  return { balance: Number(row?.balance ?? SOFTCASH_START), sent: Number(row?.total_sent ?? 0), received: Number(row?.total_received ?? 0) };
}

/** Checks a person can be sent to or asked: an active member who hasn't blocked you and whom you haven't blocked. */
export async function reachable(q: Queryable, viewerId: string, otherId: string): Promise<string> {
  const target = await q.one<{ name: string }>(
    `select p.display_name as name from public.users u join public.profiles p on p.user_id = u.id where u.id = $1 and u.status = 'ACTIVE' and u.deleted_at is null`,
    [otherId],
  );
  if (!target) throw notFound("Member");
  const blocked = await q.one(`select 1 from public.blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)`, [viewerId, otherId]);
  if (blocked) throw forbidden("You can't do that with this person.");
  return target.name;
}

export function checkAmount(amount: number) {
  if (!Number.isFinite(amount) || !Number.isInteger(amount)) throw badInput("Enter a whole amount in naira.");
  if (amount < SOFTCASH_MIN) throw badInput(`The smallest amount is ${formatNaira(SOFTCASH_MIN)}.`);
  if (amount > SOFTCASH_DAILY_CAP_PER_PERSON) throw badInput(`Easy now! The most for one person is ${formatNaira(SOFTCASH_DAILY_CAP_PER_PERSON)} a day.`);
}

function cleanNote(raw: string | null | undefined): string | null {
  const note = (raw ?? "").trim() || null;
  if (note && note.length > 80) throw badInput("Keep the note under 80 characters.");
  if (note && screenText(note).verdict === "BLOCK") throw badInput("That note looks like spam.");
  return note;
}

/** Moves pretend money from one wallet to another and tells the receiver. All in the caller's transaction. */
export async function transfer(q: Queryable, from: string, to: string, amount: number, style: SoftCashStyle, note: string | null) {
  const mine = await wallet(q, from);
  await wallet(q, to);
  const today = await q.one<{ n: string }>(
    `select coalesce(sum(amount), 0) as n from public.softcash_transfers where sender_id = $1 and recipient_id = $2 and created_at > now() - interval '1 day'`,
    [from, to],
  );
  if (Number(today!.n) + amount > SOFTCASH_DAILY_CAP_PER_PERSON) {
    throw badInput(`Easy, big spender! You can send one person up to ${formatNaira(SOFTCASH_DAILY_CAP_PER_PERSON)} a day.`);
  }
  const debit = await q.one<{ balance: string }>(
    `update public.softcash_wallets set balance = balance - $2, total_sent = total_sent + $2, updated_at = now() where user_id = $1 and balance >= $2 returning balance`,
    [from, amount],
  );
  if (!debit) throw badInput(`Sapa don catch you! You only have ${formatNaira(mine.balance)}. Your wallet tops up on Monday.`);
  await q.query(`update public.softcash_wallets set balance = balance + $2, total_received = total_received + $2, updated_at = now() where user_id = $1`, [to, amount]);
  await q.query(`insert into public.softcash_transfers (sender_id, recipient_id, amount, style, note) values ($1, $2, $3, $4, $5)`, [from, to, amount, style, note]);
  const me = await q.one<{ name: string }>(`select display_name as name from public.profiles where user_id = $1`, [from]);
  await notify(q, { userId: to, kind: "SOFTCASH", title: softCashNotice(me?.name ?? "Someone", style, amount), body: note, link: "/app/softcash" });
  return wallet(q, from);
}

export const softCashResolvers: Resolvers = {
  Profile: {
    softCashReceived: async (p, _a, ctx) => (await totals(ctx, p.user_id)).received,
    softCashTitle: async (p, _a, ctx) => {
      const t = await totals(ctx, p.user_id);
      return softCashTitle(t.balance, t.sent);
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
             where sender_id = $1 or recipient_id = $1 order by created_at desc limit 100`,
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
    mySoftCashRequests: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const rows = await ctx.db.asService((q) =>
          q.query<{ id: string; requester_id: string; amount: string; note: string | null; created_at: Date }>(
            `select id, requester_id, amount, note, created_at from public.softcash_requests where target_id = $1 and status = 'PENDING' order by created_at desc limit 20`,
            [viewer.id],
          ),
        );
        const out = [];
        for (const r of rows) {
          const from = await ctx.loaders.profile.load(r.requester_id);
          if (from) out.push({ id: r.id, from, amount: Number(r.amount), note: r.note, createdAt: r.created_at });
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
          out.push({ rank: out.length + 1, profile, amount: Number(r.total), title: softCashTitle(t.balance, t.sent) });
        }
        return out;
      }),
  },
  Mutation: {
    markSoftCashWelcomeSeen: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asService((q) => q.query(`update public.softcash_wallets set welcome_seen = true where user_id = $1`, [viewer.id]));
        return true;
      }),

    sendSoftCash: (_p, { recipientId: rawRecipient, amount, style, note: rawNote }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("softcash", viewer.id);
        const recipientId = assertUuid(rawRecipient, "recipient id");
        if (recipientId === viewer.id) throw badInput("Dashing yourself? Abeg, pick someone else 😄");
        checkAmount(amount);
        const note = cleanNote(rawNote);
        const since = new Date(Date.now() - 1000);
        const result = await ctx.db.asService(async (q) => {
          await reachable(q, viewer.id, recipientId);
          return transfer(q, viewer.id, recipientId, amount, style, note);
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [recipientId], since, viewer.id);
        return shape(result);
      }),

    requestSoftCash: (_p, { targetId: rawTarget, amount, note: rawNote }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("softcash", viewer.id);
        const targetId = assertUuid(rawTarget, "member id");
        if (targetId === viewer.id) throw badInput("You can't abeg yourself 😄");
        checkAmount(amount);
        const note = cleanNote(rawNote);
        const since = new Date(Date.now() - 1000);
        await ctx.db.asService(async (q) => {
          await reachable(q, viewer.id, targetId);
          const open = await q.one(`select 1 from public.softcash_requests where requester_id = $1 and target_id = $2 and status = 'PENDING'`, [viewer.id, targetId]);
          if (open) throw badInput("You already asked them. Give them a little time to answer 😅");
          const recent = await q.one<{ n: number }>(`select count(*)::int as n from public.softcash_requests where requester_id = $1 and created_at > now() - interval '1 day'`, [viewer.id]);
          if ((recent?.n ?? 0) >= 10) throw badInput("That's a lot of begging for one day. Try again tomorrow!");
          await q.query(`insert into public.softcash_requests (requester_id, target_id, amount, note) values ($1, $2, $3, $4)`, [viewer.id, targetId, amount, note]);
          const me = await q.one<{ name: string }>(`select display_name as name from public.profiles where user_id = $1`, [viewer.id]);
          await notify(q, { userId: targetId, kind: "SOFTCASH_REQUEST", title: `${me?.name ?? "Someone"} says: abeg send ${formatNaira(amount)} 🙏`, body: note, link: "/app/softcash" });
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [targetId], since, viewer.id);
        return true;
      }),

    answerSoftCashRequest: (_p, { id, accept }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("softcash", viewer.id);
        const requestId = assertUuid(id, "request id");
        const since = new Date(Date.now() - 1000);
        let requesterId = "";
        const result = await ctx.db.asService(async (q) => {
          const req = await q.one<{ requester_id: string; amount: string; note: string | null }>(
            `select requester_id, amount, note from public.softcash_requests where id = $1 and target_id = $2 and status = 'PENDING' for update`,
            [requestId, viewer.id],
          );
          if (!req) throw notFound("Request");
          requesterId = req.requester_id;
          if (!accept) {
            await q.query(`update public.softcash_requests set status = 'DECLINED', answered_at = now() where id = $1`, [requestId]);
            return wallet(q, viewer.id);
          }
          await reachable(q, viewer.id, req.requester_id);
          const w = await transfer(q, viewer.id, req.requester_id, Number(req.amount), "DASH", req.note);
          await q.query(`update public.softcash_requests set status = 'ACCEPTED', answered_at = now() where id = $1`, [requestId]);
          return w;
        });
        if (accept) await publishNotificationsSince(ctx.db, ctx.pubsub, [requesterId], since, viewer.id);
        return shape(result);
      }),
  },
};
