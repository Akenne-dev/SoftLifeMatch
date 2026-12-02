import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, REGISTER, registerAndOnboard, type TestApp } from "../helpers/app";

type Member = Awaited<ReturnType<typeof registerAndOnboard>>;

const LIKE = `mutation($p: ID!, $m: ConnectionMode!) { sendLike(input: { profileId: $p, mode: $m }) { isNewMatch match { id conversationId } } }`;
const REMOVE = `mutation($p: ID!, $c: PhotoRemovalCategory!, $n: String, $s: Boolean!) { adminRemovePhoto(photoId: $p, category: $c, note: $n, countsAsStrike: $s) { strikes strikeLimit banned } }`;
const code = (r: { errors?: { extensions?: { code?: string } }[] }) => r.errors?.[0]?.extensions?.code;

describe("photo albums, strikes and banned emails", () => {
  let app: TestApp;
  let admin: Member;
  let member: Member;

  const addPhoto = async (userId: string) => {
    const row = await app.db.asService((q) =>
      q.one<{ id: string }>(`insert into public.profile_photos (user_id, storage_path, moderation_status) values ($1, 'generated:x', 'APPROVED') returning id`, [userId]),
    );
    return row!.id;
  };

  beforeAll(async () => {
    app = await createTestApp();
    admin = await registerAndOnboard(app, { name: "Boss" });
    member = await registerAndOnboard(app, { name: "Culprit" });
    await app.db.asService((q) => q.query(`update public.users set role = 'ADMIN' where id = $1`, [admin.id]));
  });
  afterAll(() => app.close());

  it("groups photos into one album per member", async () => {
    await addPhoto(member.id);
    await addPhoto(member.id);
    await addPhoto(admin.id);
    const { adminPhotoAlbums } = await admin.client.ok<{ adminPhotoAlbums: { user: { id: string; photoStrikes: number }; strikes: number; photos: { id: string }[] }[] }>(
      `{ adminPhotoAlbums { user { id photoStrikes } strikes photos { id } } }`,
    );
    expect(adminPhotoAlbums).toHaveLength(2);
    expect(adminPhotoAlbums.find((a) => a.user.id === member.id)!.photos).toHaveLength(2);
    expect(code(await member.client.gql(`{ adminPhotoAlbums { strikes } }`))).toBe("FORBIDDEN");
  });

  it("removes without a strike when asked, and needs a note for 'something else'", async () => {
    const photo = await addPhoto(member.id);
    expect(code(await admin.client.gql(REMOVE, { p: photo, c: "OTHER", n: null, s: false }))).toBe("BAD_USER_INPUT");
    const r = await admin.client.ok<{ adminRemovePhoto: { strikes: number; banned: boolean } }>(REMOVE, { p: photo, c: "LOW_QUALITY", n: null, s: false });
    expect(r.adminRemovePhoto).toMatchObject({ strikes: 0, banned: false });
    const mine = await member.client.ok<{ myPhotoStrikes: { count: number; limit: number } }>(`{ myPhotoStrikes { count limit } }`);
    expect(mine.myPhotoStrikes).toEqual({ count: 0, limit: 3 });
  });

  it("warns the member on each strike and bans on the third, and that email cannot come back", async () => {
    const outcomes: { strikes: number; banned: boolean }[] = [];
    for (const category of ["SENSITIVE", "FAKE_OR_STOLEN", "SPAM_OR_ADS"]) {
      const photo = await addPhoto(member.id);
      outcomes.push((await admin.client.ok<{ adminRemovePhoto: { strikes: number; banned: boolean } }>(REMOVE, { p: photo, c: category, n: null, s: true })).adminRemovePhoto);
    }
    expect(outcomes.map((o) => o.strikes)).toEqual([1, 2, 3]);
    expect(outcomes.map((o) => o.banned)).toEqual([false, false, true]);

    const titles = await app.db.asService((q) =>
      q.query<{ title: string; body: string }>(`select title, body from public.notifications where user_id = $1 and kind = 'MODERATION_WARNING' order by created_at, id`, [member.id]),
    );
    expect(titles.some((t) => t.title === "Photo removed: strike 1 of 3" && /2 more strikes/.test(t.body))).toBe(true);
    expect(titles.some((t) => t.title === "Photo removed: strike 2 of 3" && /One more strike/.test(t.body))).toBe(true);
    expect(titles.some((t) => t.title === "Your account has been banned")).toBe(true);

    const user = await app.db.asService((q) => q.one<{ status: string }>(`select status from public.users where id = $1`, [member.id]));
    expect(user!.status).toBe("BANNED");

    // The same address cannot open another account, whatever the letter case.
    const again = await app.client().gql(REGISTER, { input: { email: member.email.toUpperCase(), password: "softlife-pass-123", displayName: "Back Again", dateOfBirth: "1998-05-12", acceptTerms: true } });
    expect(code(again)).toBe("FORBIDDEN");

    // It survives the account being deleted.
    await admin.client.ok(`mutation($u: ID!) { adminDeleteUser(userId: $u, reason: "Banned for good") }`, { u: member.id });
    const afterDelete = await app.client().gql(REGISTER, { input: { email: member.email, password: "softlife-pass-123", displayName: "Back Again", dateOfBirth: "1998-05-12", acceptTerms: true } });
    expect(code(afterDelete)).toBe("FORBIDDEN");
  });

  it("frees the address when an admin restores a banned member", async () => {
    const other = await registerAndOnboard(app, { name: "Second" });
    await admin.client.ok(`mutation($u: ID!) { banUser(userId: $u, reason: "Spamming members") { status } }`, { u: other.id });
    expect(await app.db.asService((q) => q.one(`select 1 from public.banned_emails where email = lower($1)`, [other.email]))).toBeTruthy();
    await admin.client.ok(`mutation($u: ID!) { restoreUser(userId: $u, reason: "Mistake") { status } }`, { u: other.id });
    expect(await app.db.asService((q) => q.one(`select 1 from public.banned_emails where email = lower($1)`, [other.email]))).toBeNull();
  });

  it("counts what needs attention", async () => {
    const waiting = await registerAndOnboard(app, { name: "Selfie" });
    await app.db.asService((q) =>
      q.query(`insert into public.verification_records (user_id, kind, pose_hint, evidence_path) values ($1, 'PHOTO', 'Thumbs up', 'generated:selfie')`, [waiting.id]),
    );
    const a = await admin.client.ok<{ adminAttention: { pendingVerifications: number; openReports: number } }>(`{ adminAttention { pendingVerifications openReports } }`);
    expect(a.adminAttention.pendingVerifications).toBe(1);
    expect(code(await waiting.client.gql(`{ adminAttention { openReports } }`))).toBe("FORBIDDEN");
  });
});

describe("replying to a chat message", () => {
  let app: TestApp;
  let ada: Member;
  let bee: Member;
  let outsider: Member;
  let conversationId: string;
  const SEND = `mutation($c: ID!, $b: String!, $k: String!, $r: ID) {
    sendMessage(input: { conversationId: $c, body: $b, clientId: $k, replyToId: $r }) { id replyTo { id senderName isMine preview deleted } }
  }`;

  beforeAll(async () => {
    app = await createTestApp();
    ada = await registerAndOnboard(app, { name: "Ada" });
    bee = await registerAndOnboard(app, { name: "Bee" });
    outsider = await registerAndOnboard(app, { name: "Outsider" });
    await ada.client.ok(LIKE, { p: bee.id, m: "FRIENDSHIP" });
    conversationId = (await bee.client.ok<{ sendLike: { match: { conversationId: string } } }>(LIKE, { p: ada.id, m: "FRIENDSHIP" })).sendLike.match.conversationId;
  });
  afterAll(() => app.close());

  it("shows who and what a message answers, to both people", async () => {
    const first = (await ada.client.ok<{ sendMessage: { id: string; replyTo: unknown } }>(SEND, { c: conversationId, b: "Are you coming on Saturday?", k: "reply-0001", r: null })).sendMessage;
    expect(first.replyTo).toBeNull();
    const answer = (await bee.client.ok<{ sendMessage: { id: string; replyTo: { senderName: string; isMine: boolean; preview: string } } }>(SEND, { c: conversationId, b: "Yes, see you there", k: "reply-0002", r: first.id })).sendMessage;
    expect(answer.replyTo).toMatchObject({ id: first.id, senderName: "Ada", isMine: false, preview: "Are you coming on Saturday?" });

    const seenByAda = await ada.client.ok<{ messages: { nodes: { id: string; replyTo: { senderName: string; isMine: boolean } | null }[] } }>(
      `query($c: ID!) { messages(conversationId: $c) { nodes { id replyTo { senderName isMine } } } }`,
      { c: conversationId },
    );
    expect(seenByAda.messages.nodes.find((m) => m.id === answer.id)!.replyTo).toEqual({ senderName: "You", isMine: true });
  });

  it("keeps the quote honest after the original is deleted", async () => {
    const original = (await ada.client.ok<{ sendMessage: { id: string } }>(SEND, { c: conversationId, b: "Secret plan", k: "reply-0003", r: null })).sendMessage;
    await bee.client.ok(SEND, { c: conversationId, b: "Noted", k: "reply-0004", r: original.id });
    await ada.client.ok(`mutation($m: ID!) { deleteMessage(messageId: $m) }`, { m: original.id });
    const list = await bee.client.ok<{ messages: { nodes: { body: string | null; replyTo: { preview: string; deleted: boolean } | null }[] } }>(
      `query($c: ID!) { messages(conversationId: $c) { nodes { body replyTo { preview deleted } } } }`,
      { c: conversationId },
    );
    expect(list.messages.nodes.find((m) => m.body === "Noted")!.replyTo).toEqual({ preview: "Message deleted", deleted: true });
  });

  it("refuses a reply to a message from another conversation", async () => {
    const stranger = await registerAndOnboard(app, { name: "Cee" });
    await outsider.client.ok(LIKE, { p: stranger.id, m: "FRIENDSHIP" });
    const other = (await stranger.client.ok<{ sendLike: { match: { conversationId: string } } }>(LIKE, { p: outsider.id, m: "FRIENDSHIP" })).sendLike.match.conversationId;
    const foreign = (await outsider.client.ok<{ sendMessage: { id: string } }>(SEND, { c: other, b: "Private", k: "reply-0005", r: null })).sendMessage;
    expect(code(await ada.client.gql(SEND, { c: conversationId, b: "Sneaky", k: "reply-0006", r: foreign.id }))).toBe("BAD_USER_INPUT");
  });
});

describe("gifts that suit the connection", () => {
  let app: TestApp;
  let friendA: Member;
  let friendB: Member;
  let dateA: Member;
  let dateB: Member;
  const SEND = `mutation($r: ID!, $g: ID!, $k: String!) { sendGift(input: { recipientId: $r, giftId: $g, idempotencyKey: $k }) { id } }`;
  const giftId = async (slug: string) => (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.gifts where slug = $1`, [slug])))!.id;

  beforeAll(async () => {
    app = await createTestApp();
    friendA = await registerAndOnboard(app, { name: "Fran" });
    friendB = await registerAndOnboard(app, { name: "Fred" });
    dateA = await registerAndOnboard(app, { name: "Dara" });
    dateB = await registerAndOnboard(app, { name: "Dele" });
    await friendA.client.ok(LIKE, { p: friendB.id, m: "FRIENDSHIP" });
    await friendB.client.ok(LIKE, { p: friendA.id, m: "FRIENDSHIP" });
    await dateA.client.ok(LIKE, { p: dateB.id, m: "DATING" });
    await dateB.client.ok(LIKE, { p: dateA.id, m: "DATING" });
    for (const m of [friendA, dateA]) await m.client.ok(`mutation { claimWeeklyGifts { canClaimWeekly } }`);
  });
  afterAll(() => app.close());

  it("labels each gift as romantic, friendly or for anyone", async () => {
    const { giftCatalogue } = await friendA.client.ok<{ giftCatalogue: { slug: string; audience: string }[] }>(`{ giftCatalogue { slug audience } }`);
    const by = Object.fromEntries(giftCatalogue.map((g) => [g.slug, g.audience]));
    expect(by.rose).toBe("ROMANTIC");
    expect(by["friendship-bracelet"]).toBe("FRIENDLY");
    expect(by.hug).toBe("EVERYONE");
  });

  it("keeps romantic gifts out of friendships, and friendship gifts out of dating", async () => {
    expect(code(await friendA.client.gql(SEND, { r: friendB.id, g: await giftId("rose"), k: "friends-rose-01" }))).toBe("FORBIDDEN");
    expect(code(await dateA.client.gql(SEND, { r: dateB.id, g: await giftId("friendship-bracelet"), k: "dating-bracelet-01" }))).toBe("FORBIDDEN");
  });

  it("lets each kind of connection send its own and everyday gifts", async () => {
    await friendA.client.ok(SEND, { r: friendB.id, g: await giftId("friendship-bracelet"), k: "friends-bracelet-01" });
    await friendA.client.ok(SEND, { r: friendB.id, g: await giftId("hug"), k: "friends-hug-0001" });
    await dateA.client.ok(SEND, { r: dateB.id, g: await giftId("rose"), k: "dating-rose-00001" });
    await dateA.client.ok(SEND, { r: dateB.id, g: await giftId("hug"), k: "dating-hug-000001" });
  });
});
