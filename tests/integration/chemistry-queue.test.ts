import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, registerAndOnboard, type TestApp } from "../helpers/app";

const START = `mutation { startChemistrySession { queued message status { queued paused waitingSeconds } session { id } } }`;
const STATUS = `{ chemistryQueue { queued paused waitingSeconds joinedAt } }`;
type Start = { startChemistrySession: { queued: boolean; status: { queued: boolean; paused: boolean; waitingSeconds: number }; session: { id: string } | null } };
type Status = { chemistryQueue: { queued: boolean; paused: boolean; waitingSeconds: number; joinedAt: string | null } };

describe("Chemistry queue lifecycle", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());
  const clear = () => app.db.asService((q) => q.query(`delete from public.chemistry_queue`));

  it("keeps one queue entry per person and keeps their place in line", async () => {
    await clear();
    const a = await registerAndOnboard(app, { name: "Queue A", city: "Abuja" });
    expect((await a.client.ok<Status>(STATUS)).chemistryQueue).toMatchObject({ queued: false, paused: false, waitingSeconds: 0 });
    expect((await a.client.ok<Start>(START)).startChemistrySession.status.queued).toBe(true);
    await app.db.asService((q) => q.query(`update public.chemistry_queue set joined_at = now() - interval '40 seconds' where user_id = $1`, [a.id]));
    const again = await a.client.ok<Start>(START);
    expect(again.startChemistrySession.status.waitingSeconds).toBeGreaterThanOrEqual(40);
    const rows = await app.db.asService((q) => q.query(`select 1 from public.chemistry_queue where user_id = $1`, [a.id]));
    expect(rows).toHaveLength(1);
  });

  it("doesn't match paused people, then matches them once resumed", async () => {
    await clear();
    const a = await registerAndOnboard(app, { name: "Pause A", city: "Jos" });
    const b = await registerAndOnboard(app, { name: "Pause B", city: "Jos", gender: "MAN" });
    await a.client.ok(START);
    const paused = await a.client.ok<{ pauseChemistryQueue: { paused: boolean; queued: boolean } }>(`mutation { pauseChemistryQueue { paused queued } }`);
    expect(paused.pauseChemistryQueue).toEqual({ paused: true, queued: true });
    expect((await b.client.ok<Start>(START)).startChemistrySession.session).toBeNull();
    // Resuming is just joining again: A now finds B waiting.
    const resumed = await a.client.ok<Start>(START);
    expect(resumed.startChemistrySession.session).not.toBeNull();
    expect((await b.client.ok<Status>(STATUS)).chemistryQueue.queued).toBe(false);
  });

  it("ignores people who stopped checking in", async () => {
    await clear();
    const a = await registerAndOnboard(app, { name: "Stale A", city: "Kano" });
    const b = await registerAndOnboard(app, { name: "Stale B", city: "Kano", gender: "MAN" });
    await a.client.ok(START);
    await app.db.asService((q) => q.query(`update public.chemistry_queue set heartbeat_at = now() - interval '2 hours' where user_id = $1`, [a.id]));
    const r = await b.client.ok<Start>(START);
    expect(r.startChemistrySession.session).toBeNull();
    expect(r.startChemistrySession.queued).toBe(true);
  });

  it("leaving removes the entry so nobody gets matched to a person who left", async () => {
    await clear();
    const a = await registerAndOnboard(app, { name: "Leave A", city: "Enugu" });
    const b = await registerAndOnboard(app, { name: "Leave B", city: "Enugu", gender: "MAN" });
    await a.client.ok(START);
    await a.client.ok(`mutation { leaveChemistryQueue }`);
    expect((await a.client.ok<Status>(STATUS)).chemistryQueue.queued).toBe(false);
    expect((await b.client.ok<Start>(START)).startChemistrySession.session).toBeNull();
  });

  it("never matches one waiting person to two people at once", async () => {
    await clear();
    const w = await registerAndOnboard(app, { name: "Wait W", city: "Ibadan" });
    const x = await registerAndOnboard(app, { name: "Race X", city: "Ibadan", gender: "MAN" });
    const y = await registerAndOnboard(app, { name: "Race Y", city: "Ibadan", gender: "MAN" });
    await w.client.ok(START);
    const [rx, ry] = await Promise.all([x.client.gql<Start>(START), y.client.gql<Start>(START)]);
    const matched = [rx, ry].filter((r) => r.data?.startChemistrySession.session);
    expect(matched.length).toBeLessThanOrEqual(1);
    const sessions = await app.db.asService((q) => q.query(`select 1 from public.chemistry_sessions where user_a = $1 or user_b = $1`, [w.id]));
    expect(sessions.length).toBeLessThanOrEqual(1);
  });

  it("ends sessions nobody has touched for days", async () => {
    await clear();
    const a = await registerAndOnboard(app, { name: "Idle A", city: "Calabar" });
    const b = await registerAndOnboard(app, { name: "Idle B", city: "Calabar", gender: "MAN" });
    await a.client.ok(START);
    const id = (await b.client.ok<Start>(START)).startChemistrySession.session!.id;
    await app.db.asService(async (q) => {
      await q.query(`alter table public.chemistry_sessions disable trigger user`);
      await q.query(`update public.chemistry_sessions set updated_at = now() - interval '5 days' where id = $1`, [id]);
      await q.query(`alter table public.chemistry_sessions enable trigger user`);
    });
    const c = await registerAndOnboard(app, { name: "Idle C", city: "Calabar" });
    await c.client.ok(START);
    const row = await app.db.asService((q) => q.one<{ stage: string }>(`select stage from public.chemistry_sessions where id = $1`, [id]));
    expect(row?.stage).toBe("ENDED");
  });
});
