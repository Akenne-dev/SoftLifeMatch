import { createPubSub } from "graphql-yoga";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PubSubTopics } from "@/server/graphql/pubsub";
import { sendActivityReminders } from "@/server/services/reminders";
import { createTestApp, registerAndOnboard, type TestApp, type TestClient, signInAs, REGISTER } from "../helpers/app";

const LIKE = `mutation($input: SendLikeInput!) { sendLike(input: $input) { match { id conversationId } } }`;

const demo = signInAs;

describe("activities", () => {
  let app: TestApp;
  let categoryId: string;
  beforeAll(async () => {
    app = await createTestApp();
    categoryId = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.activity_categories where slug = 'gaming'`)))!.id;
  });
  afterAll(() => app.close());

  const create = (client: TestClient, overrides: Record<string, unknown> = {}) =>
    client.ok<{ createActivity: { id: string } }>(`mutation($i: ActivityInput!) { createActivity(input: $i) { id } }`, {
      i: {
        categoryId,
        title: "Board game night",
        description: "Beginner friendly board games and snacks.",
        startsAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
        areaLabel: "Yaba",
        city: "Lagos",
        maxParticipants: 2,
        intention: "FRIENDSHIP",
        ...overrides,
      },
    });

  const DETAIL = `query($id: ID!) { activity(id: $id) { status participantCount spotsLeft isHost isParticipant myRequestStatus conversationId pendingRequests { id } } }`;

  it("reminds the host and approved guests a day and two hours before, once each", async () => {
    const host = await registerAndOnboard(app, { name: "Planner" });
    const guest = await registerAndOnboard(app, { name: "Joiner" });
    const waiting = await registerAndOnboard(app, { name: "Waiting" });
    const start = Date.now() + 5 * 86_400_000;
    const { createActivity } = await create(host.client, { title: "Reminder picnic", startsAt: new Date(start).toISOString(), maxParticipants: 5 });
    const id = createActivity.id;
    for (const c of [guest.client, waiting.client]) await c.ok(`mutation($a: ID!) { requestToJoinActivity(activityId: $a) { id } }`, { a: id });
    const view = await host.client.ok<{ activity: { pendingRequests: { id: string; profile: { displayName: string } }[] } }>(`query($id: ID!) { activity(id: $id) { pendingRequests { id profile { displayName } } } }`, { id });
    const approved = view.activity.pendingRequests.find((r) => r.profile.displayName === "Joiner")!;
    await host.client.ok(`mutation($r: ID!) { approveActivityRequest(requestId: $r) { id } }`, { r: approved.id });

    const pubsub = createPubSub<PubSubTopics>();
    const send = (hoursBefore: number) => sendActivityReminders(app.db, pubsub, new Date(start - hoursBefore * 3_600_000));
    const inbox = async (c: TestClient) =>
      (await c.ok<{ notifications: { nodes: { kind: string; title: string; body: string; link: string }[] } }>(`{ notifications { nodes { kind title body link } } }`)).notifications.nodes.filter((n) => n.kind === "ACTIVITY_REMINDER");

    expect(await send(30)).toBe(0); // too early
    expect(await send(23)).toBe(2);
    expect(await send(22)).toBe(0); // already sent
    expect(await send(1.9)).toBe(2);
    expect(await send(1)).toBe(0);
    expect(await send(-1)).toBe(0); // started
    const [soon, day] = await inbox(host.client);
    expect(day!.title).toBe("“Reminder picnic” starts in about a day");
    expect(day!.body).toContain("Yaba, Lagos · You're hosting");
    expect(day!.link).toBe(`/app/activities/${id}`);
    expect(soon!.title).toBe("“Reminder picnic” starts in about 2 hours");
    expect((await inbox(guest.client))[0]!.body).toContain("You're going");
    expect(await inbox(waiting.client)).toHaveLength(0); // never approved

    // A new start time earns new reminders; a cancelled activity sends none.
    await app.db.asService((q) => q.query(`update public.activities set starts_at = starts_at + interval '1 day' where id = $1`, [id]));
    expect(await send(-1)).toBe(2);
    await host.client.ok(`mutation($a: ID!) { cancelActivity(activityId: $a, reason: "Rain") { id } }`, { a: id });
    expect(await send(-22.5)).toBe(0);
  });

  it("skips a reminder whose time had passed when the person joined", async () => {
    const host = await registerAndOnboard(app, { name: "Lastminute" });
    const start = Date.now() + 10 * 3_600_000;
    await create(host.client, { startsAt: new Date(start).toISOString() });
    const pubsub = createPubSub<PubSubTopics>();
    expect(await sendActivityReminders(app.db, pubsub, new Date(start - 9 * 3_600_000))).toBe(0);
    expect(await sendActivityReminders(app.db, pubsub, new Date(start - 3_600_000))).toBe(1);
  });

  it("runs the full host approval flow with capacity limits", async () => {
    const host = await registerAndOnboard(app, { name: "Host" });
    const guest = await registerAndOnboard(app, { name: "Guest" });
    const other = await registerAndOnboard(app, { name: "Other" });
    const { createActivity } = await create(host.client);
    const id = createActivity.id;

    await guest.client.ok(`mutation($a: ID!) { requestToJoinActivity(activityId: $a, message: "Count me in!") { id } }`, { a: id });
    const hostView = await host.client.ok<{ activity: { pendingRequests: { id: string }[] } }>(DETAIL, { id });
    const requestId = hostView.activity.pendingRequests[0]!.id;
    // The red indicator: only the host has something waiting.
    const waiting = async (c: typeof host.client) => (await c.ok<{ unreadCounts: { activityRequests: number } }>(`{ unreadCounts { activityRequests } }`)).unreadCounts.activityRequests;
    expect(await waiting(host.client)).toBe(1);
    expect(await waiting(guest.client)).toBe(0);

    expect((await other.client.gql(`mutation($r: ID!) { approveActivityRequest(requestId: $r) { id } }`, { r: requestId })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    expect((await other.client.ok<{ activity: { pendingRequests: unknown[]; conversationId: null } }>(DETAIL, { id })).activity).toMatchObject({ pendingRequests: [], conversationId: null });

    await host.client.ok(`mutation($r: ID!) { approveActivityRequest(requestId: $r) { id } }`, { r: requestId });
    expect(await waiting(host.client)).toBe(0);
    const guestView = await guest.client.ok<{ activity: { isParticipant: boolean; conversationId: string | null; status: string; spotsLeft: number } }>(DETAIL, { id });
    expect(guestView.activity.isParticipant).toBe(true);
    expect(guestView.activity.conversationId).toBeTruthy();
    expect(guestView.activity.status).toBe("FULL");

    expect((await other.client.gql(`mutation($a: ID!) { requestToJoinActivity(activityId: $a) { id } }`, { a: id })).errors?.[0]?.message).toMatch(/full/i);

    await guest.client.ok(`mutation($a: ID!) { leaveActivity(activityId: $a) { id } }`, { a: id });
    expect((await host.client.ok<{ activity: { status: string } }>(DETAIL, { id })).activity.status).toBe("OPEN");
  });

  it("rejects exact addresses and past dates", async () => {
    const host = await registerAndOnboard(app, { name: "Careful" });
    const bad = await host.client.gql(`mutation($i: ActivityInput!) { createActivity(input: $i) { id } }`, {
      i: { categoryId, title: "Dinner", description: "Dinner at my place", startsAt: new Date(Date.now() + 86_400_000).toISOString(), areaLabel: "15 Allen Avenue", city: "Lagos", maxParticipants: 4, intention: "FRIENDSHIP" },
    });
    expect(bad.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("keeps dating activities away from friendship-only members", async () => {
    const host = await registerAndOnboard(app, { name: "Romeo" });
    const friendOnly = await registerAndOnboard(app, { name: "Platonic", dating: false, intentions: ["FRIENDSHIP"] });
    const { createActivity } = await create(host.client, { intention: "DATING", maxParticipants: 6 });
    const res = await friendOnly.client.gql(`mutation($a: ID!) { requestToJoinActivity(activityId: $a) { id } }`, { a: createActivity.id });
    expect(res.errors?.[0]?.message).toMatch(/dating activity/);
  });

  it("lets anyone report an activity and notifies participants on cancellation", async () => {
    const host = await registerAndOnboard(app, { name: "Canceller" });
    const guest = await registerAndOnboard(app, { name: "Attendee" });
    const { createActivity } = await create(host.client, { maxParticipants: 5 });
    await guest.client.ok(`mutation($a: ID!) { reportActivity(activityId: $a, reason: SPAM, details: "test") { id } }`, { a: createActivity.id });
    const reqs = await host.client.ok<{ activity: { pendingRequests: { id: string }[] } }>(DETAIL, { id: createActivity.id });
    expect(reqs.activity.pendingRequests).toHaveLength(0);
    await guest.client.ok(`mutation($a: ID!) { requestToJoinActivity(activityId: $a) { id } }`, { a: createActivity.id });
    const r = await host.client.ok<{ activity: { pendingRequests: { id: string }[] } }>(DETAIL, { id: createActivity.id });
    await host.client.ok(`mutation($r: ID!) { approveActivityRequest(requestId: $r) { id } }`, { r: r.activity.pendingRequests[0]!.id });
    await host.client.ok(`mutation($a: ID!) { cancelActivity(activityId: $a, reason: "Venue closed") { status } }`, { a: createActivity.id });
    const n = await guest.client.ok<{ notifications: { nodes: { kind: string }[] } }>(`{ notifications { nodes { kind } } }`);
    expect(n.notifications.nodes.map((x) => x.kind)).toContain("ACTIVITY_CANCELLED");
  });
});

describe("trust & safety and admin authorisation", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp({ seed: true });
  });
  afterAll(() => app.close());

  it("denies admin operations to ordinary members", async () => {
    const member = await registerAndOnboard(app, { name: "Member" });
    for (const q of [`{ adminStats { totalUsers } }`, `{ moderationQueue { nodes { id } } }`, `{ adminUsers { nodes { email } } }`, `{ verificationQueue { id } }`]) {
      expect((await member.client.gql(q)).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    }
  });

  it("gives moderators masked emails and keeps bans and audit logs admin-only", async () => {
    const mod = await demo(app, "moderator");
    const users = await mod.ok<{ adminUsers: { nodes: { email: string }[] } }>(`{ adminUsers(search: "Amara") { nodes { email } } }`);
    expect(users.adminUsers.nodes[0]!.email).toMatch(/^a\*\*\*@/);
    const kenny = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.users where email like 'kenny@%'`)))!.id;
    expect((await mod.gql(`mutation($u: ID!) { banUser(userId: $u, reason: "spam") { id } }`, { u: kenny })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    expect((await mod.gql(`{ auditLogs { nodes { id } } }`)).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    const admin = await demo(app, "admin");
    const full = await admin.ok<{ adminUsers: { nodes: { email: string }[] } }>(`{ adminUsers(search: "amara@") { nodes { email } } }`);
    expect(full.adminUsers.nodes[0]!.email).toBe("amara@demo.softlifematch.example");
  });

  it("resolves a report with a documented suspension that takes effect immediately", async () => {
    const offender = await registerAndOnboard(app, { name: "Offender" });
    const reporter = await registerAndOnboard(app, { name: "Reporter" });
    const report = await reporter.client.ok<{ reportUser: { id: string } }>(`mutation($u: ID!) { reportUser(input: { userId: $u, reason: HARASSMENT, details: "Rude messages" }) { id } }`, { u: offender.id });
    const dup = await reporter.client.ok<{ reportUser: { id: string } }>(`mutation($u: ID!) { reportUser(input: { userId: $u, reason: HARASSMENT }) { id } }`, { u: offender.id });
    expect(dup.reportUser.id).toBe(report.reportUser.id);

    const mod = await demo(app, "moderator");
    await mod.ok(`mutation($r: ID!) { reviewReport(reportId: $r, decision: SUSPEND, note: "Confirmed harassment", suspendDays: 7) { status } }`, { r: report.reportUser.id });
    const blocked = await offender.client.gql(`{ discoverProfiles { cards { mode } } }`);
    expect(blocked.errors?.[0]?.extensions?.code).toBe("ACCOUNT_RESTRICTED");
    const me = await offender.client.ok<{ me: { status: string } }>(`{ me { status } }`);
    expect(me.me.status).toBe("SUSPENDED");

    const admin = await demo(app, "admin");
    const logs = await admin.ok<{ auditLogs: { nodes: { action: string }[] } }>(`{ auditLogs(first: 50) { nodes { action } } }`);
    expect(logs.auditLogs.nodes.map((l) => l.action)).toEqual(expect.arrayContaining(["moderation.suspend", "moderation.report_reviewed"]));
    const myReports = await reporter.client.ok<{ myReports: { status: string }[] }>(`{ myReports { status } }`);
    expect(myReports.myReports[0]!.status).toBe("ACTIONED");
  });

  it("only shows a verified badge after a moderator approves", async () => {
    const mod = await demo(app, "moderator");
    const queue = await mod.ok<{ verificationQueue: { id: string; user: { id: string } }[] }>(`{ verificationQueue { id user { id } } }`);
    const item = queue.verificationQueue[0]!;
    const member = await registerAndOnboard(app, { name: "Viewer" });
    const before = await member.client.ok<{ profile: { isPhotoVerified: boolean } }>(`query($id: ID!) { profile(id: $id) { isPhotoVerified } }`, { id: item.user.id });
    expect(before.profile.isPhotoVerified).toBe(false);
    await mod.ok(`mutation($r: ID!) { reviewVerification(recordId: $r, approve: true, note: "Pose matches") { status } }`, { r: item.id });
    const after = await member.client.ok<{ profile: { isPhotoVerified: boolean } }>(`query($id: ID!) { profile(id: $id) { isPhotoVerified } }`, { id: item.user.id });
    expect(after.profile.isPhotoVerified).toBe(true);

    // Approved members stay listed as verified, and leave the waiting list.
    const lists = await mod.ok<{ verificationQueue: { user: { id: string } }[]; verifiedMembers: { user: { id: string; photoVerified: boolean } }[] }>(
      `{ verificationQueue { user { id } } verifiedMembers { user { id photoVerified } } }`,
    );
    expect(lists.verificationQueue.some((v) => v.user.id === item.user.id)).toBe(false);
    expect(lists.verifiedMembers.find((v) => v.user.id === item.user.id)?.user.photoVerified).toBe(true);
    expect((await member.client.gql(`{ verifiedMembers { id } }`)).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });

  it("deletes an account permanently, along with everything in it", async () => {
    const leaver = await registerAndOnboard(app, { name: "Leaver" });
    const watcher = await registerAndOnboard(app, { name: "Watcher" });
    await leaver.client.ok(LIKE, { input: { profileId: watcher.id, mode: "FRIENDSHIP" } });
    await watcher.client.ok(LIKE, { input: { profileId: leaver.id, mode: "FRIENDSHIP" } });
    expect((await leaver.client.gql(`mutation { deleteAccount(confirmation: "yes") }`)).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    await leaver.client.ok(`mutation { deleteAccount(confirmation: "DELETE") }`);
    expect((await leaver.client.ok<{ me: null }>(`{ me { id } }`)).me).toBeNull();
    expect((await watcher.client.ok<{ profile: null }>(`query($id: ID!) { profile(id: $id) { id } }`, { id: leaver.id })).profile).toBeNull();
    expect((await watcher.client.ok<{ myMatches: { nodes: unknown[] } }>(`{ myMatches { nodes { id } } }`)).myMatches.nodes).toHaveLength(0);
    await watcher.client.ok(`{ conversations { nodes { id title } } }`);
    const left = await app.db.asService((q) =>
      q.one(`select (select count(*)::int from auth.users where id = $1) as identity, (select count(*)::int from public.users where id = $1) as account,
                    (select count(*)::int from public.profiles where user_id = $1) as profile`, [leaver.id]),
    );
    expect(left).toEqual({ identity: 0, account: 0, profile: 0 });
    // The address can be used again.
    await app.client().ok(REGISTER, { input: { email: leaver.email, password: "softlife-pass-123", displayName: "Back", dateOfBirth: "1998-05-12", acceptTerms: true } });
  });
});

describe("connection journey, challenges and chemistry", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp({ seed: true });
  });
  afterAll(() => app.close());

  async function pair(mode: "DATING" | "FRIENDSHIP") {
    const a = await registerAndOnboard(app, { name: "Jay", city: "Kano" });
    const b = await registerAndOnboard(app, { name: "Kay", city: "Kano" });
    await a.client.ok(LIKE, { input: { profileId: b.id, mode } });
    const m = await b.client.ok<{ sendLike: { match: { id: string } } }>(LIKE, { input: { profileId: a.id, mode } });
    return { a, b, matchId: m.sendLike.match.id };
  }

  const JOURNEY = `query($m: ID!) { connectionJourney(matchId: $m) { stage relationshipStatus proposedStatus proposedByMe milestones { key achieved confirmedByMe confirmedByThem } } }`;

  it("keeps challenge answers hidden until both people finish", async () => {
    const { a, b, matchId } = await pair("FRIENDSHIP");
    const challenge = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.challenges where slug = 'would-you-rather'`)))!.id;
    const run = await a.client.ok<{ startChallenge: { id: string } }>(`mutation($c: ID!, $m: ID!) { startChallenge(challengeId: $c, matchId: $m) { id } }`, { c: challenge, m: matchId });
    const answers = [
      { key: "w1", answer: "Travel the world" },
      { key: "w2", answer: "Chef" },
      { key: "w3", answer: "Relive the best" },
    ];
    await a.client.ok(`mutation($r: ID!, $a: [ChallengeAnswerInput!]!) { completeChallenge(runId: $r, answers: $a) { id } }`, { r: run.startChallenge.id, a: answers });
    const RUNS = `query($m: ID!) { challengeRuns(matchId: $m) { iCompleted partnerCompleted partnerAnswers { key answer } completedAt } }`;
    const bBefore = await b.client.ok<{ challengeRuns: { partnerAnswers: unknown[]; partnerCompleted: boolean }[] }>(RUNS, { m: matchId });
    expect(bBefore.challengeRuns[0]).toMatchObject({ partnerCompleted: true, partnerAnswers: [] });
    expect((await b.client.gql(`mutation($r: ID!, $a: [ChallengeAnswerInput!]!) { completeChallenge(runId: $r, answers: $a) { id } }`, { r: run.startChallenge.id, a: [{ key: "w1", answer: "Not an option" }] })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    await b.client.ok(`mutation($r: ID!, $a: [ChallengeAnswerInput!]!) { completeChallenge(runId: $r, answers: $a) { id } }`, { r: run.startChallenge.id, a: answers.map((x) => ({ ...x, answer: x.key === "w2" ? "Driver" : x.answer })) });
    const bAfter = await b.client.ok<{ challengeRuns: { partnerAnswers: { answer: string }[]; completedAt: string | null }[] }>(RUNS, { m: matchId });
    expect(bAfter.challengeRuns[0]!.partnerAnswers).toHaveLength(3);
    expect(bAfter.challengeRuns[0]!.completedAt).toBeTruthy();
    const j = await a.client.ok<{ connectionJourney: { milestones: { key: string; achieved: boolean }[] } }>(JOURNEY, { m: matchId });
    expect(j.connectionJourney.milestones.find((x) => x.key === "FIRST_CHALLENGE")!.achieved).toBe(true);
  });

  it("requires both people to confirm milestones and labels", async () => {
    const { a, b, matchId } = await pair("DATING");
    await a.client.ok(`mutation($m: ID!) { confirmMilestone(matchId: $m, key: FIRST_DATE_PLANNED, confirmed: true) { stage } }`, { m: matchId });
    let j = await b.client.ok<{ connectionJourney: { stage: number; milestones: { key: string; achieved: boolean; confirmedByThem: boolean }[] } }>(JOURNEY, { m: matchId });
    const planned = j.connectionJourney.milestones.find((x) => x.key === "FIRST_DATE_PLANNED")!;
    expect(planned).toMatchObject({ achieved: false, confirmedByThem: true });
    expect(j.connectionJourney.stage).toBe(1);
    await b.client.ok(`mutation($m: ID!) { confirmMilestone(matchId: $m, key: FIRST_DATE_PLANNED, confirmed: true) { stage } }`, { m: matchId });
    j = await b.client.ok(JOURNEY, { m: matchId });
    expect(j.connectionJourney.milestones.find((x) => x.key === "FIRST_DATE_PLANNED")!.achieved).toBe(true);

    await a.client.ok(`mutation($m: ID!) { updateRelationshipStatus(matchId: $m, status: EXCLUSIVE) { proposedStatus } }`, { m: matchId });
    const pending = await b.client.ok<{ connectionJourney: { relationshipStatus: string; proposedStatus: string; proposedByMe: boolean } }>(JOURNEY, { m: matchId });
    expect(pending.connectionJourney).toMatchObject({ relationshipStatus: "NONE", proposedStatus: "EXCLUSIVE", proposedByMe: false });
    const accepted = await b.client.ok<{ respondToRelationshipStatus: { relationshipStatus: string; stage: number } }>(`mutation($m: ID!) { respondToRelationshipStatus(matchId: $m, accept: true) { relationshipStatus stage } }`, { m: matchId });
    expect(accepted.respondToRelationshipStatus).toEqual({ relationshipStatus: "EXCLUSIVE", stage: 6 });
  });

  it("doesn't allow romantic labels on friendship connections, or journey access to outsiders", async () => {
    const { a, matchId } = await pair("FRIENDSHIP");
    expect((await a.client.gql(`mutation($m: ID!) { updateRelationshipStatus(matchId: $m, status: EXCLUSIVE) { stage } }`, { m: matchId })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    const outsider = await registerAndOnboard(app, { name: "Nosy" });
    expect((await outsider.client.gql(JOURNEY, { m: matchId })).errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
  });

  it("runs a consent-gated chemistry session to a match", async () => {
    await app.db.asService((q) => q.query(`delete from public.chemistry_queue`));
    const one = await registerAndOnboard(app, { name: "Uche", city: "Jos" });
    const two = await registerAndOnboard(app, { name: "Ify", city: "Jos", gender: "MAN" });
    const START = `mutation { startChemistrySession { queued session { id } } }`;
    type Start = { startChemistrySession: { session: { id: string } | null; queued: boolean } };
    expect((await one.client.ok<Start>(START)).startChemistrySession.queued).toBe(true);
    const id = (await two.client.ok<Start>(START)).startChemistrySession.session!.id;
    const SESSION = `query($id: ID!) { chemistrySession(id: $id) { stage partner { revealed profile { id } } prompts { key kind options optional myAnswer partnerAnswer } } }`;
    type S = { chemistrySession: { stage: string; partner: { revealed: boolean; profile: { id: string } | null }; prompts: { key: string; kind: string; options: string[]; optional: boolean; myAnswer: string | null; partnerAnswer: string | null }[] } };
    const view = async (who: typeof one) => (await who.client.ok<S>(SESSION, { id })).chemistrySession;

    let s = await view(one);
    expect(s.partner.profile).toBeNull();
    const handle = await one.client.gql(`mutation($s: ID!) { submitChemistryAnswer(sessionId: $s, questionKey: "intro", answer: "find me @mytag") { stage } }`, { s: id });
    expect(handle.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");

    for (let guard = 0; guard < 6 && s.stage !== "REVEAL"; guard++) {
      for (const who of [one, two]) {
        for (const p of (await view(who)).prompts) {
          if (p.myAnswer) continue;
          const answer = p.kind === "CHOICE" ? p.options[0]! : "A thoughtful anonymous answer";
          await who.client.ok(`mutation($s: ID!, $k: String!, $a: String!) { submitChemistryAnswer(sessionId: $s, questionKey: $k, answer: $a) { stage } }`, { s: id, k: p.key, a: answer });
        }
      }
      for (const who of [one, two]) await who.client.ok(`mutation($s: ID!) { advanceChemistryStage(sessionId: $s) { stage } }`, { s: id });
      s = await view(one);
    }
    expect(s.stage).toBe("REVEAL");
    expect((await one.client.gql(`mutation($s: ID!) { acceptChemistryConnection(sessionId: $s) { stage } }`, { s: id })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    await one.client.ok(`mutation($s: ID!) { revealProfile(sessionId: $s) { stage } }`, { s: id });
    expect((await view(one)).partner.profile).toBeNull();
    await two.client.ok(`mutation($s: ID!) { revealProfile(sessionId: $s) { stage } }`, { s: id });
    expect((await view(one)).partner.profile).not.toBeNull();
    await one.client.ok(`mutation($s: ID!) { acceptChemistryConnection(sessionId: $s) { stage } }`, { s: id });
    const done = await two.client.ok<{ acceptChemistryConnection: { stage: string; matchId: string } }>(`mutation($s: ID!) { acceptChemistryConnection(sessionId: $s) { stage matchId } }`, { s: id });
    expect(done.acceptChemistryConnection.stage).toBe("CONNECTED");
    expect(done.acceptChemistryConnection.matchId).toBeTruthy();
  });
});
