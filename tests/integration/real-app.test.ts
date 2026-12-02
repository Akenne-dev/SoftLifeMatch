import { generateKeyPair, SignJWT } from "jose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { beginGoogleSignIn, findGoogleAccount, finishGoogleSignIn, GOOGLE_SIGNUP_COOKIE, sealGoogleSignup } from "@/server/auth/google";
import { createTestApp, lastMessageTo, registerAndOnboard, REGISTER, tokenFrom, uniqueEmail, type TestApp } from "../helpers/app";

type Member = Awaited<ReturnType<typeof registerAndOnboard>>;

const LIKE = `mutation($p: ID!, $m: ConnectionMode!) { sendLike(input: { profileId: $p, mode: $m }) { isNewMatch match { id conversationId } } }`;
const code = (r: { errors?: { extensions?: { code?: string } }[] }) => r.errors?.[0]?.extensions?.code;
const nextSecond = () => new Promise((r) => setTimeout(r, 1100));

describe("email confirmation", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("sends a link on sign-up that confirms the address", async () => {
    const email = uniqueEmail("confirm");
    const client = app.client();
    await client.ok(REGISTER, { input: { email, password: "softlife-pass-123", displayName: "Ada", dateOfBirth: "1998-05-12", acceptTerms: true } });
    await app.client().ok(`mutation($t: String!) { verifyEmail(token: $t) { id } }`, { t: tokenFrom(lastMessageTo(email)) });
    expect((await client.ok<{ me: { emailVerified: boolean } }>(`{ me { emailVerified } }`)).me.emailVerified).toBe(true);
  });

  it("makes a listed address an admin only after it is confirmed", async () => {
    const client = app.client();
    await client.ok(REGISTER, { input: { email: "boss@example.com", password: "softlife-pass-123", displayName: "Boss", dateOfBirth: "1985-05-12", acceptTerms: true } });
    expect((await client.ok<{ me: { role: string } }>(`{ me { role } }`)).me.role).toBe("USER");
    expect(code(await client.gql(`{ adminStats { totalUsers } }`))).toBe("FORBIDDEN");
    await client.ok(`mutation($t: String!) { verifyEmail(token: $t) { id } }`, { t: tokenFrom(lastMessageTo("boss@example.com")) });
    expect((await client.ok<{ me: { role: string } }>(`{ me { role } }`)).me.role).toBe("ADMIN");
    await client.ok(`{ adminStats { totalUsers } adminActivities { id } adminCommunities { id } adminPhotos { id } }`);
  });
});

describe("Google sign-in", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  async function googleReturns(claims: Record<string, unknown>, options: { tamperState?: boolean; audience?: string } = {}) {
    const start = await beginGoogleSignIn(app.env);
    const url = new URL(start.url);
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const idToken = await new SignJWT({ nonce: url.searchParams.get("nonce"), email_verified: true, ...claims })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuer("https://accounts.google.com")
      .setAudience(options.audience ?? app.env.GOOGLE_CLIENT_ID!)
      .setExpirationTime("5m")
      .sign(privateKey);
    const real = globalThis.fetch;
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) =>
      String(input).startsWith("https://oauth2.googleapis.com/token") ? Response.json({ id_token: idToken }) : real(input, init),
    );
    try {
      const state = options.tamperState ? "someone-else" : url.searchParams.get("state")!;
      return await finishGoogleSignIn(app.env, { code: "abc", state, cookie: start.cookie }, async () => publicKey);
    } finally {
      spy.mockRestore();
    }
  }

  it("asks Google with PKCE and only the basic profile", async () => {
    const url = new URL((await beginGoogleSignIn(app.env)).url);
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:3000/api/auth/google/callback");
  });

  it("accepts a genuine answer and rejects forged or unverified ones", async () => {
    const claims = { sub: "g-1", email: "Ngozi@Example.com", name: "Ngozi A" };
    expect(await googleReturns(claims)).toEqual({ subject: "g-1", email: "ngozi@example.com", name: "Ngozi A" });
    expect(await googleReturns(claims, { tamperState: true })).toBeNull();
    expect(await googleReturns(claims, { audience: "another-app" })).toBeNull();
    expect(await googleReturns({ ...claims, email_verified: false })).toBeNull();
    expect(await googleReturns({ ...claims, nonce: "wrong" })).toBeNull();
  });

  it("creates an adult account from a Google profile, then finds it again", async () => {
    const profile = { subject: "g-new", email: "new.person@example.com", name: "New Person" };
    expect(await findGoogleAccount(app.db, profile)).toBeNull();
    const cookie = `${GOOGLE_SIGNUP_COOKIE}=${(await sealGoogleSignup(app.env, profile)).cookie}`;
    const COMPLETE = `mutation($i: GoogleSignupInput!) { completeGoogleSignup(input: $i) { viewer { id email emailVerified } } }`;
    const input = { displayName: "New", dateOfBirth: "1999-01-01", acceptTerms: true };
    expect(code(await app.client().gql(COMPLETE, { i: input }))).toBe("BAD_USER_INPUT");
    expect(code(await app.client().gql(COMPLETE, { i: { ...input, dateOfBirth: "2015-01-01" } }, { cookie }))).toBe("BAD_USER_INPUT");
    const made = await app.client().gql<{ completeGoogleSignup: { viewer: { id: string; email: string; emailVerified: boolean } } }>(COMPLETE, { i: input }, { cookie });
    expect(made.data!.completeGoogleSignup.viewer).toMatchObject({ email: profile.email, emailVerified: true });
    expect(await findGoogleAccount(app.db, profile)).toBe(made.data!.completeGoogleSignup.viewer.id);
    expect(code(await app.client().gql(COMPLETE, { i: input }, { cookie }))).toBe("CONFLICT");
  });

  it("locks out whoever registered someone else's address once the owner arrives with Google", async () => {
    const squatter = await registerAndOnboard(app, { name: "Squatter" });
    await nextSecond();
    expect(await findGoogleAccount(app.db, { subject: "g-owner", email: squatter.email, name: "Owner" })).toBe(squatter.id);
    expect((await squatter.client.ok<{ me: null }>(`{ me { id } }`)).me).toBeNull();
    const login = await app.client().gql(`mutation($i: LoginInput!) { login(input: $i) { viewer { id } } }`, { i: { email: squatter.email, password: "softlife-pass-123" } });
    expect(code(login)).toBe("UNAUTHENTICATED");
  });

  it("keeps the password of someone who had already confirmed their email", async () => {
    const owner = await registerAndOnboard(app, { name: "Owner" });
    await owner.client.ok(`mutation($t: String!) { verifyEmail(token: $t) { id } }`, { t: tokenFrom(lastMessageTo(owner.email)) });
    expect(await findGoogleAccount(app.db, { subject: "g-kept", email: owner.email, name: "Owner" })).toBe(owner.id);
    await app.client().ok(`mutation($i: LoginInput!) { login(input: $i) { viewer { id } } }`, { i: { email: owner.email, password: "softlife-pass-123" } });
  });
});

describe("what members create", () => {
  let app: TestApp;
  let a: Member;
  let b: Member;
  beforeAll(async () => {
    app = await createTestApp();
    a = await registerAndOnboard(app, { name: "Amara", city: "Rivers" });
    b = await registerAndOnboard(app, { name: "Bayo", city: "Rivers" });
  });
  afterAll(() => app.close());

  it("starts empty: no sample people, activities or communities", async () => {
    const d = await a.client.ok<{ activities: { nodes: unknown[] }; discoverCommunities: unknown[] }>(`{ activities { nodes { id } } discoverCommunities { id } }`);
    expect(d).toEqual({ activities: { nodes: [] }, discoverCommunities: [] });
  });

  it("shows one member's activity to another", async () => {
    const categoryId = (await a.client.ok<{ activityCategories: { id: string }[] }>(`{ activityCategories { id } }`)).activityCategories[0]!.id;
    await a.client.ok(`mutation($i: ActivityInput!) { createActivity(input: $i) { id } }`, {
      i: { categoryId, title: "Boat ride", description: "An evening on the water.", startsAt: new Date(Date.now() + 86_400_000).toISOString(), areaLabel: "Old GRA", city: "Rivers", maxParticipants: 6, intention: "OPEN" },
    });
    const seen = await b.client.ok<{ activities: { nodes: { title: string; host: { displayName: string } }[] } }>(`{ activities { nodes { title host { displayName } } } }`);
    expect(seen.activities.nodes).toEqual([{ title: "Boat ride", host: { displayName: "Amara" } }]);
  });

  it("lets a member start a community that others join and chat in", async () => {
    const made = await a.client.ok<{ createCommunity: { id: string; conversationId: string } }>(
      `mutation { createCommunity(input: { name: "Port Harcourt Readers", description: "One book a month, then we talk.", city: "Rivers" }) { id conversationId } }`,
    );
    const { id, conversationId } = made.createCommunity;
    const SEEN = `{ discoverCommunities { id memberCount isMember isMine conversationId } }`;
    expect((await b.client.ok<{ discoverCommunities: unknown[] }>(SEEN)).discoverCommunities).toEqual([{ id, memberCount: 1, isMember: false, isMine: false, conversationId: null }]);
    expect((await b.client.ok<{ conversation: null }>(`query($c: ID!) { conversation(id: $c) { id } }`, { c: conversationId })).conversation).toBeNull();

    await b.client.ok(`mutation($c: ID!) { joinCommunity(communityId: $c) { id } }`, { c: id });
    await b.client.ok(`mutation($c: ID!) { sendMessage(input: { conversationId: $c, body: "Hello readers", clientId: "hello-readers-1" }) { id } }`, { c: conversationId });
    const chat = await a.client.ok<{ messages: { nodes: { body: string }[] }; conversation: { kind: string; title: string } }>(
      `query($c: ID!) { conversation(id: $c) { kind title } messages(conversationId: $c) { nodes { body } } }`,
      { c: conversationId },
    );
    expect(chat.conversation).toEqual({ kind: "COMMUNITY", title: "Port Harcourt Readers" });
    expect(chat.messages.nodes.map((m) => m.body)).toContain("Hello readers");

    expect(code(await b.client.gql(`mutation($c: ID!) { deleteCommunity(communityId: $c) }`, { c: id }))).toBe("FORBIDDEN");
    await b.client.ok(`mutation($c: ID!) { leaveCommunity(communityId: $c) { id } }`, { c: id });
    expect((await b.client.ok<{ conversation: null }>(`query($c: ID!) { conversation(id: $c) { id } }`, { c: conversationId })).conversation).toBeNull();
    await b.client.ok(`mutation($c: ID!) { reportCommunity(communityId: $c, reason: SPAM) { id } }`, { c: id });
    await a.client.ok(`mutation($c: ID!) { deleteCommunity(communityId: $c) }`, { c: id });
    expect((await b.client.ok<{ discoverCommunities: unknown[] }>(SEEN)).discoverCommunities).toHaveLength(0);
  });

  it("asks six Love DNA questions and needs every answer", async () => {
    const d = await a.client.ok<{ loveDnaQuestions: { id: string; kind: string; choices: { value: string }[] }[] }>(`{ loveDnaQuestions { id kind choices { value } } }`);
    expect(d.loveDnaQuestions).toHaveLength(6);
    const answers = d.loveDnaQuestions.map((q) => (q.kind === "MULTI" ? { questionId: q.id, values: [q.choices[0]!.value] } : q.kind === "SCALE" ? { questionId: q.id, scale: 3 } : { questionId: q.id, value: q.choices[0]!.value }));
    const SUBMIT = `mutation($a: [LoveDnaAnswerInput!]!) { submitLoveDnaAnswers(answers: $a) { questionId } }`;
    const CALCULATE = `mutation { calculateLoveDna { title } }`;
    await a.client.ok(SUBMIT, { a: answers.slice(0, 5) });
    expect(code(await a.client.gql(CALCULATE))).toBe("BAD_USER_INPUT");
    await a.client.ok(SUBMIT, { a: answers });
    await a.client.ok(CALCULATE);
  });

  it("offers every gift as an emoji, including inside the chat", async () => {
    const catalogue = await a.client.ok<{ giftCatalogue: { slug: string; icon: string }[] }>(`{ giftCatalogue { slug icon } }`);
    expect(catalogue.giftCatalogue.length).toBeGreaterThan(10);
    for (const g of catalogue.giftCatalogue) expect(g.icon, g.slug).toMatch(/\p{Extended_Pictographic}/u);

    await a.client.ok(LIKE, { p: b.id, m: "FRIENDSHIP" });
    const match = (await b.client.ok<{ sendLike: { match: { id: string; conversationId: string } } }>(LIKE, { p: a.id, m: "FRIENDSHIP" })).sendLike.match;
    await a.client.ok(`mutation { claimWeeklyGifts { canClaimWeekly } }`);
    const hug = catalogue.giftCatalogue.find((g) => g.slug === "hug")!;
    const inventory = await a.client.ok<{ myGiftInventory: { items: { gift: { id: string; slug: string } }[] } }>(`{ myGiftInventory { items { gift { id slug } } } }`);
    await a.client.ok(`mutation($r: ID!, $g: ID!) { sendGift(input: { recipientId: $r, giftId: $g, idempotencyKey: "gift-emoji-0001" }) { id } }`, {
      r: b.id,
      g: inventory.myGiftInventory.items.find((i) => i.gift.slug === "hug")!.gift.id,
    });
    const messages = await b.client.ok<{ messages: { nodes: { gift: { emoji: string } | null }[] } }>(`query($c: ID!) { messages(conversationId: $c) { nodes { gift { emoji } } } }`, { c: match.conversationId });
    expect(messages.messages.nodes.find((m) => m.gift)!.gift!.emoji).toBe(hug.icon);

    const anniversary = await a.client.ok<{ setAnniversary: { anniversaryOn: string } }>(`mutation($m: ID!) { setAnniversary(matchId: $m, date: "2026-02-14") { anniversaryOn } }`, { m: match.id });
    expect(anniversary.setAnniversary.anniversaryOn).toBe("2026-02-14");
  });
});

describe("connections, profile likes, edits and gifts", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  const REL = `query($id: ID!) { profile(id: $id) { likeCount likedByViewer giftsReceivedCount relationship { likedByMe matchMode } } }`;
  type Rel = { profile: { likeCount: number; likedByViewer: boolean; giftsReceivedCount: number; relationship: { likedByMe: string[]; matchMode: string | null } | null } };

  async function friends() {
    const a = await registerAndOnboard(app, { name: "Ada" });
    const b = await registerAndOnboard(app, { name: "Bola" });
    await a.client.ok(LIKE, { p: b.id, m: "FRIENDSHIP" });
    const match = (await b.client.ok<{ sendLike: { match: { id: string; conversationId: string } } }>(LIKE, { p: a.id, m: "FRIENDSHIP" })).sendLike.match;
    return { a, b, match };
  }

  it("connects two people in one way only", async () => {
    const a = await registerAndOnboard(app, { name: "Chi" });
    const b = await registerAndOnboard(app, { name: "Dee" });
    await a.client.ok(LIKE, { p: b.id, m: "DATING" });
    await a.client.ok(LIKE, { p: b.id, m: "FRIENDSHIP" }); // changes their mind
    expect((await a.client.ok<Rel>(REL, { id: b.id })).profile.relationship!.likedByMe).toEqual(["FRIENDSHIP"]);
    await b.client.ok(LIKE, { p: a.id, m: "DATING" });
    await b.client.ok(LIKE, { p: a.id, m: "FRIENDSHIP" });
    expect((await a.client.ok<Rel>(REL, { id: b.id })).profile.relationship).toEqual({ likedByMe: ["FRIENDSHIP"], matchMode: "FRIENDSHIP" });
    for (const [who, other] of [[a, b], [b, a]] as const) {
      expect(code(await who.client.gql(LIKE, { p: other.id, m: "DATING" }))).toBe("FORBIDDEN");
    }
    const count = await app.db.asService((q) => q.one(`select count(*)::int as n from public.matches where ended_at is null and (user_a = $1 or user_b = $1)`, [a.id]));
    expect(count).toEqual({ n: 1 });
  });

  it("never creates two connections when different likes arrive together", async () => {
    const a = await registerAndOnboard(app, { name: "Efe" });
    const b = await registerAndOnboard(app, { name: "Femi" });
    await a.client.ok(LIKE, { p: b.id, m: "DATING" });
    await Promise.all([b.client.gql(LIKE, { p: a.id, m: "DATING" }), b.client.gql(LIKE, { p: a.id, m: "FRIENDSHIP" }), a.client.gql(LIKE, { p: b.id, m: "FRIENDSHIP" })]);
    const row = await app.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.matches where ended_at is null and (user_a = $1 or user_b = $1)`, [a.id]));
    expect(row!.n).toBeLessThanOrEqual(1);
  });

  it("counts profile likes for everyone and notifies once", async () => {
    const { b, a } = await friends();
    const viewer = await registerAndOnboard(app, { name: "Viewer" });
    const SET = `mutation($p: ID!, $l: Boolean!) { setProfileLike(profileId: $p, liked: $l) { likeCount likedByViewer } }`;
    await a.client.ok(SET, { p: b.id, l: true });
    await a.client.ok(SET, { p: b.id, l: true });
    expect((await viewer.client.ok<Rel>(REL, { id: b.id })).profile).toMatchObject({ likeCount: 1, likedByViewer: false });
    await a.client.ok(SET, { p: b.id, l: false });
    expect((await a.client.ok<Rel>(REL, { id: b.id })).profile).toMatchObject({ likeCount: 0, likedByViewer: false });
    await a.client.ok(SET, { p: b.id, l: true });
    const notices = await app.db.asService((q) => q.one(`select count(*)::int as n from public.notifications where user_id = $1 and kind = 'PROFILE_LIKE'`, [b.id]));
    expect(notices).toEqual({ n: 1 });
    expect(code(await b.client.gql(SET, { p: b.id, l: true }))).toBe("BAD_USER_INPUT");
  });

  it("shows only the number of gifts received", async () => {
    const { a, b } = await friends();
    await a.client.ok(`mutation { claimWeeklyGifts { canClaimWeekly } }`);
    const items = (await a.client.ok<{ myGiftInventory: { items: { gift: { id: string; slug: string } }[] } }>(`{ myGiftInventory { items { gift { id slug } } } }`)).myGiftInventory.items;
    const hug = items.find((i) => i.gift.slug === "hug")!.gift.id;
    for (const n of [1, 2]) {
      await a.client.ok(`mutation($r: ID!, $g: ID!, $k: String!) { sendGift(input: { recipientId: $r, giftId: $g, idempotencyKey: $k }) { id } }`, { r: b.id, g: hug, k: `count-gift-000${n}` });
    }
    type Inv = { myGiftInventory: { items: { quantity: number; gift: { slug: string } }[]; received: { count: number; gift: { name: string } }[] } };
    const INV = `{ myGiftInventory { items { quantity gift { slug } } received { count gift { name } } } }`;
    // The sender has two fewer; the receiver's collection grows but gives them nothing extra to send.
    expect((await a.client.ok<Inv>(INV)).myGiftInventory.items.find((i) => i.gift.slug === "hug")!.quantity).toBe(3);
    expect((await b.client.ok<Inv>(INV)).myGiftInventory).toEqual({ items: [], received: [{ count: 2, gift: { name: "Virtual hug" } }] });
    const stranger = await registerAndOnboard(app, { name: "Stranger" });
    expect((await stranger.client.ok<Rel>(REL, { id: b.id })).profile.giftsReceivedCount).toBe(2);
    expect(code(await stranger.client.gql(`query($id: ID!) { profile(id: $id) { receivedGifts { count } } }`, { id: b.id }))).toBe("GRAPHQL_VALIDATION_FAILED");
  });

  it("lets only the sender edit a text message, and marks it as edited", async () => {
    const { a, b, match } = await friends();
    const sent = await a.client.ok<{ sendMessage: { id: string } }>(`mutation($c: ID!) { sendMessage(input: { conversationId: $c, body: "See you at 5", clientId: "edit-me-0001" }) { id } }`, { c: match.conversationId });
    const EDIT = `mutation($m: ID!, $b: String!) { editMessage(messageId: $m, body: $b) { body edited editedAt } }`;
    const id = sent.sendMessage.id;
    expect(code(await b.client.gql(EDIT, { m: id, b: "hijacked" }))).toBe("NOT_FOUND");
    expect(code(await a.client.gql(EDIT, { m: id, b: "   " }))).toBe("BAD_USER_INPUT");
    const changed = await a.client.ok<{ editMessage: { body: string; edited: boolean; editedAt: string | null } }>(EDIT, { m: id, b: "See you at 6" });
    expect(changed.editMessage).toMatchObject({ body: "See you at 6", edited: true });
    expect(changed.editMessage.editedAt).toBeTruthy();
    const seen = await b.client.ok<{ messages: { nodes: { body: string; edited: boolean }[] } }>(`query($c: ID!) { messages(conversationId: $c) { nodes { body edited } } }`, { c: match.conversationId });
    expect(seen.messages.nodes.find((m) => m.body === "See you at 6")!.edited).toBe(true);
    const kept = await app.db.asService((q) => q.one(`select metadata->>'originalBody' as first from public.messages where id = $1`, [id]));
    expect(kept).toEqual({ first: "See you at 5" });
    await b.client.ok(`mutation($u: ID!) { blockUser(userId: $u) }`, { u: a.id });
    expect(code(await a.client.gql(EDIT, { m: id, b: "after the block" }))).toBeTruthy();
  });
});

describe("capital letters", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("starts saved names, bios and messages with a capital, but leaves links alone", async () => {
    const a = await registerAndOnboard(app, { name: "ada" });
    const b = await registerAndOnboard(app, { name: "Bee" });
    await a.client.ok(`mutation { updateProfile(input: { bio: "i love long walks" }) { id } }`);
    const me = await a.client.ok<{ me: { profile: { displayName: string; bio: string } } }>(`{ me { profile { displayName bio } } }`);
    expect(me.me.profile).toEqual({ displayName: "Ada", bio: "I love long walks" });
    await a.client.ok(LIKE, { p: b.id, m: "FRIENDSHIP" });
    const match = (await b.client.ok<{ sendLike: { match: { conversationId: string } } }>(LIKE, { p: a.id, m: "FRIENDSHIP" })).sendLike.match;
    const SEND = `mutation($c: ID!, $b: String!, $k: String!) { sendMessage(input: { conversationId: $c, body: $b, clientId: $k }) { body } }`;
    expect((await a.client.ok<{ sendMessage: { body: string } }>(SEND, { c: match.conversationId, b: "hello there", k: "capital-0001" })).sendMessage.body).toBe("Hello there");
    expect((await a.client.ok<{ sendMessage: { body: string } }>(SEND, { c: match.conversationId, b: "www.example.com/Menu", k: "capital-0002" })).sendMessage.body).toBe("www.example.com/Menu");
  });
});

describe("admin controls", () => {
  let app: TestApp;
  let admin: Member;
  let member: Member;
  let other: Member;
  beforeAll(async () => {
    app = await createTestApp();
    admin = await registerAndOnboard(app, { name: "Admin" });
    member = await registerAndOnboard(app, { name: "Member" });
    other = await registerAndOnboard(app, { name: "Other" });
    await app.db.asService((q) => q.query(`update public.users set role = 'ADMIN' where id = $1`, [admin.id]));
  });
  afterAll(() => app.close());

  it("is closed to members", async () => {
    for (const q of [`{ adminActivities { id } }`, `{ adminCommunities { id } }`, `{ adminPhotos { id } }`]) {
      expect(code(await member.client.gql(q))).toBe("FORBIDDEN");
    }
    expect(code(await member.client.gql(`mutation($u: ID!) { adminDeleteUser(userId: $u, reason: "because") }`, { u: other.id }))).toBe("FORBIDDEN");
    expect(code(await member.client.gql(`mutation { adminSendAnnouncement(title: "Hello", body: "Everyone") }`))).toBe("FORBIDDEN");
  });

  it("removes content, sends announcements and deletes accounts", async () => {
    const community = await member.client.ok<{ createCommunity: { id: string } }>(`mutation { createCommunity(input: { name: "Questionable", description: "Something to be removed." }) { id } }`);
    await app.db.asService((q) => q.query(`insert into public.profile_photos (user_id, storage_path, moderation_status) values ($1, 'generated:x', 'APPROVED')`, [member.id]));
    const content = await admin.client.ok<{ adminCommunities: { id: string; creator: { displayName: string } }[]; adminPhotos: { id: string }[] }>(
      `{ adminCommunities { id creator { displayName } } adminPhotos { id } }`,
    );
    expect(content.adminCommunities[0]).toMatchObject({ id: community.createCommunity.id, creator: { displayName: "Member" } });
    await admin.client.ok(`mutation($c: ID!) { adminDeleteCommunity(communityId: $c, reason: "Against the guidelines") }`, { c: community.createCommunity.id });
    await admin.client.ok(`mutation($p: ID!) { adminRemovePhoto(photoId: $p, category: LOW_QUALITY, countsAsStrike: false) { strikes banned } }`, { p: content.adminPhotos[0]!.id });
    expect((await admin.client.ok<{ adminPhotos: unknown[] }>(`{ adminPhotos { id } }`)).adminPhotos).toHaveLength(0);

    const sent = await admin.client.ok<{ adminSendAnnouncement: number }>(`mutation { adminSendAnnouncement(title: "Welcome", body: "Thanks for joining.") }`);
    expect(sent.adminSendAnnouncement).toBe(3);

    expect(code(await admin.client.gql(`mutation($u: ID!) { adminDeleteUser(userId: $u, reason: "me") }`, { u: admin.id }))).toBe("BAD_USER_INPUT");
    await admin.client.ok(`mutation($u: ID!) { adminDeleteUser(userId: $u, reason: "Fake account") }`, { u: other.id });
    expect((await other.client.ok<{ me: null }>(`{ me { id } }`)).me).toBeNull();
  });
});
