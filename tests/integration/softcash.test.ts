import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, registerAndOnboard, type TestApp } from "../helpers/app";

const WALLET = `{ mySoftCash { balance totalSent totalReceived title } }`;
const SEND = `mutation($to: ID!, $amount: Float!, $style: SoftCashStyle!, $note: String) { sendSoftCash(recipientId: $to, amount: $amount, style: $style, note: $note) { balance totalSent } }`;

describe("SoftCash: pretend money for fun", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it("starts everyone with ₦10,000,000 and lets anyone dash anyone, matched or not", async () => {
    const ada = await registerAndOnboard(app, { name: "Ada" });
    const bayo = await registerAndOnboard(app, { name: "Bayo" });
    expect((await ada.client.ok<{ mySoftCash: { balance: number } }>(WALLET)).mySoftCash.balance).toBe(10_000_000);
    const sent = await ada.client.ok<{ sendSoftCash: { balance: number; totalSent: number } }>(SEND, { to: bayo.id, amount: 2_500_000, style: "SPRAY", note: "For the jollof 🍚" });
    expect(sent.sendSoftCash).toEqual({ balance: 7_500_000, totalSent: 2_500_000 });
    const b = await bayo.client.ok<{ mySoftCash: { balance: number; totalReceived: number } }>(WALLET);
    expect(b.mySoftCash).toMatchObject({ balance: 12_500_000, totalReceived: 2_500_000 });
    const alerts = await bayo.client.ok<{ notifications: { nodes: { kind: string; title: string; body: string | null }[] } }>(`{ notifications(first: 5) { nodes { kind title body } } }`);
    expect(alerts.notifications.nodes[0]).toMatchObject({ kind: "SOFTCASH", title: "Ada sprayed you ₦2,500,000 🎉", body: "For the jollof 🍚" });
  });

  it("refuses bad sends with friendly reasons", async () => {
    const a = await registerAndOnboard(app, { name: "Chi" });
    const b = await registerAndOnboard(app, { name: "Dayo" });
    const code = async (vars: Record<string, unknown>) => (await a.client.gql(SEND, vars)).errors?.[0]?.extensions?.code;
    expect(await code({ to: a.id, amount: 5000, style: "DASH" })).toBe("BAD_USER_INPUT");
    expect(await code({ to: b.id, amount: 10, style: "DASH" })).toBe("BAD_USER_INPUT");
    expect(await code({ to: b.id, amount: 1500.5, style: "DASH" })).toBe("BAD_USER_INPUT");
    expect(await code({ to: b.id, amount: 60_000_000, style: "DASH" })).toBe("BAD_USER_INPUT"); // over the daily cap per person
    expect(await code({ to: b.id, amount: 20_000_000, style: "DASH" })).toBe("BAD_USER_INPUT"); // more than the wallet holds
    expect((await a.client.ok<{ mySoftCash: { balance: number } }>(WALLET)).mySoftCash.balance).toBe(10_000_000);
  });

  it("won't send to someone who blocked you, and caps what one person gets in a day", async () => {
    const a = await registerAndOnboard(app, { name: "Efe" });
    const b = await registerAndOnboard(app, { name: "Femi" });
    await a.client.ok(SEND, { to: b.id, amount: 6_000_000, style: "DASH" });
    const over = await a.client.gql(SEND, { to: b.id, amount: 6_000_000, style: "DASH" });
    expect(over.errors?.[0]?.message).toMatch(/Sapa/);
    await app.db.asService((q) => q.query(`insert into public.blocks (blocker_id, blocked_id) values ($1, $2)`, [b.id, a.id]));
    expect((await a.client.gql(SEND, { to: b.id, amount: 1000, style: "DASH" })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
  });

  it("tops the wallet back up each week, ranks the week's top givers and earns titles", async () => {
    const a = await registerAndOnboard(app, { name: "Gozie" });
    const b = await registerAndOnboard(app, { name: "Hauwa" });
    await a.client.ok(SEND, { to: b.id, amount: 9_000_000, style: "SHOWER" });
    await app.db.asService((q) => q.query(`update public.softcash_wallets set last_refill_period = '2000-W01' where user_id = $1`, [a.id]));
    const w = await a.client.ok<{ mySoftCash: { balance: number } }>(WALLET);
    expect(w.mySoftCash.balance).toBe(10_000_000);
    const board = await a.client.ok<{ softCashLeaderboard: { rank: number; amount: number; profile: { displayName: string } }[] }>(
      `{ softCashLeaderboard(board: GENEROUS) { rank amount profile { displayName } } }`,
    );
    expect(board.softCashLeaderboard.some((r) => r.profile.displayName === "Gozie" && r.amount >= 9_000_000)).toBe(true);
    await app.db.asService((q) => q.query(`update public.softcash_wallets set total_sent = 600000000 where user_id = $1`, [a.id]));
    expect((await a.client.ok<{ mySoftCash: { title: string } }>(WALLET)).mySoftCash.title).toBe("Chief Spender 💸");
  });
});
