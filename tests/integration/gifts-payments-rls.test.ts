import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { processPaystackEvent } from "@/server/services/billing";
import { verifyPaystackSignature } from "@/server/services/payments";
import { createTestApp, registerAndOnboard, type TestApp } from "../helpers/app";

const LIKE = `mutation($input: SendLikeInput!) { sendLike(input: $input) { match { id conversationId } } }`;
const SEND_GIFT = `mutation($input: SendGiftInput!) { sendGift(input: $input) { id gift { slug } } }`;

async function giftId(app: TestApp, slug: string): Promise<string> {
  return (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.gifts where slug = $1`, [slug])))!.id;
}

async function quantity(app: TestApp, userId: string, slug: string): Promise<number> {
  const r = await app.db.asService((q) =>
    q.one<{ quantity: number }>(`select i.quantity from public.gift_inventory i join public.gifts g on g.id = i.gift_id where i.user_id = $1 and g.slug = $2`, [userId, slug]),
  );
  return r?.quantity ?? 0;
}

async function matched(app: TestApp, mode: "DATING" | "FRIENDSHIP") {
  const a = await registerAndOnboard(app, { name: "Giver" });
  const b = await registerAndOnboard(app, { name: "Receiver" });
  await a.client.ok(LIKE, { input: { profileId: b.id, mode } });
  await b.client.ok(LIKE, { input: { profileId: a.id, mode } });
  return { a, b };
}

describe("virtual gifts: transaction-safe free economy", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("grants the weekly allowance once per week", async () => {
    const { a } = await matched(app, "DATING");
    const first = await a.client.ok<{ claimWeeklyGifts: { canClaimWeekly: boolean; items: { quantity: number }[] } }>(`mutation { claimWeeklyGifts { canClaimWeekly items { quantity } } }`);
    expect(first.claimWeeklyGifts.canClaimWeekly).toBe(false);
    const total = first.claimWeeklyGifts.items.reduce((s, i) => s + i.quantity, 0);
    const second = await a.client.ok<{ claimWeeklyGifts: { items: { quantity: number }[] } }>(`mutation { claimWeeklyGifts { items { quantity } } }`);
    expect(second.claimWeeklyGifts.items.reduce((s, i) => s + i.quantity, 0)).toBe(total);
  });

  it("decrements inventory and refuses to send without balance", async () => {
    const { a, b } = await matched(app, "DATING");
    await a.client.ok(`mutation { claimWeeklyGifts { canClaimWeekly } }`);
    const flowers = await giftId(app, "flowers"); // weekly allowance: 1
    await a.client.ok(SEND_GIFT, { input: { recipientId: b.id, giftId: flowers, message: "For you", idempotencyKey: "flowers-key-0001" } });
    expect(await quantity(app, a.id, "flowers")).toBe(0);
    const again = await a.client.gql(SEND_GIFT, { input: { recipientId: b.id, giftId: flowers, idempotencyKey: "flowers-key-0002" } });
    expect(again.errors?.[0]?.extensions?.code).toBe("INSUFFICIENT_BALANCE");
  });

  it("never double-spends under concurrent sends", async () => {
    const { a, b } = await matched(app, "DATING");
    await a.client.ok(`mutation { claimWeeklyGifts { canClaimWeekly } }`);
    const rose = await giftId(app, "rose"); // weekly allowance: 3
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => a.client.gql(SEND_GIFT, { input: { recipientId: b.id, giftId: rose, idempotencyKey: `concurrent-rose-${i}` } })),
    );
    const ok = results.filter((r) => !r.errors).length;
    const insufficient = results.filter((r) => r.errors?.[0]?.extensions?.code === "INSUFFICIENT_BALANCE").length;
    expect(ok).toBe(3);
    expect(insufficient).toBe(3);
    expect(await quantity(app, a.id, "rose")).toBe(0);
    const tx = await app.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.gift_transactions where sender_id = $1`, [a.id]));
    expect(tx!.n).toBe(3);
  });

  it("returns the original transaction when a request is retried with the same key", async () => {
    const { a, b } = await matched(app, "FRIENDSHIP");
    await a.client.ok(`mutation { claimWeeklyGifts { canClaimWeekly } }`);
    const hug = await giftId(app, "hug");
    const before = await quantity(app, a.id, "hug");
    const input = { recipientId: b.id, giftId: hug, idempotencyKey: "retry-same-key-01" };
    const [x, y] = await Promise.all([a.client.ok<{ sendGift: { id: string } }>(SEND_GIFT, { input }), a.client.ok<{ sendGift: { id: string } }>(SEND_GIFT, { input })]);
    expect(x.sendGift.id).toBe(y.sendGift.id);
    expect(await quantity(app, a.id, "hug")).toBe(before - 1);
  });

  it("keeps romantic gifts for dating matches and gifts for connections only", async () => {
    const { a, b } = await matched(app, "FRIENDSHIP");
    await a.client.ok(`mutation { claimWeeklyGifts { canClaimWeekly } }`);
    const rose = await giftId(app, "rose");
    const romantic = await a.client.gql(SEND_GIFT, { input: { recipientId: b.id, giftId: rose, idempotencyKey: "romantic-to-friend" } });
    expect(romantic.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    const stranger = await registerAndOnboard(app, { name: "Stranger" });
    const hug = await giftId(app, "hug");
    const toStranger = await a.client.gql(SEND_GIFT, { input: { recipientId: stranger.id, giftId: hug, idempotencyKey: "gift-to-stranger" } });
    expect(toStranger.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });

  it("respects a recipient who turned gifts off, and blocks", async () => {
    const { a, b } = await matched(app, "FRIENDSHIP");
    await a.client.ok(`mutation { claimWeeklyGifts { canClaimWeekly } }`);
    const hug = await giftId(app, "hug");
    await b.client.ok(`mutation { updatePrivacySettings(input: { allowGiftsFrom: NOBODY }) { allowGiftsFrom } }`);
    expect((await a.client.gql(SEND_GIFT, { input: { recipientId: b.id, giftId: hug, idempotencyKey: "gifts-off-0001" } })).errors?.[0]?.message).toMatch(/isn't accepting gifts/);
    await b.client.ok(`mutation { updatePrivacySettings(input: { allowGiftsFrom: CONNECTIONS }) { allowGiftsFrom } }`);
    await b.client.ok(`mutation($u: ID!) { blockUser(userId: $u) }`, { u: a.id });
    expect((await a.client.gql(SEND_GIFT, { input: { recipientId: b.id, giftId: hug, idempotencyKey: "blocked-gift-01" } })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });

  it("does not let premium gifts be sent without a verified purchase", async () => {
    const { a, b } = await matched(app, "DATING");
    const bouquet = await giftId(app, "luxury-bouquet");
    const res = await a.client.gql(SEND_GIFT, { input: { recipientId: b.id, giftId: bouquet, idempotencyKey: "premium-no-pay-1" } });
    expect(res.errors?.[0]?.extensions?.code).toBe("INSUFFICIENT_BALANCE");
  });
});

describe("payments: honest when unconfigured, idempotent webhooks", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("reports that payments aren't configured instead of faking a checkout", async () => {
    const { client } = await registerAndOnboard(app);
    const res = await client.gql(`mutation { createCheckout(planCode: PLUS) { authorizationUrl } }`);
    expect(res.errors?.[0]?.extensions?.code).toBe("NOT_CONFIGURED");
    const plans = await client.ok<{ subscriptionPlans: { code: string; purchasable: boolean }[] }>(`{ subscriptionPlans { code purchasable } }`);
    expect(plans.subscriptionPlans.every((p) => !p.purchasable)).toBe(true);
  });

  it("verifies Paystack signatures over the raw body", () => {
    const body = JSON.stringify({ event: "charge.success" });
    const sig = createHmac("sha512", "sk_test_secret").update(body).digest("hex");
    expect(verifyPaystackSignature(body, sig, "sk_test_secret")).toBe(true);
    expect(verifyPaystackSignature(body, sig, "other_secret")).toBe(false);
    expect(verifyPaystackSignature(`${body} `, sig, "sk_test_secret")).toBe(false);
    expect(verifyPaystackSignature(body, null, "sk_test_secret")).toBe(false);
  });

  it("processes a duplicate webhook delivery exactly once", async () => {
    const { id } = await registerAndOnboard(app, { name: "Payer" });
    await app.db.asService(async (q) => {
      const plan = await q.one<{ id: string; price_kobo: number }>(`select id, price_kobo from public.subscription_plans where code = 'PLUS'`);
      await q.query(`insert into public.payments (user_id, plan_id, reference, amount_kobo) values ($1, $2, 'ref_dup_1', $3)`, [id, plan!.id, plan!.price_kobo]);
    });
    const evt = { event: "charge.success", data: { id: 991, reference: "ref_dup_1", amount: 250000, currency: "NGN", status: "success" } };
    expect(await processPaystackEvent(app.db, evt)).toBe("PROCESSED");
    expect(await processPaystackEvent(app.db, evt)).toBe("DUPLICATE");
    const state = await app.db.asService((q) =>
      q.one<{ succeeded: number; active: number }>(
        `select (select count(*)::int from public.payments where reference = 'ref_dup_1' and status = 'SUCCEEDED') as succeeded,
                (select count(*)::int from public.subscriptions where user_id = $1 and status = 'ACTIVE') as active`,
        [id],
      ),
    );
    expect(state).toEqual({ succeeded: 1, active: 1 });
  });

  it("a paid plan credits premium gifts and ends after its 30 days", async () => {
    const { id, client } = await registerAndOnboard(app, { name: "Subscriber" });
    await app.db.asService(async (q) => {
      const plan = await q.one<{ id: string }>(`select id from public.subscription_plans where code = 'PREMIUM'`);
      await q.query(`insert into public.payments (user_id, plan_id, reference, amount_kobo) values ($1, $2, 'ref_perks', 500000)`, [id, plan!.id]);
    });
    expect(await processPaystackEvent(app.db, { event: "charge.success", data: { id: 993, reference: "ref_perks", amount: 500000, currency: "NGN", status: "success" } })).toBe("PROCESSED");
    expect(await quantity(app, id, "luxury-bouquet")).toBe(3);
    expect(await quantity(app, id, "fireworks")).toBe(3);
    const now = await client.ok<{ subscriptionStatus: { isPaid: boolean; plan: { code: string } } }>(`{ subscriptionStatus { isPaid plan { code } } }`);
    expect(now.subscriptionStatus).toMatchObject({ isPaid: true, plan: { code: "PREMIUM" } });
    // Once the 30 days are up, they're back on the free plan.
    await app.db.asService((q) => q.query(`update public.subscriptions set current_period_end = now() - interval '1 day' where user_id = $1`, [id]));
    const later = await client.ok<{ subscriptionStatus: { isPaid: boolean; plan: { code: string } } }>(`{ subscriptionStatus { isPaid plan { code } } }`);
    expect(later.subscriptionStatus).toMatchObject({ isPaid: false, plan: { code: "FREE" } });
  });

  it("rejects a webhook whose amount doesn't match the order", async () => {
    const { id } = await registerAndOnboard(app, { name: "Tamper" });
    await app.db.asService(async (q) => {
      const plan = await q.one<{ id: string }>(`select id from public.subscription_plans where code = 'PREMIUM'`);
      await q.query(`insert into public.payments (user_id, plan_id, reference, amount_kobo) values ($1, $2, 'ref_tamper', 500000)`, [id, plan!.id]);
    });
    expect(await processPaystackEvent(app.db, { event: "charge.success", data: { id: 992, reference: "ref_tamper", amount: 100, currency: "NGN", status: "success" } })).toBe("MISMATCH");
    const active = await app.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.subscriptions where user_id = $1`, [id]));
    expect(active!.n).toBe(0);
  });
});

describe("row level security: direct database access as a signed-in user", () => {
  let app: TestApp;
  let a: Awaited<ReturnType<typeof registerAndOnboard>>;
  let b: Awaited<ReturnType<typeof registerAndOnboard>>;
  let outsider: Awaited<ReturnType<typeof registerAndOnboard>>;
  let conversationId: string;

  beforeAll(async () => {
    app = await createTestApp();
    a = await registerAndOnboard(app, { name: "Rls A" });
    b = await registerAndOnboard(app, { name: "Rls B" });
    outsider = await registerAndOnboard(app, { name: "Rls Outsider" });
    await a.client.ok(LIKE, { input: { profileId: b.id, mode: "DATING" } });
    const m = await b.client.ok<{ sendLike: { match: { conversationId: string } } }>(LIKE, { input: { profileId: a.id, mode: "DATING" } });
    conversationId = m.sendLike.match.conversationId;
    await a.client.ok(`mutation($i: SendMessageInput!) { sendMessage(input: $i) { id } }`, { i: { conversationId, body: "private", clientId: "rls-private-01" } });
  });
  afterAll(() => app.close());

  const denied = async (fn: () => Promise<unknown>) => {
    await expect(fn()).rejects.toThrow(/permission denied|row-level security/);
  };

  it("hides private conversations from non-members", async () => {
    const rows = await app.db.asUser(outsider.id, (q) => q.query(`select id from public.messages where conversation_id = $1`, [conversationId]));
    expect(rows).toHaveLength(0);
    const members = await app.db.asUser(b.id, (q) => q.query(`select id from public.messages where conversation_id = $1`, [conversationId]));
    expect(members).toHaveLength(1);
  });

  it("refuses to insert messages into someone else's conversation", async () => {
    await denied(() =>
      app.db.asUser(outsider.id, (q) => q.query(`insert into public.messages (conversation_id, sender_id, body) values ($1, $2, 'hi')`, [conversationId, outsider.id])),
    );
    await denied(() => app.db.asUser(outsider.id, (q) => q.query(`insert into public.messages (conversation_id, sender_id, body) values ($1, $2, 'spoof')`, [conversationId, a.id])));
  });

  it("prevents editing other people's profiles", async () => {
    const updated = await app.db.asUser(outsider.id, (q) => q.query(`update public.profiles set bio = 'hacked' where user_id = $1 returning user_id`, [a.id]));
    expect(updated).toHaveLength(0);
  });

  it("prevents forging verification badges, even on your own profile", async () => {
    await denied(() => app.db.asUser(a.id, (q) => q.query(`update public.profiles set is_photo_verified = true where user_id = $1`, [a.id])));
  });

  it("prevents manipulating likes, matches and gift balances directly", async () => {
    await denied(() => app.db.asUser(outsider.id, (q) => q.query(`insert into public.likes (from_user, to_user, mode) values ($1, $2, 'DATING')`, [outsider.id, a.id])));
    await denied(() => app.db.asUser(outsider.id, (q) => q.query(`insert into public.matches (user_a, user_b, mode) values ($1, $2, 'DATING')`, [a.id < outsider.id ? a.id : outsider.id, a.id < outsider.id ? outsider.id : a.id])));
    await denied(() => app.db.asUser(a.id, (q) => q.query(`update public.gift_inventory set quantity = 999 where user_id = $1`, [a.id])));
  });

  it("never exposes private account data or exact coordinates", async () => {
    const users = await app.db.asUser(outsider.id, (q) => q.query(`select email, date_of_birth from public.users`));
    expect(users).toHaveLength(1); // only their own row
    await denied(() => app.db.asUser(outsider.id, (q) => q.query(`select approx_lat from public.profiles`)));
  });

  it("keeps moderation data and audit logs away from members", async () => {
    await denied(() => app.db.asUser(a.id, (q) => q.query(`select * from public.audit_logs`)));
    await denied(() => app.db.asUser(a.id, (q) => q.query(`select * from public.moderation_actions`)));
    const reports = await app.db.asUser(a.id, (q) => q.query(`select id from public.reports`));
    expect(reports).toHaveLength(0);
  });

  it("keeps anonymous compliment senders anonymous", async () => {
    await outsider.client.ok(`mutation($p: ID!) { sendCompliment(profileId: $p, body: "Lovely prompts!") }`, { p: a.id });
    const visible = await app.db.asUser(a.id, (q) => q.query<{ body: string }>(`select body from public.compliments`));
    expect(visible.map((r) => r.body)).toEqual(["Lovely prompts!"]);
    await denied(() => app.db.asUser(a.id, (q) => q.query(`select from_user from public.compliments`)));
  });

  it("honours section privacy (Love DNA set to only me)", async () => {
    await app.db.asService(async (q) => {
      await q.query(
        `insert into public.love_dna_results (user_id, archetype, dimensions, summary, share_slug) values ($1, 'FREE_SPIRIT', '{}'::jsonb, 'x', 'rls-test-slug')`,
        [a.id],
      );
    });
    expect(await app.db.asUser(outsider.id, (q) => q.query(`select user_id from public.love_dna_results where user_id = $1`, [a.id]))).toHaveLength(1);
    await a.client.ok(`mutation { updateLoveDnaPrivacy(visibility: NOBODY, sharePublicly: false) { loveDnaVisibility } }`);
    expect(await app.db.asUser(outsider.id, (q) => q.query(`select user_id from public.love_dna_results where user_id = $1`, [a.id]))).toHaveLength(0);
    expect(await app.db.asUser(a.id, (q) => q.query(`select user_id from public.love_dna_results where user_id = $1`, [a.id]))).toHaveLength(1);
  });

  it("hides profiles set to connections-only from strangers but not from matches", async () => {
    await a.client.ok(`mutation { updatePrivacySettings(input: { profileVisibility: CONNECTIONS }) { profileVisibility } }`);
    expect(await app.db.asUser(outsider.id, (q) => q.query(`select user_id from public.profiles where user_id = $1`, [a.id]))).toHaveLength(0);
    expect(await app.db.asUser(b.id, (q) => q.query(`select user_id from public.profiles where user_id = $1`, [a.id]))).toHaveLength(1);
  });
});
