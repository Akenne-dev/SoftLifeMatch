import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import webpush from "web-push";
import { isPushEndpoint, pushSettled, vapidKeys } from "@/server/services/push";
import { createTestApp, registerAndOnboard, type TestApp } from "../helpers/app";

const SAVE = `mutation($i: PushSubscriptionInput!) { savePushSubscription(input: $i) }`;
const LIKE = `mutation($p: ID!) { sendLike(input: { profileId: $p, mode: DATING }) { match { id conversationId } } }`;
const SEND = `mutation($c: ID!, $b: String!, $id: String!) { sendMessage(input: { conversationId: $c, body: $b, clientId: $id }) { id } }`;
const device = (name: string) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, p256dh: "B".repeat(87), auth: "a".repeat(22) });

describe("phone notifications", () => {
  let app: TestApp;
  // The push services belong to the browser makers, so only the sending is replaced.
  const send = vi.spyOn(webpush, "sendNotification");
  const sentTo = () => send.mock.calls.map(([s, payload]) => ({ endpoint: s.endpoint, ...(JSON.parse(String(payload)) as { title: string; body: string; url: string }) }));

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    send.mockReset();
    send.mockResolvedValue({ statusCode: 201, body: "", headers: {} });
  });

  it("derives stable signing keys the library accepts", () => {
    const keys = vapidKeys("a-secret-that-is-long-enough-for-this-test-123");
    expect(vapidKeys("a-secret-that-is-long-enough-for-this-test-123")).toEqual(keys);
    expect(() => webpush.setVapidDetails("https://example.com", keys.publicKey, keys.privateKey)).not.toThrow();
  });

  it("only posts to the browser makers' push services", async () => {
    expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    for (const bad of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/x", "https://fcm.googleapis.com.evil.test/x", "https://evilpush.apple.com.test/x", "https://fcm.googleapis.com:8443/x"]) {
      expect(isPushEndpoint(bad), bad).toBe(false);
    }
    const { client } = await registerAndOnboard(app, { name: "Careful" });
    const res = await client.gql(SAVE, { i: { ...device("x"), endpoint: "https://internal.example/x" } });
    expect(res.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("notifies the other person about likes, matches and messages, without the message text", async () => {
    const a = await registerAndOnboard(app, { name: "Bola" });
    const b = await registerAndOnboard(app, { name: "Chidi" });
    await a.client.ok(SAVE, { i: device("bola") });
    await b.client.ok(SAVE, { i: device("chidi") });

    await a.client.ok(LIKE, { p: b.id });
    await pushSettled();
    expect(sentTo()).toMatchObject([{ endpoint: device("chidi").endpoint, url: "/app/matches?tab=likes" }]);

    send.mockClear();
    const { sendLike } = await b.client.ok<{ sendLike: { match: { conversationId: string } } }>(LIKE, { p: a.id });
    await pushSettled();
    expect(sentTo().map((s) => s.endpoint)).toEqual([device("bola").endpoint]); // not the person who just tapped

    send.mockClear();
    await b.client.ok(SEND, { c: sendLike.match.conversationId, b: "Our secret brunch plan", id: "push-message-1" });
    await pushSettled();
    expect(sentTo()).toMatchObject([{ endpoint: device("bola").endpoint, title: "Chidi", body: "Sent you a message", url: `/app/messages/${sendLike.match.conversationId}` }]);
    expect(JSON.stringify(send.mock.calls)).not.toContain("secret brunch");
  });

  it("moves a device to whoever is signed in, and forgets dead or removed ones", async () => {
    const first = await registerAndOnboard(app, { name: "First" });
    const second = await registerAndOnboard(app, { name: "Second" });
    const count = async (id: string) => (await app.db.asService((q) => q.query(`select 1 from public.push_subscriptions where user_id = $1`, [id]))).length;

    await first.client.ok(SAVE, { i: device("shared") });
    await second.client.ok(SAVE, { i: device("shared") });
    expect([await count(first.id), await count(second.id)]).toEqual([0, 1]);

    // Someone else's device can't be removed.
    await first.client.ok(`mutation($e: String!) { removePushSubscription(endpoint: $e) }`, { e: device("shared").endpoint });
    expect(await count(second.id)).toBe(1);

    send.mockRejectedValue(Object.assign(new Error("gone"), { statusCode: 410 }));
    await second.client.ok(`mutation { sendTestPush }`);
    await pushSettled();
    expect(await count(second.id)).toBe(0);
  });

  it("keeps the table away from members", async () => {
    const { id } = await registerAndOnboard(app, { name: "Peek" });
    await expect(app.db.asUser(id, (q) => q.query(`select * from public.push_subscriptions`))).rejects.toThrow(/permission denied/);
  });
});
