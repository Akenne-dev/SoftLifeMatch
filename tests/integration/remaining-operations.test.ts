import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, registerAndOnboard, type TestApp, type TestClient } from "../helpers/app";

/** Exercises the operations the scenario tests don't reach, so none ships unexecuted. */
describe("less-travelled operations", () => {
  let app: TestApp;
  let admin: TestClient;
  let a: Awaited<ReturnType<typeof registerAndOnboard>>;
  let b: Awaited<ReturnType<typeof registerAndOnboard>>;
  beforeAll(async () => {
    app = await createTestApp({ seed: true });
    admin = app.client();
    await admin.ok(`mutation { demoLogin(account: "admin") { viewer { id } } }`);
    a = await registerAndOnboard(app, { name: "Amaka", city: "Jos" });
    b = await registerAndOnboard(app, { name: "Bimpe", city: "Jos" });
  });
  afterAll(() => app.close());

  const like = (from: typeof a, to: typeof a, mode: string) =>
    from.client.ok<{ sendLike: { match: { id: string } | null } }>(`mutation($p: ID!, $m: ConnectionMode!) { sendLike(input: { profileId: $p, mode: $m }) { match { id } } }`, { p: to.id, m: mode });

  it("undoes a like, pauses a journey and lists milestones", async () => {
    await like(a, b, "DATING");
    await a.client.ok(`mutation($p: ID!) { undoLike(profileId: $p, mode: DATING) }`, { p: b.id });
    expect((await b.client.ok<{ myLikes: { nodes: unknown[] } }>(`{ myLikes { nodes { id } } }`)).myLikes.nodes).toHaveLength(0);
    await like(a, b, "DATING");
    const matchId = (await like(b, a, "DATING")).sendLike.match!.id;
    const j = await a.client.ok<{ updateConnectionProgress: { paused: boolean; hiddenByMe: boolean; suggestions: string[] } }>(
      `mutation($m: ID!) { updateConnectionProgress(matchId: $m, input: { paused: true, hidden: true, remindersEnabled: true }) { paused hiddenByMe suggestions } }`,
      { m: matchId },
    );
    expect(j.updateConnectionProgress).toEqual({ paused: true, hiddenByMe: true, suggestions: [] });
    const other = await b.client.ok<{ connectionJourney: { hiddenByMe: boolean }; connectionMilestones: unknown[]; recommendedProfiles: unknown[] }>(
      `query($m: ID!) { connectionJourney(matchId: $m) { hiddenByMe } connectionMilestones(matchId: $m) { key achieved } recommendedProfiles { mode } }`,
      { m: matchId },
    );
    expect(other.connectionJourney.hiddenByMe).toBe(false);
    expect(other.connectionMilestones.length).toBeGreaterThan(5);
  });

  it("withdraws and declines activity requests", async () => {
    const categoryId = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.activity_categories where slug = 'art'`)))!.id;
    const created = await a.client.ok<{ createActivity: { id: string } }>(`mutation($i: ActivityInput!) { createActivity(input: $i) { id } }`, {
      i: { categoryId, title: "Sketch walk", description: "Bring a notebook and a pencil.", startsAt: new Date(Date.now() + 86_400_000).toISOString(), areaLabel: "Rayfield", city: "Jos", maxParticipants: 4, intention: "OPEN" },
    });
    const id = created.createActivity.id;
    const ask = () => b.client.ok(`mutation($a: ID!) { requestToJoinActivity(activityId: $a) { id } }`, { a: id });
    await ask();
    const w = await b.client.ok<{ withdrawActivityRequest: { myRequestStatus: string } }>(`mutation($a: ID!) { withdrawActivityRequest(activityId: $a) { myRequestStatus } }`, { a: id });
    expect(w.withdrawActivityRequest.myRequestStatus).toBe("WITHDRAWN");
    await ask();
    const pending = await a.client.ok<{ activity: { pendingRequests: { id: string }[] }; myActivities: unknown[] }>(`query($a: ID!) { activity(id: $a) { pendingRequests { id } } myActivities { id } }`, { a: id });
    await a.client.ok(`mutation($r: ID!) { declineActivityRequest(requestId: $r) { id } }`, { r: pending.activity.pendingRequests[0]!.id });
    expect((await b.client.gql(`mutation($a: ID!) { requestToJoinActivity(activityId: $a) { id } }`, { a: id })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("matches two double-date groups and opens a four-person chat", async () => {
    const people = [];
    for (const name of ["Dee", "Eno", "Fola", "Gozie"]) people.push(await registerAndOnboard(app, { name, city: "Jos" }));
    const [d, e, f, g] = people as [typeof a, typeof a, typeof a, typeof a];
    const group = async (owner: typeof a, friend: typeof a, name: string) => {
      await like(owner, friend, "FRIENDSHIP");
      await like(friend, owner, "FRIENDSHIP");
      const r = await owner.client.ok<{ createDoubleDateGroup: { id: string } }>(`mutation($i: CreateDoubleDateGroupInput!) { createDoubleDateGroup(input: $i) { id } }`, { i: { name, friendId: friend.id } });
      await friend.client.ok(`mutation($g: ID!) { respondToDoubleDateInvite(groupId: $g, accept: true) { id } }`, { g: r.createDoubleDateGroup.id });
      return r.createDoubleDateGroup.id;
    };
    const one = await group(d, e, "Team One");
    const two = await group(f, g, "Team Two");
    const LIKE = `mutation($a: ID!, $b: ID!) { likeDoubleDateGroup(fromGroupId: $a, toGroupId: $b) { matched match { conversationId groups { name } } } }`;
    expect((await d.client.ok<{ likeDoubleDateGroup: { matched: boolean } }>(LIKE, { a: one, b: two })).likeDoubleDateGroup.matched).toBe(false);
    const m = await g.client.ok<{ likeDoubleDateGroup: { matched: boolean; match: { conversationId: string } } }>(LIKE, { a: two, b: one });
    expect(m.likeDoubleDateGroup.matched).toBe(true);
    const chat = await e.client.ok<{ conversation: { members: unknown[] }; doubleDateMatches: unknown[] }>(`query($c: ID!) { conversation(id: $c) { members { userId } } doubleDateMatches { id } }`, { c: m.likeDoubleDateGroup.match.conversationId });
    expect(chat.conversation.members).toHaveLength(4);
    expect((await a.client.ok<{ conversation: null }>(`query($c: ID!) { conversation(id: $c) { id } }`, { c: m.likeDoubleDateGroup.match.conversationId })).conversation).toBeNull();
  });

  it("queues, leaves and ends chemistry sessions", async () => {
    const loner = await registerAndOnboard(app, { name: "Hauwa", city: "Maiduguri" });
    await app.db.asService((q) => q.query(`delete from public.chemistry_queue`));
    const r = await loner.client.ok<{ startChemistrySession: { queued: boolean } }>(`mutation { startChemistrySession { queued } }`);
    expect(r.startChemistrySession.queued).toBe(true);
    await loner.client.ok(`mutation { leaveChemistryQueue }`);
    expect((await loner.client.ok<{ chemistryQueued: boolean }>(`{ chemistryQueued }`)).chemistryQueued).toBe(false);

    const sessionId = (await app.db.asService((q) => q.one<{ id: string }>(`insert into public.chemistry_sessions (user_a, user_b) values ($1, $2) returning id`, [a.id, loner.id])))!.id;
    expect((await b.client.gql(`mutation($s: ID!) { endChemistrySession(sessionId: $s) }`, { s: sessionId })).errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
    await loner.client.ok(`mutation($s: ID!) { endChemistrySession(sessionId: $s) }`, { s: sessionId });
    expect((await a.client.ok<{ chemistrySession: { stage: string } }>(`query($s: ID!) { chemistrySession(id: $s) { stage } }`, { s: sessionId })).chemistrySession.stage).toBe("ENDED");
  });

  it("cancels check-ins, unblocks, reorders photos, changes visibility and refreshes the session", async () => {
    const c = await a.client.ok<{ scheduleSafetyCheckin: { id: string } }>(`mutation($t: DateTime!) { scheduleSafetyCheckin(input: { label: "Walk", checkInAt: $t }) { id } }`, { t: new Date(Date.now() + 3_600_000).toISOString() });
    await a.client.ok(`mutation($i: ID!) { cancelSafetyCheckin(id: $i) { status } }`, { i: c.scheduleSafetyCheckin.id });
    await a.client.ok(`mutation($u: ID!) { blockUser(userId: $u) }`, { u: b.id });
    await a.client.ok(`mutation($u: ID!) { unblockUser(userId: $u) }`, { u: b.id });
    expect((await a.client.ok<{ blockedUsers: unknown[] }>(`{ blockedUsers { userId } }`)).blockedUsers).toHaveLength(0);
    await a.client.ok(`mutation { reorderProfilePhotos(photoIds: []) { id } updateProfileVisibility(visibility: CONNECTIONS) { profileVisibility } }`);
    await a.client.ok(`mutation { refreshSession { viewer { id } } }`);
    await a.client.ok(`{ giftHistory { nodes { id } } myStreaks { kind } myAchievements { key earned } stories { id } paymentHistory { id } subscriptionStatus { isPaid } }`);
  });

  it("lets an admin ban, restore and change roles, with every action audited", async () => {
    const target = await registerAndOnboard(app, { name: "Ikenna" });
    await admin.ok(`mutation($u: ID!) { banUser(userId: $u, reason: "Repeated scams") { status } }`, { u: target.id });
    expect((await target.client.gql(`{ myMatches { nodes { id } } }`)).errors?.[0]?.extensions?.code).toBe("ACCOUNT_RESTRICTED");
    await admin.ok(`mutation($u: ID!) { restoreUser(userId: $u, reason: "Appeal upheld") { status } }`, { u: target.id });
    await target.client.ok(`{ myMatches { nodes { id } } }`);
    await admin.ok(`mutation($u: ID!) { suspendUser(userId: $u, days: 3, reason: "Cooling off") { status } }`, { u: target.id });
    await admin.ok(`mutation($u: ID!) { restoreUser(userId: $u, reason: "Done") { status } }`, { u: target.id });
    const r = await admin.ok<{ setUserRole: { role: string } }>(`mutation($u: ID!) { setUserRole(userId: $u, role: MODERATOR, reason: "Joined the team") { role } }`, { u: target.id });
    expect(r.setUserRole.role).toBe("MODERATOR");
    const logs = await admin.ok<{ auditLogs: { nodes: { action: string }[] }; adminSubscriptionOverview: { paymentsConfigured: boolean } }>(`{ auditLogs(first: 50) { nodes { action } } adminSubscriptionOverview { paymentsConfigured activeByPlan { plan count } } }`);
    expect(logs.auditLogs.nodes.map((l) => l.action)).toEqual(expect.arrayContaining(["moderation.ban", "moderation.restore", "moderation.suspend", "admin.role_changed"]));
  });
});
