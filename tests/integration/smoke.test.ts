import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, registerAndOnboard, signInAs, type TestApp } from "../helpers/app";

describe("smoke: core GraphQL flows against real PostgreSQL + RLS", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp({ seed: true });
  });
  afterAll(async () => app.close());

  it("registers, onboards and discovers people", async () => {
    const { client } = await registerAndOnboard(app, { name: "Ada" });
    const me = await client.ok<{ me: { email: string; onboardingCompleted: boolean; profile: { displayName: string; intentions: string[] } } }>(
      `{ me { email onboardingCompleted profile { displayName intentions } } }`,
    );
    expect(me.me.onboardingCompleted).toBe(true);
    expect(me.me.profile.intentions).toContain("SLOW_DATING");
    const d = await client.ok<{ discoverProfiles: { cards: { profile: { displayName: string; } }[] } }>(
      `{ discoverProfiles(mode: COMBINED, limit: 10) { cards { profile { displayName } reasons { label } strength availableModes } } }`,
    );
    expect(d.discoverProfiles.cards.length).toBeGreaterThan(0);
  });

  it("a returning member sees their matches, conversations and messages", async () => {
    const client = await signInAs(app, "member");
    const data = await client.ok<{
      myMatches: { nodes: { id: string }[] };
      conversations: { nodes: { id: string; title: string; unreadCount: number }[] };
    }>(`{ myMatches { nodes { id otherProfile { displayName } journey { stage stageKey } } } conversations { nodes { id title unreadCount lastMessage { body } } } }`);
    expect(data.myMatches.nodes.length).toBeGreaterThanOrEqual(4);
    const conv = data.conversations.nodes[0]!;
    const msgs = await client.ok<{ messages: { nodes: { body: string }[] } }>(
      `query($id: ID!) { messages(conversationId: $id) { nodes { body isMine readByOthers } } }`,
      { id: conv.id },
    );
    expect(msgs.messages.nodes.length).toBeGreaterThan(0);
  });
});
