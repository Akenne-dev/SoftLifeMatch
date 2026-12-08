import { randomInt, randomUUID } from "node:crypto";
import { MOODS, SHOP_ITEMS, spotsFor } from "@/content/dateSpots";
import { goldenStatus, OWAMBE_BONUS, owambeStatus, owambeWeek } from "@/server/domain/events";
import { formatKobo } from "@/server/domain/gifts";
import { screenText } from "@/server/domain/moderation";
import { formatNaira, SOFTCASH_DAILY_CAP_PER_PERSON, SOFTCASH_MIN, softCashTitle } from "@/server/domain/softcash";
import { audit, notify, publishNotificationsSince } from "@/server/services/activityLog";
import { initializePaystackTransaction } from "@/server/services/payments";
import { activeMatchBetween } from "@/server/services/engagement";
import { confirmUpload, deleteMedia, mediaUrl } from "@/server/services/storage";
import type { Queryable } from "@/server/db";
import { requireOnboarded, requireViewer, type GraphQLContext } from "../context";
import { badInput, forbidden, guard, notConfigured, notFound } from "../errors";
import type { Resolvers } from "../generated/resolvers-types";
import { enforce } from "../rateLimit";
import { assertUuid } from "../util";
import { transfer, wallet } from "./softcash.resolvers";

const DAY = 86_400_000;
const GAME_PRIZE_RIGHT = 3_000_000;
const GAME_PRIZE_FOOLED = 1_000_000;

async function nameOf(q: Queryable, id: string): Promise<string> {
  return (await q.one<{ n: string }>(`select display_name as n from public.profiles where user_id = $1`, [id]))?.n ?? "Someone";
}

async function credit(q: Queryable, userId: string, amount: number) {
  await wallet(q, userId);
  await q.query(`update public.softcash_wallets set balance = balance + $2, updated_at = now() where user_id = $1`, [userId, amount]);
}

/** A member of this chat? Returns the other member for a one-to-one chat. */
async function chatMembers(q: Queryable, conversationId: string): Promise<{ kind: string; members: string[] }> {
  const c = await q.one<{ kind: string }>(`select kind from public.conversations where id = $1`, [conversationId]);
  if (!c) throw notFound("Conversation");
  const rows = await q.query<{ user_id: string }>(`select user_id from public.conversation_members where conversation_id = $1 and left_at is null`, [conversationId]);
  return { kind: c.kind, members: rows.map((r) => r.user_id) };
}

interface GameRow {
  id: string;
  conversation_id: string;
  author_id: string;
  statements: string[];
  lie_index: number;
  guess: number | null;
  guessed_right: boolean | null;
  answered_at: Date | null;
}

async function gameView(q: Queryable, g: GameRow, viewerId: string) {
  const done = Boolean(g.answered_at);
  const mine = g.author_id === viewerId;
  return {
    id: g.id,
    authorName: await nameOf(q, g.author_id),
    authorIsMe: mine,
    statements: g.statements,
    done,
    lieIndex: mine || done ? g.lie_index : null,
    myGuess: !mine ? g.guess : null,
    guessedRight: done ? g.guessed_right : null,
  };
}

interface BetRow {
  id: string;
  match_id: string;
  proposer_id: string;
  amount: string;
  status: string;
  loser_id: string | null;
}

function betView(b: BetRow, viewerId: string) {
  return { id: b.id, matchId: b.match_id, amount: Number(b.amount), status: b.status, proposedByMe: b.proposer_id === viewerId, iPaid: b.status === "ACCEPTED" ? b.loser_id === viewerId : null };
}

export const extrasResolvers: Resolvers = {
  Profile: {
    vouches: async (p, _a, ctx) => {
      const rows = await ctx.db.asService((q) =>
        q.query<{ id: string; author_id: string; body: string; created_at: Date }>(`select id, author_id, body, created_at from public.vouches where subject_id = $1 order by created_at desc limit 20`, [p.user_id]),
      );
      const out = [];
      for (const r of rows) {
        const author = await ctx.loaders.profile.load(r.author_id);
        if (author) out.push({ id: r.id, body: r.body, author, createdAt: r.created_at });
      }
      return out;
    },
    vouchCount: async (p, _a, ctx) => (await ctx.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.vouches where subject_id = $1`, [p.user_id])))?.n ?? 0,
    mood: async (p, _a, ctx) => {
      const x = await ctx.loaders.profileExtras.load(p.user_id);
      return x.mood && x.mood_set_at && Date.now() - new Date(x.mood_set_at).getTime() < DAY ? x.mood : null;
    },
    frame: async (p, _a, ctx) => (await ctx.loaders.profileExtras.load(p.user_id)).frame,
    voiceIntroUrl: async (p, _a, ctx) => mediaUrl((await ctx.loaders.profileExtras.load(p.user_id)).voice),
    coverUrl: async (p, _a, ctx) => mediaUrl((await ctx.loaders.profileExtras.load(p.user_id)).cover),
  },

  Conversation: {
    slowReveal: async (c, _a, ctx) => {
      if (!c.match_id) return false;
      return (await ctx.db.asService((q) => q.one<{ s: boolean }>(`select slow_reveal as s from public.matches where id = $1`, [c.match_id])))?.s ?? false;
    },
    revealProgress: async (c, _a, ctx) => {
      const n = (await ctx.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.messages where conversation_id = $1 and kind in ('TEXT', 'VOICE', 'IMAGE') and deleted_at is null`, [c.id])))?.n ?? 0;
      return Math.min(1, n / 30);
    },
    twoTruths: async (c, _a, ctx) => {
      const viewer = ctx.viewer;
      if (!viewer || c.kind !== "MATCH") return null;
      return ctx.db.asService(async (q) => {
        // The open game, or the one that was just played.
        const g = await q.one<GameRow>(`select * from public.two_truths where conversation_id = $1 order by (answered_at is null) desc, created_at desc limit 1`, [c.id]);
        if (!g) return null;
        if (g.answered_at && Date.now() - new Date(g.answered_at).getTime() > 6 * 3_600_000) return null;
        return gameView(q, g, viewer.id);
      });
    },
  },

  Query: {
    owambe: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const now = new Date();
        const s = owambeStatus(now);
        const claimed = (await ctx.db.asService((q) => q.one<{ p: string | null }>(`select owambe_claimed_period as p from public.softcash_wallets where user_id = $1`, [viewer.id])))?.p;
        return { live: s.live, startsAt: s.startsAt, endsAt: s.endsAt, bonusAmount: OWAMBE_BONUS, canClaimBonus: s.live && claimed !== owambeWeek(now) };
      }),
    goldenHour: () => goldenStatus(new Date()),
    shopItems: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const [owned, profile] = await ctx.db.asService(async (q) => [
          await q.query<{ item_key: string }>(`select item_key from public.softcash_purchases where user_id = $1`, [viewer.id]),
          await q.one<{ frame: string | null }>(`select frame from public.profiles where user_id = $1`, [viewer.id]),
        ] as const);
        const have = new Set(owned.map((o) => o.item_key));
        return SHOP_ITEMS.map((i) => ({
          key: i.key,
          name: i.name,
          description: i.description,
          priceKobo: i.priceKobo,
          priceLabel: formatKobo(i.priceKobo, "NGN"),
          purchasable: ctx.env.paymentsConfigured,
          owned: have.has(i.key),
          equipped: profile?.frame === i.key,
        }));
      }),
    weeklyWrapped: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const since = new Date(Date.now() - 7 * DAY).toISOString();
        return ctx.db.asService(async (q) => {
          const one = async (sql: string) => (await q.one<{ n: string }>(sql, [viewer.id, since]))?.n ?? "0";
          const likes = Number(await one(`select (select count(*) from public.likes where to_user = $1 and created_at > $2) + (select count(*) from public.profile_likes where profile_id = $1 and created_at > $2) as n`));
          const matches = Number(await one(`select count(*) as n from public.matches where (user_a = $1 or user_b = $1) and created_at > $2`));
          const messages = Number(await one(`select count(*) as n from public.messages where sender_id = $1 and kind = 'TEXT' and created_at > $2`));
          const vibes = Number(await one(`select count(*) as n from public.vibe_answers where user_id = $1 and created_at > $2`));
          const gifts = Number(await one(`select count(*) as n from public.gift_transactions where recipient_id = $1 and created_at > $2`));
          const out = Number(await one(`select coalesce(sum(amount), 0) as n from public.softcash_transfers where sender_id = $1 and created_at > $2`));
          const inn = Number(await one(`select coalesce(sum(amount), 0) as n from public.softcash_transfers where recipient_id = $1 and created_at > $2`));
          const streak = (await q.one<{ n: number }>(`select coalesce(max(current_count), 0)::int as n from public.streaks where user_id = $1 and kind = 'VIBE_CHECK'`, [viewer.id]))?.n ?? 0;
          const w = await wallet(q, viewer.id);
          return {
            name: await nameOf(q, viewer.id),
            streak,
            likesReceived: likes,
            matchesMade: matches,
            messagesSent: messages,
            vibeAnswers: vibes,
            giftsReceived: gifts,
            dashedOut: out,
            dashedIn: inn,
            title: softCashTitle(w.balance, w.sent),
          };
        });
      }),
    dateSpots: async (_p, { city }, ctx) => {
      requireViewer(ctx);
      return spotsFor(city);
    },
    dateBet: (_p, { matchId }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const b = await ctx.db.asService((q) =>
          q.one<BetRow>(
            `select b.id, b.match_id, b.proposer_id, b.amount, b.status, b.loser_id from public.date_bets b
             where b.match_id = $1 and (b.proposer_id = $2 or b.other_id = $2) order by (b.status = 'PENDING') desc, b.created_at desc limit 1`,
            [assertUuid(matchId, "match id"), viewer.id],
          ),
        );
        if (!b || (b.status !== "PENDING" && b.status !== "ACCEPTED")) return null;
        return betView(b, viewer.id);
      }),
  },

  Mutation: {
    claimOwambeBonus: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("softcash", viewer.id);
        const now = new Date();
        if (!owambeStatus(now).live) throw badInput("Owambe Hour isn't on right now. It runs every Saturday from 8pm to 9pm!");
        return ctx.db.asService(async (q) => {
          await wallet(q, viewer.id);
          const row = await q.one<{ balance: string }>(
            `update public.softcash_wallets set balance = balance + $2, owambe_claimed_period = $3, updated_at = now()
             where user_id = $1 and owambe_claimed_period is distinct from $3 returning balance`,
            [viewer.id, OWAMBE_BONUS, owambeWeek(now)],
          );
          if (!row) throw badInput("You already claimed this week's Owambe bonus. See you next Saturday! 🎉");
          return Number(row.balance);
        });
      }),

    writeVouch: (_p, { subjectId: rawSubject, body: rawBody }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("comment", viewer.id);
        const subjectId = assertUuid(rawSubject, "member id");
        if (subjectId === viewer.id) throw badInput("You can't vouch for yourself 😄");
        const body = rawBody.trim().replace(/\s+/g, " ");
        if (body.length < 3 || body.length > 140) throw badInput("Write 3 to 140 characters.");
        if (screenText(body).verdict !== "ALLOW") throw badInput("That vouch looks like spam or has a link or contact details. Keep it personal.");
        const since = new Date(Date.now() - 1000);
        const result = await ctx.db.asService(async (q) => {
          const match = await activeMatchBetween(q, viewer.id, subjectId);
          if (!match) throw forbidden("You can vouch for people you're connected with (dating or friends).");
          const id = await q.one<{ id: string }>(
            `insert into public.vouches (author_id, subject_id, body) values ($1, $2, $3)
             on conflict (author_id, subject_id) do update set body = excluded.body returning id`,
            [viewer.id, subjectId, body],
          );
          await notify(q, { userId: subjectId, kind: "VOUCH", title: `${await nameOf(q, viewer.id)} vouched for you ⭐`, body, link: `/app/profile/${subjectId}` });
          return id!.id;
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [subjectId], since, viewer.id);
        const author = await ctx.loaders.profile.load(viewer.id);
        return { id: result, body, author: author!, createdAt: new Date() };
      }),

    removeVouch: (_p, { id }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const gone = await ctx.db.asService((q) =>
          q.one(`delete from public.vouches where id = $1 and (author_id = $2 or subject_id = $2) returning id`, [assertUuid(id, "vouch id"), viewer.id]),
        );
        return Boolean(gone);
      }),

    setMood: (_p, { mood }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        if (mood && !(MOODS as readonly string[]).includes(mood)) throw badInput("Pick one of the moods.");
        await ctx.db.asService((q) => q.query(`update public.profiles set mood = $2, mood_set_at = case when $2::text is null then null else now() end where user_id = $1`, [viewer.id, mood ?? null]));
        return mood ?? null;
      }),

    buyShopItem: (_p, { key }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("checkout", viewer.id);
        const item = SHOP_ITEMS.find((i) => i.key === key);
        if (!item) throw notFound("Item");
        const own = await ctx.db.asService((q) => q.one(`select 1 from public.softcash_purchases where user_id = $1 and item_key = $2`, [viewer.id, item.key]));
        if (own) throw badInput("You already own this one.");
        if (!ctx.env.paymentsConfigured) throw notConfigured("paystack", "Payments aren't switched on yet, so frames can't be bought right now.");
        const reference = `slm_${randomUUID().replace(/-/g, "")}`;
        await ctx.db.asService(async (q) => {
          await q.query(`insert into public.payments (user_id, item_key, reference, amount_kobo, currency) values ($1, $2, $3, $4, 'NGN')`, [viewer.id, item.key, reference, item.priceKobo]);
          await audit(q, { actorId: viewer.id, action: "billing.checkout_created", targetType: "payment", targetId: reference, metadata: { item: item.key } });
        });
        // Nothing is unlocked here: only a verified payment does that (webhook or verifyPayment).
        return initializePaystackTransaction({ email: viewer.email, amountKobo: item.priceKobo, reference, returnPath: "/app/softcash", metadata: { userId: viewer.id, itemKey: item.key } });
      }),

    equipShopItem: (_p, { key }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        await ctx.db.asService(async (q) => {
          if (key) {
            const own = await q.one(`select 1 from public.softcash_purchases where user_id = $1 and item_key = $2`, [viewer.id, key]);
            if (!own) throw forbidden("Buy it first.");
          }
          await q.query(`update public.profiles set frame = $2 where user_id = $1`, [viewer.id, key ?? null]);
        });
        return true;
      }),

    setSlowReveal: (_p, { matchId, enabled }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const done = await ctx.db.asService((q) =>
          q.one(`update public.matches set slow_reveal = $3 where id = $1 and ended_at is null and (user_a = $2 or user_b = $2) returning id`, [assertUuid(matchId, "match id"), viewer.id, enabled]),
        );
        if (!done) throw notFound("Connection");
        return enabled;
      }),

    saveVoiceIntro: (_p, { uploadToken }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const { path } = await confirmUpload(uploadToken, viewer.id, ["VOICE_INTRO"]);
        const old = await ctx.db.asService(async (q) => {
          const prev = await q.one<{ p: string | null }>(`select voice_intro_path as p from public.profiles where user_id = $1`, [viewer.id]);
          await q.query(`update public.profiles set voice_intro_path = $2 where user_id = $1`, [viewer.id, path]);
          return prev?.p ?? null;
        });
        if (old) void deleteMedia([old]).catch(() => undefined);
        return (await mediaUrl(path))!;
      }),

    saveCoverPhoto: (_p, { uploadToken }, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const { path } = await confirmUpload(uploadToken, viewer.id, ["COVER_PHOTO"]);
        const old = await ctx.db.asService(async (q) => {
          const prev = await q.one<{ p: string | null }>(`select cover_path as p from public.profiles where user_id = $1`, [viewer.id]);
          await q.query(`update public.profiles set cover_path = $2 where user_id = $1`, [viewer.id, path]);
          return prev?.p ?? null;
        });
        if (old) void deleteMedia([old]).catch(() => undefined);
        return (await mediaUrl(path))!;
      }),

    removeCoverPhoto: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const old = await ctx.db.asService(async (q) => {
          const prev = await q.one<{ p: string | null }>(`select cover_path as p from public.profiles where user_id = $1`, [viewer.id]);
          await q.query(`update public.profiles set cover_path = null where user_id = $1`, [viewer.id]);
          return prev?.p ?? null;
        });
        if (old) void deleteMedia([old]).catch(() => undefined);
        return true;
      }),

    removeVoiceIntro: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireViewer(ctx);
        const old = await ctx.db.asService(async (q) => {
          const prev = await q.one<{ p: string | null }>(`select voice_intro_path as p from public.profiles where user_id = $1`, [viewer.id]);
          await q.query(`update public.profiles set voice_intro_path = null where user_id = $1`, [viewer.id]);
          return prev?.p ?? null;
        });
        if (old) void deleteMedia([old]).catch(() => undefined);
        return true;
      }),

    proposeDateBet: (_p, { matchId, amount }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("softcash", viewer.id);
        if (!Number.isInteger(amount) || amount < SOFTCASH_MIN || amount > SOFTCASH_DAILY_CAP_PER_PERSON) throw badInput(`Pick a whole amount from ${formatNaira(SOFTCASH_MIN)} to ${formatNaira(SOFTCASH_DAILY_CAP_PER_PERSON)}.`);
        const since = new Date(Date.now() - 1000);
        let otherId = "";
        const bet = await ctx.db.asService(async (q) => {
          const m = await q.one<{ user_a: string; user_b: string }>(`select user_a, user_b from public.matches where id = $1 and ended_at is null and (user_a = $2 or user_b = $2)`, [assertUuid(matchId, "match id"), viewer.id]);
          if (!m) throw notFound("Connection");
          otherId = m.user_a === viewer.id ? m.user_b : m.user_a;
          const open = await q.one(`select 1 from public.date_bets where match_id = $1 and status = 'PENDING'`, [matchId]);
          if (open) throw badInput("There's already a bill roulette waiting for an answer.");
          const row = await q.one<BetRow>(`insert into public.date_bets (match_id, proposer_id, other_id, amount) values ($1, $2, $3, $4) returning id, match_id, proposer_id, amount, status, loser_id`, [matchId, viewer.id, otherId, amount]);
          await notify(q, { userId: otherId, kind: "BILL_ROULETTE", title: `${await nameOf(q, viewer.id)} wants to play bill roulette 🎲`, body: `Loser pays ${formatNaira(amount)} SoftCash. Up for it?`, link: `/app/matches/${matchId}` });
          return row!;
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [otherId], since, viewer.id);
        return betView(bet, viewer.id);
      }),

    answerDateBet: (_p, { id, accept }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("softcash", viewer.id);
        const since = new Date(Date.now() - 1000);
        let proposerId = "";
        const bet = await ctx.db.asService(async (q) => {
          const b = await q.one<BetRow & { other_id: string }>(
            `select id, match_id, proposer_id, other_id, amount, status, loser_id from public.date_bets where id = $1 and other_id = $2 and status = 'PENDING' for update`,
            [assertUuid(id, "bet id"), viewer.id],
          );
          if (!b) throw notFound("Bill roulette");
          proposerId = b.proposer_id;
          if (!accept) {
            const row = await q.one<BetRow>(`update public.date_bets set status = 'DECLINED', answered_at = now() where id = $1 returning id, match_id, proposer_id, amount, status, loser_id`, [id]);
            return row!;
          }
          // Chance decides. The loser pays the winner, right now.
          const loser = randomInt(2) === 0 ? b.proposer_id : b.other_id;
          const winner = loser === b.proposer_id ? b.other_id : b.proposer_id;
          await transfer(q, loser, winner, Number(b.amount), "SPRAY", "Bill roulette 🎲");
          const row = await q.one<BetRow>(`update public.date_bets set status = 'ACCEPTED', loser_id = $2, answered_at = now() where id = $1 returning id, match_id, proposer_id, amount, status, loser_id`, [id, loser]);
          await notify(q, { userId: b.proposer_id, kind: "BILL_ROULETTE", title: loser === b.proposer_id ? "You lost the bill roulette 😅" : "You won the bill roulette! 🎉", body: `${formatNaira(Number(b.amount))} SoftCash ${loser === b.proposer_id ? "paid" : "received"}.`, link: `/app/matches/${b.match_id}` });
          return row!;
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [proposerId], since, viewer.id);
        return betView(bet, viewer.id);
      }),

    startTwoTruths: (_p, { conversationId, statements, lieIndex }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("comment", viewer.id);
        if (statements.length !== 3 || lieIndex < 0 || lieIndex > 2) throw badInput("Write three statements and pick which one is the lie.");
        const clean = statements.map((s) => s.trim().replace(/\s+/g, " "));
        if (clean.some((s) => s.length < 3 || s.length > 100)) throw badInput("Each statement needs 3 to 100 characters.");
        if (clean.some((s) => screenText(s).verdict !== "ALLOW")) throw badInput("Keep the statements personal, with no links or contact details.");
        const since = new Date(Date.now() - 1000);
        let otherId = "";
        const game = await ctx.db.asService(async (q) => {
          const { kind, members } = await chatMembers(q, assertUuid(conversationId, "conversation id"));
          if (kind !== "MATCH" || !members.includes(viewer.id) || members.length !== 2) throw forbidden("This game is for two people in a chat.");
          otherId = members.find((m) => m !== viewer.id)!;
          const open = await q.one(`select 1 from public.two_truths where conversation_id = $1 and answered_at is null`, [conversationId]);
          if (open) throw badInput("There's already a game waiting for a guess.");
          const g = await q.one<GameRow>(`insert into public.two_truths (conversation_id, author_id, statements, lie_index) values ($1, $2, $3, $4) returning *`, [conversationId, viewer.id, clean, lieIndex]);
          await notify(q, { userId: otherId, kind: "GAME", title: `${await nameOf(q, viewer.id)} sent you Two Truths and a Lie 🕵️`, body: `Guess the lie and win ${formatNaira(GAME_PRIZE_RIGHT)} SoftCash!`, link: `/app/messages/${conversationId}` });
          return gameView(q, g!, viewer.id);
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [otherId], since, viewer.id);
        return game;
      }),

    guessTwoTruths: (_p, { id, guess }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("comment", viewer.id);
        if (guess < 0 || guess > 2) throw badInput("Pick one of the three.");
        const since = new Date(Date.now() - 1000);
        let authorId = "";
        const game = await ctx.db.asService(async (q) => {
          const g = await q.one<GameRow>(`select * from public.two_truths where id = $1 and answered_at is null for update`, [assertUuid(id, "game id")]);
          if (!g) throw notFound("Game");
          const { members } = await chatMembers(q, g.conversation_id);
          if (!members.includes(viewer.id) || g.author_id === viewer.id) throw forbidden("Only the other person can guess.");
          authorId = g.author_id;
          const right = guess === g.lie_index;
          const done = await q.one<GameRow>(`update public.two_truths set guess = $2, guessed_right = $3, answered_at = now() where id = $1 returning *`, [id, guess, right]);
          await credit(q, right ? viewer.id : g.author_id, right ? GAME_PRIZE_RIGHT : GAME_PRIZE_FOOLED);
          const guesser = await nameOf(q, viewer.id);
          await notify(q, {
            userId: g.author_id,
            kind: "GAME",
            title: right ? `${guesser} spotted your lie 👀` : `${guesser} fell for it! 😈`,
            body: right ? `They won ${formatNaira(GAME_PRIZE_RIGHT)} SoftCash.` : `You won ${formatNaira(GAME_PRIZE_FOOLED)} SoftCash for fooling them.`,
            link: `/app/messages/${g.conversation_id}`,
          });
          return gameView(q, done!, viewer.id);
        });
        await publishNotificationsSince(ctx.db, ctx.pubsub, [authorId], since, viewer.id);
        return game;
      }),
  },
};

export type { GraphQLContext };
