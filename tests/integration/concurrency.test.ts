import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { processPaystackEvent } from "@/server/services/billing";
import { createTestApp, registerAndOnboard, type TestApp } from "../helpers/app";

/**
 * Races. The embedded database serialises transactions, so these are only a
 * real test when run against PostgreSQL (see TEST_DATABASE_URL in the helpers).
 */
describe("concurrency", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("always creates exactly one match when two people like each other simultaneously", async () => {
    const people: Awaited<ReturnType<typeof registerAndOnboard>>[] = [];
    for (let i = 0; i < 5; i++) people.push(await registerAndOnboard(app, { name: "Racer" }));
    const pairs = people.flatMap((a, i) => people.slice(i + 1).map((b) => [a, b] as const));
    expect(pairs).toHaveLength(10);
    for (const [a, b] of pairs) {
      const like = (from: typeof a, to: typeof a) =>
        app.db.asUser(from.id, (q) => q.query(`select * from public.record_like($1, 'DATING')`, [to.id]));
      await Promise.all([like(a, b), like(b, a)]);
      const state = await app.db.asService((q) =>
        q.one(
          `select (select count(*)::int from public.matches where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid)) as matches,
                  (select count(*)::int from public.conversation_members where user_id = $1 and conversation_id in
                     (select conversation_id from public.matches where user_a = least($1::uuid, $2::uuid) and user_b = greatest($1::uuid, $2::uuid))) as memberships`,
          [a.id, b.id],
        ),
      );
      expect(state).toEqual({ matches: 1, memberships: 1 });
    }
  });

  it("activates a subscription once when the same webhook arrives simultaneously", async () => {
    const { id } = await registerAndOnboard(app, { name: "Payer" });
    await app.db.asService(async (q) => {
      const plan = await q.one<{ id: string }>(`select id from public.subscription_plans where code = 'PLUS'`);
      await q.query(`insert into public.payments (user_id, plan_id, reference, amount_kobo) values ($1, $2, 'ref_race', 250000)`, [id, plan!.id]);
    });
    const event = { event: "charge.success", data: { id: 5150, reference: "ref_race", amount: 250000, currency: "NGN", status: "success" } };
    const results = await Promise.all(Array.from({ length: 5 }, () => processPaystackEvent(app.db, event)));
    expect(results.filter((r) => r === "PROCESSED")).toHaveLength(1);
    const active = await app.db.asService((q) => q.one(`select count(*)::int as n from public.subscriptions where user_id = $1`, [id]));
    expect(active).toEqual({ n: 1 });
  });

  it("never overfills an activity when a host approves several requests at once", async () => {
    const host = await registerAndOnboard(app, { name: "Host" });
    const categoryId = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.activity_categories where slug = 'food'`)))!.id;
    const created = await host.client.ok<{ createActivity: { id: string } }>(`mutation($i: ActivityInput!) { createActivity(input: $i) { id } }`, {
      i: { categoryId, title: "Tiny table", description: "Only room for one guest.", startsAt: new Date(Date.now() + 86_400_000).toISOString(), areaLabel: "Yaba", city: "Lagos", maxParticipants: 2, intention: "FRIENDSHIP" },
    });
    const id = created.createActivity.id;
    for (let i = 0; i < 4; i++) {
      const guest = await registerAndOnboard(app, { name: "Guest" });
      await guest.client.ok(`mutation($a: ID!) { requestToJoinActivity(activityId: $a) { id } }`, { a: id });
    }
    const pending = await host.client.ok<{ activity: { pendingRequests: { id: string }[] } }>(`query($a: ID!) { activity(id: $a) { pendingRequests { id } } }`, { a: id });
    await Promise.all(pending.activity.pendingRequests.map((r) => host.client.gql(`mutation($r: ID!) { approveActivityRequest(requestId: $r) { id } }`, { r: r.id })));
    const count = await app.db.asService((q) => q.one(`select count(*)::int as n from public.activity_participants where activity_id = $1 and left_at is null`, [id]));
    expect(count).toEqual({ n: 2 });
  });

  async function datingPair() {
    const a = await registerAndOnboard(app, { name: "Ayo" });
    const b = await registerAndOnboard(app, { name: "Bem" });
    const LIKE = `mutation($p: ID!) { sendLike(input: { profileId: $p, mode: DATING }) { match { id } } }`;
    await a.client.ok(LIKE, { p: b.id });
    const m = await b.client.ok<{ sendLike: { match: { id: string } } }>(LIKE, { p: a.id });
    return { a, b, matchId: m.sendLike.match.id };
  }

  it("completes a challenge when both people submit at once", async () => {
    const challengeId = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.challenges where slug = 'complete-sentence'`)))!.id;
    for (let round = 0; round < 4; round++) {
      const { a, b, matchId } = await datingPair();
      const run = await a.client.ok<{ startChallenge: { id: string } }>(`mutation($c: ID!, $m: ID!) { startChallenge(challengeId: $c, matchId: $m) { id } }`, { c: challengeId, m: matchId });
      const answers = ["s1", "s2", "s3"].map((key) => ({ key, answer: "Something honest" }));
      await Promise.all([a, b].map((p) => p.client.ok(`mutation($r: ID!, $a: [ChallengeAnswerInput!]!) { completeChallenge(runId: $r, answers: $a) { id } }`, { r: run.startChallenge.id, a: answers })));
      const done = await app.db.asService((q) => q.one(`select completed_at is not null as done from public.challenge_runs where id = $1`, [run.startChallenge.id]));
      expect(done).toEqual({ done: true });
    }
  });

  it("keeps both chemistry consents when they arrive together, and never revives an ended session", async () => {
    for (let round = 0; round < 5; round++) {
      const { a, b } = await datingPair();
      const session = async (stage: string) =>
        (await app.db.asService((q) => q.one<{ id: string }>(`insert into public.chemistry_sessions (user_a, user_b, stage) values ($1, $2, $3) returning id`, [a.id, b.id, stage])))!.id;
      const read = (id: string) => app.db.asService((q) => q.one(`select stage, reveal_a, reveal_b from public.chemistry_sessions where id = $1`, [id]));

      const revealing = await session("REVEAL");
      await Promise.all([a, b].map((p) => p.client.ok(`mutation($s: ID!) { revealProfile(sessionId: $s) { stage } }`, { s: revealing })));
      expect(await read(revealing)).toMatchObject({ reveal_a: true, reveal_b: true });

      const ending = await session("REVEAL");
      await Promise.all([
        a.client.gql(`mutation($s: ID!) { endChemistrySession(sessionId: $s) }`, { s: ending }),
        b.client.gql(`mutation($s: ID!) { revealProfile(sessionId: $s) { stage } }`, { s: ending }),
      ]);
      expect(await read(ending)).toMatchObject({ stage: "ENDED" });
    }
  });
});
