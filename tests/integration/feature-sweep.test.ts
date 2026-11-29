import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { Kind, parse, print, type DefinitionNode, type FragmentDefinitionNode } from "graphql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { storeLocalUpload } from "@/server/services/storage";
import { createTestApp, registerAndOnboard, type TestApp, type TestClient } from "../helpers/app";

/** Pulls every operation out of the client documents, with the fragments it needs. */
function clientOperations() {
  const sources = ["fragments", "account", "connect", "engage", "trust"].map((f) =>
    readFileSync(path.resolve(import.meta.dirname, `../../src/graphql/documents/${f}.ts`), "utf8"),
  );
  const defs: DefinitionNode[] = sources.flatMap((src) => [...src.matchAll(/graphql\(`([\s\S]*?)`\)/g)].flatMap((m) => parse(m[1]!, { noLocation: true }).definitions));
  const fragments = new Map(defs.filter((d): d is FragmentDefinitionNode => d.kind === Kind.FRAGMENT_DEFINITION).map((d) => [d.name.value, d]));
  const out = new Map<string, string>();
  for (const d of defs) {
    if (d.kind !== Kind.OPERATION_DEFINITION) continue;
    const used = new Set<string>();
    const walk = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      const n = node as { kind?: string; name?: { value: string } };
      if (n.kind === Kind.FRAGMENT_SPREAD && !used.has(n.name!.value)) {
        used.add(n.name!.value);
        walk(fragments.get(n.name!.value));
      }
      for (const v of Object.values(node)) walk(v);
    };
    walk(d);
    out.set(d.name!.value, [d, ...[...used].map((u) => fragments.get(u)!)].map((x) => print(x)).join("\n"));
  }
  return out;
}

const ops = clientOperations();
const op = (name: string) => {
  const q = ops.get(name);
  if (!q) throw new Error(`No client operation called ${name}`);
  return q;
};

describe("every screen's queries work for the demo accounts", () => {
  let app: TestApp;
  const clients = {} as Record<"member" | "admin", TestClient>;
  beforeAll(async () => {
    app = await createTestApp({ seed: true });
    for (const a of ["member", "admin"] as const) {
      clients[a] = app.client();
      await clients[a].ok(`mutation($a: String) { demoLogin(account: $a) { viewer { id } } }`, { a });
    }
  });
  afterAll(() => app.close());

  const memberQueries: [string, Record<string, unknown>?][] = [
    ["AppShell"], ["AppConfig"], ["Onboarding"], ["Home"], ["Notifications"], ["UnreadCounts"], ["Discover", { mode: "COMBINED", limit: 12 }],
    ["Matches"], ["Conversations"], ["Activities"], ["ActivityCategories"], ["Chemistry"], ["Moments", { scope: "EVERYONE" }], ["Gifts"], ["LoveDna"],
    ["VibeCheck"], ["Cupid"], ["DoubleDates"], ["MyProfile"], ["Premium"], ["Settings"],
  ];
  it.each(memberQueries)("%s", async (name, variables) => {
    await clients.member.ok(op(name), variables ?? {});
  });

  it("detail screens", async () => {
    const m = clients.member;
    const matches = await m.ok<{ myMatches: { nodes: { id: string; conversationId: string; otherProfile: { id: string } }[] } }>(op("Matches"));
    for (const n of matches.myMatches.nodes) {
      await m.ok(op("MatchDetail"), { id: n.id });
      await m.ok(op("Conversation"), { id: n.conversationId });
      await m.ok(op("Profile"), { id: n.otherProfile.id });
      await m.ok(op("Compatibility"), { profileId: n.otherProfile.id });
    }
    const acts = await m.ok<{ activities: { nodes: { id: string }[] } }>(op("Activities"));
    for (const a of acts.activities.nodes) await m.ok(op("ActivityDetail"), { id: a.id });
    const moments = await m.ok<{ moments: { nodes: { id: string }[] } }>(op("Moments"), { scope: "EVERYONE" });
    await m.ok(op("MomentComments"), { id: moments.moments.nodes[0]!.id });
  });

  const adminQueries = ["AdminDashboard", "AdminFinance", "ModerationQueue", "AdminUsers", "VerificationQueue", "AuditLogs"];
  it.each(adminQueries)("admin %s", async (name) => {
    await clients.admin.ok(op(name), name === "ModerationQueue" ? { status: "OPEN" } : {});
  });
});

describe("remaining member actions", () => {
  let app: TestApp;
  let a: Awaited<ReturnType<typeof registerAndOnboard>>;
  let b: Awaited<ReturnType<typeof registerAndOnboard>>;
  beforeAll(async () => {
    app = await createTestApp();
    a = await registerAndOnboard(app, { name: "Ada" });
    b = await registerAndOnboard(app, { name: "Bola" });
  });
  afterAll(async () => {
    await app.close();
    rmSync(path.resolve(app.env.LOCAL_UPLOAD_DIR), { recursive: true, force: true });
  });

  it("answers the Vibe Check and can change the answer the same day", async () => {
    const d = await a.client.ok<{ dailyVibeCheck: { questions: { id: string }[] } }>(op("VibeCheck"));
    const id = d.dailyVibeCheck.questions[0]!.id;
    const first = await a.client.ok<{ answerVibeCheck: { question: { myChoice: string }; streak: { currentCount: number } } }>(op("AnswerVibeCheck"), { questionId: id, choice: "A" });
    expect(first.answerVibeCheck.streak.currentCount).toBe(1);
    const second = await a.client.ok<{ answerVibeCheck: { question: { myChoice: string } } }>(op("AnswerVibeCheck"), { questionId: id, choice: "B" });
    expect(second.answerVibeCheck.question.myChoice).toBe("B");
  });

  it("continues a streak from yesterday (dates are read as calendar dates)", async () => {
    await app.db.asService((q) => q.query(`update public.streaks set current_count = 4, longest_count = 4, last_activity_on = current_date - 1 where user_id = $1 and kind = 'VIBE_CHECK'`, [a.id]));
    const d = await a.client.ok<{ dailyVibeCheck: { questions: { id: string }[]; streak: { currentCount: number } } }>(op("VibeCheck"));
    expect(d.dailyVibeCheck.streak.currentCount).toBe(4);
    const r = await a.client.ok<{ answerVibeCheck: { streak: { currentCount: number; activeToday: boolean } } }>(op("AnswerVibeCheck"), { questionId: d.dailyVibeCheck.questions[1]!.id, choice: "A" });
    expect(r.answerVibeCheck.streak).toMatchObject({ currentCount: 5, activeToday: true });
  });

  it("passes a profile (twice) so it stops appearing", async () => {
    await a.client.ok(op("PassProfile"), { profileId: b.id, mode: "DATING" });
    await a.client.ok(op("PassProfile"), { profileId: b.id, mode: "DATING" });
    const d = await a.client.ok<{ discoverProfiles: { cards: { profile: { id: string } }[] } }>(op("Discover"), { mode: "DATING" });
    expect(d.discoverProfiles.cards.map((c) => c.profile.id)).not.toContain(b.id);
  });

  it("posts, reacts, votes (and changes the vote), comments, and deletes moments", async () => {
    const created = await a.client.ok<{ createMoment: { id: string } }>(op("CreateMoment"), { input: { kind: "POLL", body: "Beach or rooftop?", pollOptions: ["Beach", "Rooftop"], visibility: "PUBLIC" } });
    const momentId = created.createMoment.id;
    await b.client.ok(op("ReactToMoment"), { momentId, reaction: "LOVE" });
    await b.client.ok(op("ReactToMoment"), { momentId, reaction: "FIRE" });
    await b.client.ok(op("VoteInPoll"), { momentId, optionIndex: 0 });
    const v = await b.client.ok<{ voteInPoll: { myVote: number } }>(op("VoteInPoll"), { momentId, optionIndex: 1 });
    expect(v.voteInPoll.myVote).toBe(1);
    await b.client.ok(op("CommentOnMoment"), { momentId, body: "Rooftop for me" });
    await b.client.ok(op("ReportMoment"), { momentId, reason: "SPAM" });
    await a.client.ok(op("CreateMoment"), { input: { kind: "TEXT", body: "24 hours only", visibility: "CONNECTIONS", isStory: true } });
    expect((await b.client.gql(op("DeleteMoment"), { momentId })).errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
    await a.client.ok(op("DeleteMoment"), { momentId });
  });

  it("uploads a profile photo through a signed URL and rejects disguised files", async () => {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    const target = await a.client.ok<{ createUpload: { token: string } }>(op("CreateUpload"), { input: { purpose: "PROFILE_PHOTO", contentType: "image/png", sizeBytes: png.length } });
    await expect(storeLocalUpload(target.createUpload.token, "image/png", Buffer.from("<script>alert(1)</script>"))).rejects.toThrow(/don't match/);
    await storeLocalUpload(target.createUpload.token, "image/png", png);
    expect((await b.client.gql(op("UploadProfilePhoto"), { uploadToken: target.createUpload.token })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    const photo = await a.client.ok<{ uploadProfilePhoto: { id: string; url: string } }>(op("UploadProfilePhoto"), { uploadToken: target.createUpload.token });
    expect(photo.uploadProfilePhoto.url).toMatch(/^\/api\/media\//);
    await a.client.ok(op("RemoveProfilePhoto"), { photoId: photo.uploadProfilePhoto.id });
  });

  it("records the voice-intro milestone once both people have one, and sets an anniversary", async () => {
    const x = await registerAndOnboard(app, { name: "Xena" });
    const y = await registerAndOnboard(app, { name: "Yemi" });
    await x.client.ok(op("SendLike"), { input: { profileId: y.id, mode: "DATING" } });
    const m = await y.client.ok<{ sendLike: { match: { id: string } } }>(op("SendLike"), { input: { profileId: x.id, mode: "DATING" } });
    const achieved = async () =>
      (await app.db.asService((q) => q.query(`select 1 from public.connection_milestones where match_id = $1 and key = 'VOICE_INTROS'`, [m.sendLike.match.id]))).length;
    const mp3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(64)]);
    for (const [person, expected] of [[x, 0], [y, 1]] as const) {
      const t = await person.client.ok<{ createUpload: { token: string } }>(op("CreateUpload"), { input: { purpose: "VOICE_INTRO", contentType: "audio/mpeg", sizeBytes: mp3.length } });
      await storeLocalUpload(t.createUpload.token, "audio/mpeg", mp3);
      await person.client.ok(op("SetVoiceIntro"), { uploadToken: t.createUpload.token });
      expect(await achieved()).toBe(expected);
    }
    const set = await x.client.ok<{ setAnniversary: { anniversaryOn: string } }>(op("SetAnniversary"), { matchId: m.sendLike.match.id, date: "2026-02-14" });
    expect(set.setAnniversary.anniversaryOn).toBe("2026-02-14");
  });

  it("lets a host create, edit and see an updated activity", async () => {
    const categoryId = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.activity_categories where slug = 'food'`)))!.id;
    const input = { categoryId, title: "Suya tasting", description: "Three spots, honest ratings.", startsAt: new Date(Date.now() + 86_400_000).toISOString(), areaLabel: "Yaba", city: "Lagos", maxParticipants: 6, intention: "FRIENDSHIP" };
    const c = await a.client.ok<{ createActivity: { id: string } }>(op("CreateActivity"), { input });
    await a.client.ok(op("UpdateActivity"), { id: c.createActivity.id, input: { ...input, title: "Suya crawl", maxParticipants: 8 } });
    const d = await a.client.ok<{ activity: { title: string; maxParticipants: number; status: string } }>(op("ActivityDetail"), { id: c.createActivity.id });
    expect(d.activity).toMatchObject({ title: "Suya crawl", maxParticipants: 8, status: "OPEN" });
    expect((await b.client.gql(op("UpdateActivity"), { id: c.createActivity.id, input })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });

  it("edits the profile, intentions, interests, prompts, privacy and preferences", async () => {
    await a.client.ok(op("UpdateProfile"), { input: { bio: "A new and improved bio for testing.", lifestyle: [{ key: "smoking", value: "Never" }] } });
    await a.client.ok(op("SetIntentions"), { intentions: ["SERIOUS"], energyLevels: [9] });
    const i = await a.client.ok<{ interests: { id: string }[] }>(op("MyProfile"));
    await a.client.ok(op("SetInterests"), { interestIds: i.interests.slice(0, 4).map((x) => x.id) });
    await a.client.ok(op("UpsertPrompts"), { prompts: [{ key: "green_flag", answer: "Kindness." }] });
    await a.client.ok(op("UpdatePrivacy"), { input: { showAge: false, streaksEnabled: false } });
    await a.client.ok(op("UpdatePreferences"), { input: { mode: "DATING", discoverable: true, minAge: 22, maxAge: 40, genders: [], maxDistanceKm: null, sameCountryOnly: true, acceptableIntentions: [] } });
    await a.client.ok(op("SwitchMode"), { mode: "FRIENDSHIP" });
    await a.client.ok(op("GenerateBio"), { input: { tone: "warm" } });
  });

  it("completes the Love DNA quiz and shares the card only when enabled", async () => {
    const q = await a.client.ok<{ loveDnaQuestions: { id: string; kind: string; choices: { value: string }[] }[] }>(op("LoveDna"));
    const answers = q.loveDnaQuestions.map((x) => (x.kind === "SCALE" ? { questionId: x.id, scale: 4 } : x.kind === "MULTI" ? { questionId: x.id, values: [x.choices[0]!.value] } : { questionId: x.id, value: x.choices[0]!.value }));
    await a.client.ok(op("SubmitLoveDnaAnswers"), { answers });
    await a.client.ok(op("CalculateLoveDna"));
    const mine = await a.client.ok<{ myLoveDna: { shareUrl: string } }>(op("LoveDna"));
    const slug = mine.myLoveDna.shareUrl.split("/").pop()!;
    expect((await app.client().ok<{ publicLoveDna: null }>(op("PublicLoveDna"), { slug })).publicLoveDna).toBeNull();
    await a.client.ok(op("UpdateLoveDnaPrivacy"), { visibility: "EVERYONE", sharePublicly: true });
    expect((await app.client().ok<{ publicLoveDna: { displayName: string } }>(op("PublicLoveDna"), { slug })).publicLoveDna.displayName).toBe("Ada");
  });

  it("runs friendship, messaging, gifting, communities, double dates and check-ins", async () => {
    const c = await registerAndOnboard(app, { name: "Chika" });
    await c.client.ok(op("SendLike"), { input: { profileId: b.id, mode: "FRIENDSHIP" } });
    const m = await b.client.ok<{ sendLike: { match: { id: string; conversationId: string } } }>(op("SendLike"), { input: { profileId: c.id, mode: "FRIENDSHIP" } });
    const { conversationId, id: matchId } = m.sendLike.match;
    const sent = await c.client.ok<{ sendMessage: { id: string } }>(op("SendMessage"), { input: { conversationId, body: "Hi friend", clientId: "sweep-msg-0001", kind: "TEXT" } });
    await b.client.ok(op("MarkRead"), { conversationId });
    await b.client.ok(op("SetTyping"), { conversationId, typing: true });
    await b.client.ok(op("ReportMessage"), { messageId: sent.sendMessage.id, reason: "SPAM" });
    await c.client.ok(op("DeleteMessage"), { messageId: sent.sendMessage.id });
    await c.client.ok(op("ConversationStarters"), { matchId });
    await c.client.ok(op("DateIdeas"), { input: { matchId } });
    await c.client.ok(op("ExplainCompatibility"), { profileId: b.id });

    const inv = await c.client.ok<{ claimWeeklyGifts: { items: { gift: { id: string } }[] } }>(op("ClaimWeeklyGifts"));
    const hug = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.gifts where slug = 'hug'`)))!.id;
    expect(inv.claimWeeklyGifts.items.length).toBeGreaterThan(0);
    const g = await c.client.ok<{ sendGift: { id: string } }>(op("SendGift"), { input: { recipientId: b.id, giftId: hug, idempotencyKey: "sweep-gift-0001" } });
    await b.client.ok(op("ReceiveGift"), { transactionId: g.sendGift.id, showOnProfile: true });

    const communities = await c.client.ok<{ discoverCommunities: { id: string }[] }>(op("Activities"));
    await c.client.ok(op("JoinCommunity"), { communityId: communities.discoverCommunities[0]!.id });
    await c.client.ok(op("LeaveCommunity"), { communityId: communities.discoverCommunities[0]!.id });

    const group = await c.client.ok<{ createDoubleDateGroup: { id: string } }>(op("CreateDoubleDateGroup"), { input: { name: "Brunch duo", friendId: b.id } });
    await b.client.ok(op("RespondDoubleDate"), { groupId: group.createDoubleDateGroup.id, accept: true });
    await b.client.ok(op("DoubleDates"));
    await b.client.ok(op("LeaveDoubleDateGroup"), { groupId: group.createDoubleDateGroup.id });

    const check = await c.client.ok<{ scheduleSafetyCheckin: { id: string } }>(op("ScheduleCheckin"), { input: { label: "Coffee in Yaba", checkInAt: new Date(Date.now() + 3_600_000).toISOString() } });
    await c.client.ok(op("ConfirmCheckin"), { id: check.scheduleSafetyCheckin.id });

    await b.client.ok(op("SendCompliment"), { profileId: c.id, body: "Great energy!" });
    const compliments = await c.client.ok<{ myCompliments: { id: string }[] }>(op("MyProfile"));
    await c.client.ok(op("HideCompliment"), { id: compliments.myCompliments[0]!.id, report: true });
    await c.client.ok(op("MarkNotificationRead"), { id: null });
    await c.client.ok(op("Unmatch"), { matchId });
  });
});
