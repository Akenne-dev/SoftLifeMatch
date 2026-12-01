import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, REGISTER, registerAndOnboard, uniqueEmail, type TestApp, lastMessageTo, tokenFrom } from "../helpers/app";

const LIKE = /* GraphQL */ `
  mutation Like($input: SendLikeInput!) {
    sendLike(input: $input) {
      isNewMatch
      match {
        id
        conversationId
        mode
      }
    }
  }
`;
const DISCOVER = /* GraphQL */ `
  query D($mode: DiscoveryMode) {
    discoverProfiles(mode: $mode, limit: 30) {
      cards {
        profile {
          id
        }
      }
    }
  }
`;
const SEND = /* GraphQL */ `
  mutation Send($input: SendMessageInput!) {
    sendMessage(input: $input) {
      id
      body
    }
  }
`;
const MESSAGES = /* GraphQL */ `
  query M($id: ID!) {
    messages(conversationId: $id) {
      nodes {
        id
        body
      }
    }
  }
`;

describe("authentication", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("registers, signs in with a session cookie, and signs out", async () => {
    const client = app.client();
    const email = uniqueEmail("auth");
    await client.ok(REGISTER, { input: { email, password: "softlife-pass-123", displayName: "Kemi", dateOfBirth: "1999-01-02", acceptTerms: true } });
    expect((await client.ok<{ me: { email: string } }>(`{ me { email } }`)).me.email).toBe(email);
    await client.ok(`mutation { logout }`);
    expect((await client.ok<{ me: null }>(`{ me { id } }`)).me).toBeNull();
    const login = await client.ok<{ login: { viewer: { email: string } } }>(`mutation($i: LoginInput!) { login(input: $i) { viewer { email } } }`, { i: { email, password: "softlife-pass-123" } });
    expect(login.login.viewer.email).toBe(email);
  });

  it.each([[null], [""], ["SLMUNKNOWN"]])("accepts what the sign-up form sends for referralCode %j", async (referralCode) => {
    const res = await app.client().gql(REGISTER, { input: { email: uniqueEmail("ref"), password: "softlife-pass-123", displayName: "Ref", dateOfBirth: "1999-01-02", referralCode, acceptTerms: true } });
    expect(res.errors).toBeUndefined();
  });

  it("records who referred a new member", async () => {
    const inviter = await registerAndOnboard(app, { name: "Inviter" });
    const code = (await inviter.client.ok<{ me: { referralCode: string } }>(`{ me { referralCode } }`)).me.referralCode;
    await app.client().ok(REGISTER, { input: { email: uniqueEmail("invited"), password: "softlife-pass-123", displayName: "Invited", dateOfBirth: "1999-01-02", referralCode: code.toLowerCase(), acceptTerms: true } });
    const rows = await app.db.asService((q) => q.query(`select referred_user_id from public.referrals where referrer_id = $1 and referred_user_id is not null`, [inviter.id]));
    expect(rows).toHaveLength(1);
  });

  it("rejects under-18 sign-ups at the API (not just the form)", async () => {
    const res = await app.client().gql(REGISTER, { input: { email: uniqueEmail("teen"), password: "softlife-pass-123", displayName: "Teen", dateOfBirth: `${new Date().getUTCFullYear() - 16}-06-01`, acceptTerms: true } });
    expect(res.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    expect(res.errors?.[0]?.message).toMatch(/18/);
  });

  it("rejects duplicate emails and wrong passwords without leaking which was wrong", async () => {
    const email = uniqueEmail("dup");
    const input = { email, password: "softlife-pass-123", displayName: "Dup", dateOfBirth: "1995-01-01", acceptTerms: true };
    await app.client().ok(REGISTER, { input });
    expect((await app.client().gql(REGISTER, { input })).errors?.[0]?.extensions?.code).toBe("CONFLICT");
    const wrong = await app.client().gql(`mutation($i: LoginInput!) { login(input: $i) { viewer { id } } }`, { i: { email, password: "nope-nope-123" } });
    const missing = await app.client().gql(`mutation($i: LoginInput!) { login(input: $i) { viewer { id } } }`, { i: { email: "nobody@example.com", password: "nope-nope-123" } });
    expect(wrong.errors?.[0]?.message).toBe(missing.errors?.[0]?.message);
  });

  it("ignores forged session cookies", async () => {
    const client = app.client();
    const res = await client.gql(`{ me { id } }`, {}, { cookie: "slm_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhIn0.forged" });
    expect(res.data).toEqual({ me: null });
  });

  it("confirms email and phone through verification records", async () => {
    const { client } = await registerAndOnboard(app, { name: "Verify" });
    const email = await client.ok<{ requestEmailVerification: { delivered: boolean } }>(`mutation { requestEmailVerification { delivered } }`);
    expect(email.requestEmailVerification.delivered).toBe(true);
    const address = (await client.ok<{ me: { email: string } }>(`{ me { email } }`)).me.email;
    const token = tokenFrom(lastMessageTo(address));
    expect((await client.ok<{ verifyEmail: { emailVerified: boolean } }>(`mutation($t: String!) { verifyEmail(token: $t) { emailVerified } }`, { t: token })).verifyEmail.emailVerified).toBe(true);
    expect((await client.gql(`mutation($t: String!) { verifyEmail(token: $t) { id } }`, { t: token })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");

    await client.ok(`mutation { requestPhoneVerification(phone: "0803 555 1234") { delivered } }`);
    const code = /\d{6}/.exec(lastMessageTo("+2348035551234"))![0];
    expect((await client.gql(`mutation { verifyPhone(code: "000000") { id } }`)).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    const ok = await client.ok<{ verifyPhone: { phone: string; phoneVerified: boolean } }>(`mutation($c: String!) { verifyPhone(code: $c) { phone phoneVerified } }`, { c: code });
    expect(ok.verifyPhone).toEqual({ phone: "+2348035551234", phoneVerified: true });
  });

  it("resets a password with a single-use link", async () => {
    const { client, email } = await registerAndOnboard(app, { name: "Reset" });
    await client.ok(`mutation { logout }`);
    await app.client().ok(`mutation($e: String!) { requestPasswordReset(email: $e) { delivered } }`, { e: email });
    const token = tokenFrom(lastMessageTo(email));
    const fresh = app.client();
    await fresh.ok(`mutation($t: String!, $p: String!) { resetPassword(token: $t, newPassword: $p) }`, { t: token, p: "brand-new-pass-456" });
    expect((await fresh.ok<{ me: { email: string } }>(`{ me { email } }`)).me.email).toBe(email);
    expect((await app.client().gql(`mutation($t: String!, $p: String!) { resetPassword(token: $t, newPassword: $p) }`, { t: token, p: "another-pass-789" })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("does not reveal whether an email exists when requesting a reset", async () => {
    const res = await app.client().ok<{ requestPasswordReset: { message: string } }>(`mutation { requestPasswordReset(email: "ghost@example.com") { message } }`);
    expect(res.requestPasswordReset.message).toMatch(/If an account exists/);
  });
});

describe("matching, discovery and messaging permissions", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("creates exactly one match and one conversation when two people like each other", async () => {
    const a = await registerAndOnboard(app, { name: "Ada" });
    const b = await registerAndOnboard(app, { name: "Bisi" });
    const first = await a.client.ok<{ sendLike: { isNewMatch: boolean; match: null } }>(LIKE, { input: { profileId: b.id, mode: "DATING" } });
    expect(first.sendLike).toEqual({ isNewMatch: false, match: null });
    const again = await a.client.ok<{ sendLike: { isNewMatch: boolean } }>(LIKE, { input: { profileId: b.id, mode: "DATING" } });
    expect(again.sendLike.isNewMatch).toBe(false);
    const second = await b.client.ok<{ sendLike: { isNewMatch: boolean; match: { id: string; conversationId: string; mode: string } } }>(LIKE, { input: { profileId: a.id, mode: "DATING" } });
    expect(second.sendLike.isNewMatch).toBe(true);
    expect(second.sendLike.match.mode).toBe("DATING");
    const counts = await app.db.asService((q) =>
      q.one<{ matches: number; convs: number }>(
        `select (select count(*)::int from public.matches where user_a = least($1::uuid,$2::uuid) and user_b = greatest($1::uuid,$2::uuid)) as matches,
                (select count(*)::int from public.conversations where id = $3) as convs`,
        [a.id, b.id, second.sendLike.match.conversationId],
      ),
    );
    expect(counts).toEqual({ matches: 1, convs: 1 });
    const likes = await b.client.ok<{ unreadCounts: { notifications: number } }>(`{ unreadCounts { notifications } }`);
    expect(likes.unreadCounts.notifications).toBeGreaterThan(0);
  });

  it("shows everyone, with compatible dating intentions first", async () => {
    const casual = await registerAndOnboard(app, { name: "Casual", intentions: ["CASUAL"], energy: [1], city: "Ekiti" });
    const serious = await registerAndOnboard(app, { name: "Serious", intentions: ["SERIOUS"], energy: [9], city: "Ekiti" });
    const partner = await registerAndOnboard(app, { name: "Partner", intentions: ["SERIOUS"], energy: [9], city: "Ekiti" });
    const filter = `query { discoverProfiles(mode: DATING, limit: 30, filters: { city: "Ekiti" }) { cards { profile { id } } } }`;
    const seen = (await serious.client.ok<{ discoverProfiles: { cards: { profile: { id: string } }[] } }>(filter)).discoverProfiles.cards.map((c) => c.profile.id);
    expect(seen).toEqual([partner.id, casual.id]);
  });

  it("shows people outside your age and gender preferences, and finds anyone by searching", async () => {
    const me = await registerAndOnboard(app, { name: "Picky", gender: "MAN" });
    const other = await registerAndOnboard(app, { name: "Zanele", gender: "MAN", city: "Sokoto" });
    await me.client.ok(`mutation { updateDatingPreferences(input: { mode: FRIENDSHIP, discoverable: true, minAge: 60, maxAge: 70, genders: [WOMAN], maxDistanceKm: null, sameCountryOnly: false, acceptableIntentions: [] }) { mode } }`);
    const cards = (await me.client.ok<{ discoverProfiles: { cards: { profile: { id: string } }[] } }>(`{ discoverProfiles(mode: FRIENDSHIP, limit: 30) { cards { profile { id } } } }`)).discoverProfiles.cards;
    expect(cards.length).toBeGreaterThan(0);
    const SEARCH = `query($s: String, $c: String) { searchMembers(search: $s, city: $c) { hasMore nodes { id displayName } } }`;
    type Found = { searchMembers: { nodes: { id: string; displayName: string }[] } };
    expect((await me.client.ok<Found>(SEARCH, { s: "zane" })).searchMembers.nodes.map((n) => n.id)).toEqual([other.id]);
    expect((await me.client.ok<Found>(SEARCH, { c: "sokoto" })).searchMembers.nodes.map((n) => n.id)).toEqual([other.id]);
    expect((await me.client.ok<Found>(SEARCH, { s: "%" })).searchMembers.nodes).toEqual([]);
    expect((await me.client.ok<Found>(SEARCH)).searchMembers.nodes.map((n) => n.id)).not.toContain(me.id);
    // Blocking and hiding still apply.
    await other.client.ok(`mutation($u: ID!) { blockUser(userId: $u) }`, { u: me.id });
    expect((await me.client.ok<Found>(SEARCH, { s: "zane" })).searchMembers.nodes).toEqual([]);
  });

  it("accepts only one intention", async () => {
    const one = await registerAndOnboard(app, { name: "Single" });
    const res = await one.client.gql(`mutation { setIntentions(intentions: [SERIOUS, CASUAL], energyLevels: [5]) { id } }`);
    expect(res.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("keeps friendship-only members out of romantic likes", async () => {
    const friendOnly = await registerAndOnboard(app, { name: "Friend", dating: false, intentions: ["FRIENDSHIP"] });
    const dater = await registerAndOnboard(app, { name: "Dater" });
    const res = await dater.client.gql(LIKE, { input: { profileId: friendOnly.id, mode: "DATING" } });
    expect(res.errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
    const own = await friendOnly.client.gql(LIKE, { input: { profileId: dater.id, mode: "DATING" } });
    expect(own.errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    const datingDiscovery = (await dater.client.ok<{ discoverProfiles: { cards: { profile: { id: string } }[] } }>(DISCOVER, { mode: "DATING" })).discoverProfiles.cards.map((c) => c.profile.id);
    expect(datingDiscovery).not.toContain(friendOnly.id);
  });

  it("lets only conversation members read and write messages", async () => {
    const a = await registerAndOnboard(app, { name: "Chi" });
    const b = await registerAndOnboard(app, { name: "Dayo" });
    const outsider = await registerAndOnboard(app, { name: "Eve" });
    await a.client.ok(LIKE, { input: { profileId: b.id, mode: "FRIENDSHIP" } });
    const m = await b.client.ok<{ sendLike: { match: { conversationId: string } } }>(LIKE, { input: { profileId: a.id, mode: "FRIENDSHIP" } });
    const conv = m.sendLike.match.conversationId;

    const sent = await a.client.ok<{ sendMessage: { id: string } }>(SEND, { input: { conversationId: conv, body: "Hello!", clientId: "client-msg-0001" } });
    const retry = await a.client.ok<{ sendMessage: { id: string } }>(SEND, { input: { conversationId: conv, body: "Hello!", clientId: "client-msg-0001" } });
    expect(retry.sendMessage.id).toBe(sent.sendMessage.id); // idempotent retries

    const read = await b.client.ok<{ messages: { nodes: { body: string }[] } }>(MESSAGES, { id: conv });
    expect(read.messages.nodes.map((n) => n.body)).toEqual(["Hello!"]);

    expect((await outsider.client.gql(MESSAGES, { id: conv })).errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
    expect((await outsider.client.gql(SEND, { input: { conversationId: conv, body: "Let me in", clientId: "intruder-0001" } })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    expect((await outsider.client.ok<{ conversation: null }>(`query($id: ID!) { conversation(id: $id) { id } }`, { id: conv })).conversation).toBeNull();
  });

  it("stops all contact after a block, both ways", async () => {
    const a = await registerAndOnboard(app, { name: "Femi" });
    const b = await registerAndOnboard(app, { name: "Gbemi" });
    await a.client.ok(LIKE, { input: { profileId: b.id, mode: "DATING" } });
    const m = await b.client.ok<{ sendLike: { match: { conversationId: string } } }>(LIKE, { input: { profileId: a.id, mode: "DATING" } });
    await b.client.ok(`mutation($u: ID!) { blockUser(userId: $u) }`, { u: a.id });
    expect((await a.client.gql(SEND, { input: { conversationId: m.sendLike.match.conversationId, body: "Hi?", clientId: "after-block-01" } })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    expect((await a.client.ok<{ myMatches: { nodes: unknown[] } }>(`{ myMatches { nodes { id } } }`)).myMatches.nodes).toHaveLength(0);
    expect((await a.client.ok<{ profile: null }>(`query($id: ID!) { profile(id: $id) { id } }`, { id: b.id })).profile).toBeNull();
    expect((await a.client.gql(LIKE, { input: { profileId: b.id, mode: "DATING" } })).errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
    const seen = (await a.client.ok<{ discoverProfiles: { cards: { profile: { id: string } }[] } }>(DISCOVER, { mode: "COMBINED" })).discoverProfiles.cards.map((c) => c.profile.id);
    expect(seen).not.toContain(b.id);
  });

  it("refuses subscriptions to conversations the viewer isn't in", async () => {
    const a = await registerAndOnboard(app, { name: "Hana" });
    const b = await registerAndOnboard(app, { name: "Ife" });
    const outsider = await registerAndOnboard(app, { name: "Jide" });
    await a.client.ok(LIKE, { input: { profileId: b.id, mode: "FRIENDSHIP" } });
    const m = await b.client.ok<{ sendLike: { match: { conversationId: string } } }>(LIKE, { input: { profileId: a.id, mode: "FRIENDSHIP" } });
    const cookie = await (async () => {
      // Reuse the outsider's session cookie for a raw SSE request.
      const res = await app.yoga.fetch("http://localhost/api/graphql", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: `mutation($i: LoginInput!) { login(input: $i) { viewer { id } } }`, variables: { i: { email: outsider.email, password: "softlife-pass-123" } } }),
      });
      return res.headers.getSetCookie()[0]!.split(";")[0]!;
    })();
    const res = await app.yoga.fetch("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "text/event-stream", cookie },
      body: JSON.stringify({ query: `subscription($c: ID!) { messageReceived(conversationId: $c) { id } }`, variables: { c: m.sendLike.match.conversationId } }),
    });
    const text = await res.text();
    expect(text).toMatch(/NOT_FOUND|wasn't found/);
  });

  it("never offers a connected pair a request of the other kind, even an old one", async () => {
    const a = await registerAndOnboard(app, { name: "Dayo" });
    const b = await registerAndOnboard(app, { name: "Ireti" });
    const LIKE = `mutation($p: ID!, $m: ConnectionMode!) { sendLike(input: { profileId: $p, mode: $m }) { match { id } } }`;
    await a.client.ok(LIKE, { p: b.id, m: "DATING" });
    await b.client.ok(LIKE, { p: a.id, m: "DATING" });
    // A friend request left over from before the one-connection rule.
    await app.db.asService(async (q) => {
      await q.query(`alter table public.likes disable trigger likes_one_connection`);
      await q.query(`insert into public.likes (from_user, to_user, mode) values ($1, $2, 'FRIENDSHIP')`, [b.id, a.id]);
      await q.query(`alter table public.likes enable trigger likes_one_connection`);
    });
    const res = await a.client.ok<{ myLikes: { nodes: unknown[] } }>(`{ myLikes(direction: RECEIVED) { nodes { id } } }`);
    expect(res.myLikes.nodes).toEqual([]);
  });

  it("unmatching closes the conversation for both people", async () => {
    const a = await registerAndOnboard(app, { name: "Kola" });
    const b = await registerAndOnboard(app, { name: "Lara" });
    await a.client.ok(LIKE, { input: { profileId: b.id, mode: "DATING" } });
    const m = await b.client.ok<{ sendLike: { match: { id: string; conversationId: string } } }>(LIKE, { input: { profileId: a.id, mode: "DATING" } });
    await a.client.ok(`mutation($m: ID!) { unmatch(matchId: $m) }`, { m: m.sendLike.match.id });
    expect((await b.client.gql(SEND, { input: { conversationId: m.sendLike.match.conversationId, body: "Hey", clientId: "after-unmatch-1" } })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });
});
