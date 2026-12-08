import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { processPaystackEvent } from "@/server/services/billing";
import { sendTimedAnnouncements } from "@/server/services/dailyJobs";
import { getPubSub } from "@/server/graphql/pubsub";
import { createTestApp, registerAndOnboard, type TestApp } from "../helpers/app";

const LIKE = `mutation($input: SendLikeInput!) { sendLike(input: $input) { match { id conversationId } } }`;

describe("engagement features", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  async function connected(names: [string, string]) {
    const a = await registerAndOnboard(app, { name: names[0] });
    const b = await registerAndOnboard(app, { name: names[1] });
    await a.client.ok(LIKE, { input: { profileId: b.id, mode: "FRIENDSHIP" } });
    const res = await b.client.ok<{ sendLike: { match: { id: string; conversationId: string } } }>(LIKE, { input: { profileId: a.id, mode: "FRIENDSHIP" } });
    return { a, b, matchId: res.sendLike.match.id, conversationId: res.sendLike.match.conversationId };
  }

  it("lets friends vouch for each other, and strangers not", async () => {
    const { a, b } = await connected(["Vera", "Wale"]);
    const stranger = await registerAndOnboard(app, { name: "Stranger" });
    const VOUCH = `mutation($id: ID!, $body: String!) { writeVouch(subjectId: $id, body: $body) { id } }`;
    expect((await stranger.client.gql(VOUCH, { id: b.id, body: "Great person" })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    await a.client.ok(VOUCH, { id: b.id, body: "Wale is the funniest person I know" });
    expect((await a.client.gql(VOUCH, { id: b.id, body: "call 0803 123 4567 or 0803 123 4568 or 0803 123 4569 now" })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    const seen = await b.client.ok<{ me: { profile: { vouchCount: number; vouches: { id: string; body: string; author: { displayName: string } }[] } } }>(`{ me { profile { vouchCount vouches { id body author { displayName } } } } }`);
    expect(seen.me.profile.vouchCount).toBe(1);
    expect(seen.me.profile.vouches[0]).toMatchObject({ body: "Wale is the funniest person I know", author: { displayName: "Vera" } });
    // The person vouched for can take it down.
    await b.client.ok(`mutation($id: ID!) { removeVouch(id: $id) }`, { id: seen.me.profile.vouches[0]!.id });
    expect((await b.client.ok<{ me: { profile: { vouchCount: number } } }>(`{ me { profile { vouchCount } } }`)).me.profile.vouchCount).toBe(0);
  });

  it("sets a mood and sells frames for real money through Paystack", async () => {
    const { a } = await connected(["Xena", "Yemi"]);
    await a.client.ok(`mutation { setMood(mood: "🎉 Owambe mood") }`);
    expect((await a.client.ok<{ me: { profile: { mood: string } } }>(`{ me { profile { mood } } }`)).me.profile.mood).toBe("🎉 Owambe mood");
    expect((await a.client.gql(`mutation { setMood(mood: "made up") }`)).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    // Frames cost real money. With Paystack switched off, buying is refused and nothing is unlocked.
    const items = await a.client.ok<{ shopItems: { key: string; priceKobo: number; purchasable: boolean; owned: boolean }[] }>(`{ shopItems { key priceKobo purchasable owned } }`);
    expect(items.shopItems.find((i) => i.key === "gold")).toMatchObject({ priceKobo: 100_000, purchasable: false, owned: false });
    expect((await a.client.gql(`mutation { buyShopItem(key: "gold") { authorizationUrl } }`)).errors?.[0]?.extensions?.code).toBe("NOT_CONFIGURED");
    expect((await a.client.ok<{ mySoftCash: { balance: number } }>(`{ mySoftCash { balance } }`)).mySoftCash.balance).toBe(25_000_000);
    // A verified Paystack payment for a frame unlocks it.
    await app.db.asService((q) => q.query(`insert into public.payments (user_id, item_key, reference, amount_kobo, currency) values ($1, 'gold', 'ref_frame_gold', 100000, 'NGN')`, [a.id]));
    expect(await processPaystackEvent(app.db, { event: "charge.success", data: { id: 7001, reference: "ref_frame_gold", amount: 100000, currency: "NGN", status: "success" } })).toBe("PROCESSED");
    expect((await a.client.ok<{ shopItems: { key: string; owned: boolean }[] }>(`{ shopItems { key owned } }`)).shopItems.find((i) => i.key === "gold")?.owned).toBe(true);
    expect((await a.client.gql(`mutation { buyShopItem(key: "gold") { authorizationUrl } }`)).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    expect((await a.client.gql(`mutation { equipShopItem(key: "royal") }`)).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    await a.client.ok(`mutation { equipShopItem(key: "gold") }`);
    expect((await a.client.ok<{ me: { profile: { frame: string } } }>(`{ me { profile { frame } } }`)).me.profile.frame).toBe("gold");
  });

  it("plays bill roulette: the loser pays the winner", async () => {
    const { a, b, matchId } = await connected(["Zara", "Abu"]);
    await a.client.ok(`mutation($m: ID!) { proposeDateBet(matchId: $m, amount: 2000000) { id } }`, { m: matchId });
    expect((await a.client.gql(`mutation($m: ID!) { proposeDateBet(matchId: $m, amount: 1000000) { id } }`, { m: matchId })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    const pending = await b.client.ok<{ dateBet: { id: string; proposedByMe: boolean } }>(`query($m: ID!) { dateBet(matchId: $m) { id proposedByMe } }`, { m: matchId });
    expect(pending.dateBet.proposedByMe).toBe(false);
    const played = await b.client.ok<{ answerDateBet: { status: string; iPaid: boolean } }>(`mutation($id: ID!) { answerDateBet(id: $id, accept: true) { status iPaid } }`, { id: pending.dateBet.id });
    expect(played.answerDateBet.status).toBe("ACCEPTED");
    const balances = await Promise.all([a, b].map((u) => u.client.ok<{ mySoftCash: { balance: number } }>(`{ mySoftCash { balance } }`)));
    const [ba, bb] = balances.map((x) => x.mySoftCash.balance) as [number, number];
    expect([ba, bb].sort((x, y) => x - y)).toEqual([23_000_000, 27_000_000]);
    expect(played.answerDateBet.iPaid).toBe(bb === 23_000_000);
  });

  it("plays Two Truths and a Lie with SoftCash prizes", async () => {
    const { a, b, conversationId } = await connected(["Bisi", "Chuka"]);
    const START = `mutation($c: ID!, $s: [String!]!, $l: Int!) { startTwoTruths(conversationId: $c, statements: $s, lieIndex: $l) { id lieIndex done } }`;
    const game = await a.client.ok<{ startTwoTruths: { id: string; lieIndex: number } }>(START, { c: conversationId, s: ["I have been to Dubai", "I can cook jollof", "I have two cats"], l: 2 });
    expect(game.startTwoTruths.lieIndex).toBe(2); // the author knows
    const theirs = await b.client.ok<{ conversation: { twoTruths: { id: string; lieIndex: number | null; done: boolean } } }>(`query($id: ID!) { conversation(id: $id) { twoTruths { id lieIndex done } } }`, { id: conversationId });
    expect(theirs.conversation.twoTruths).toMatchObject({ lieIndex: null, done: false }); // the guesser doesn't
    const GUESS = `mutation($id: ID!, $g: Int!) { guessTwoTruths(id: $id, guess: $g) { done guessedRight lieIndex } }`;
    expect((await a.client.gql(GUESS, { id: game.startTwoTruths.id, g: 2 })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN"); // can't guess your own
    const result = await b.client.ok<{ guessTwoTruths: { done: boolean; guessedRight: boolean; lieIndex: number } }>(GUESS, { id: game.startTwoTruths.id, g: 2 });
    expect(result.guessTwoTruths).toEqual({ done: true, guessedRight: true, lieIndex: 2 });
    const won = await b.client.ok<{ mySoftCash: { balance: number } }>(`{ mySoftCash { balance } }`);
    expect(won.mySoftCash.balance).toBe(28_000_000);
  });

  it("turns slow reveal on, and reports the week, date ideas and Golden Hour", async () => {
    const { a, matchId, conversationId } = await connected(["Dayo", "Efe"]);
    await a.client.ok(`mutation($m: ID!) { setSlowReveal(matchId: $m, enabled: true) }`, { m: matchId });
    const c = await a.client.ok<{ conversation: { slowReveal: boolean; revealProgress: number } }>(`query($id: ID!) { conversation(id: $id) { slowReveal revealProgress } }`, { id: conversationId });
    expect(c.conversation.slowReveal).toBe(true);
    expect(c.conversation.revealProgress).toBeGreaterThanOrEqual(0);
    const wrapped = await a.client.ok<{ weeklyWrapped: { name: string; matchesMade: number } }>(`{ weeklyWrapped { name matchesMade } }`);
    expect(wrapped.weeklyWrapped).toMatchObject({ name: "Dayo", matchesMade: 1 });
    const spots = await a.client.ok<{ dateSpots: { name: string }[] }>(`{ dateSpots(city: "Lagos") { name } }`);
    expect(spots.dateSpots.some((s) => s.name.includes("Freedom Park"))).toBe(true);
    const golden = await a.client.ok<{ goldenHour: { revealAt: string; closesAt: string } }>(`{ goldenHour { revealAt closesAt } }`);
    expect(new Date(golden.goldenHour.closesAt).getTime()).toBeGreaterThan(new Date(golden.goldenHour.revealAt).getTime());
  });

  it("won't pay the Owambe bonus outside Owambe Hour", async () => {
    const { a } = await connected(["Femi", "Gbenga"]);
    const res = await a.client.gql(`mutation { claimOwambeBonus }`);
    // Unless the test happens to run in Saturday's hour in Lagos, it is refused.
    const o = await a.client.ok<{ owambe: { live: boolean } }>(`{ owambe { live } }`);
    if (!o.owambe.live) expect(res.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("sends the Golden Hour and Owambe announcements once a day", async () => {
    await connected(["Hauwa", "Ike"]);
    const count = () => app.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.notifications where kind = 'EVENT'`));
    const before = (await count())!.n;
    const sevenPm = new Date("2031-03-04T18:30:00Z"); // 19:30 in Lagos, a Tuesday
    expect(await sendTimedAnnouncements(app.db, getPubSub(), sevenPm)).toBeGreaterThan(0);
    expect(await sendTimedAnnouncements(app.db, getPubSub(), sevenPm)).toBe(0);
    expect((await count())!.n).toBeGreaterThan(before);
    // Saturday 8:15pm Lagos: the Golden Hour note (a new day) and the "Owambe is live" note.
    expect(await sendTimedAnnouncements(app.db, getPubSub(), new Date("2031-03-08T19:15:00Z"))).toBeGreaterThan(0);
  });
});
