import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { storeUpload } from "@/server/services/storage";
import { cleanEvent, cleanText, cleanUrl } from "@/server/services/events/sanitize";
import { maybeSyncEvents, nextCities, syncEvents } from "@/server/services/events/sync";
import type { EventProvider } from "@/server/services/events/types";
import { createTestApp, registerAndOnboard, signInAs, type TestApp, type TestClient } from "../helpers/app";

const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const ADD = `mutation($i: AdminEventInput!) { adminCreateExternalEvent(input: $i) { id title imageUrl } }`;
const EVENTS = `query($f: PublicEventFilter) { publicEvents(filter: $f, first: 20) { nodes { id title city isFree priceLabel sourceLabel planCount } pageInfo { hasNextPage } } }`;

describe("public events and Go Together", () => {
  let app: TestApp;
  let admin: TestClient;
  beforeAll(async () => {
    app = await createTestApp({ seed: true });
    admin = await signInAs(app, "admin");
  });
  afterAll(() => app.close());

  it("cleans provider text and links before anything is stored", () => {
    expect(cleanText("<b>Big</b> <script>alert(1)</script>night &amp; more", 50)).toBe("Big night & more");
    expect(cleanUrl("javascript:alert(1)")).toBeNull();
    expect(cleanUrl("https://user:pw@example.com/x")).toBeNull();
    expect(cleanUrl("https://example.com/flyer.jpg")).toBe("https://example.com/flyer.jpg");
    expect(cleanEvent({ provider: "X", providerEventId: "1", title: "Hi", startsAt: new Date(), city: "Lagos" })).toBeNull(); // title too short
    expect(cleanEvent({ provider: "X", providerEventId: "1", title: "Ok show", startsAt: new Date("nope"), city: "Lagos" })).toBeNull();
  });

  it("lets staff add events, keeps members out of staff tools, and shows only upcoming, visible ones", async () => {
    const member = await registerAndOnboard(app, { name: "Event Fan" });
    const base = { description: "<i>Live</i> music", startsAt: day(3), city: "Lagos", state: "Lagos", eventUrl: "https://example.com/e1", organiserName: "Show Co", priceNaira: 5000 };
    expect((await member.client.gql(ADD, { i: { ...base, title: "Sneaky listing" } })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    const lagos = await admin.ok<{ adminCreateExternalEvent: { id: string } }>(ADD, { i: { ...base, title: "Lagos Live Night" } });
    await admin.ok(ADD, { i: { ...base, title: "Ibadan Free Jam", city: "Ibadan", state: "Oyo", priceNaira: null, isFree: true } });
    await admin.ok(ADD, { i: { ...base, title: "Last month's party", startsAt: day(-30) } }).catch(() => undefined);
    expect((await admin.gql(ADD, { i: { ...base, title: "Bad link event", eventUrl: "javascript:alert(1)" } })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");

    const all = await member.client.ok<{ publicEvents: { nodes: { title: string; city: string; isFree: boolean | null; priceLabel: string | null; sourceLabel: string }[] } }>(EVENTS, { f: {} });
    const titles = all.publicEvents.nodes.map((e) => e.title);
    expect(titles).toEqual(expect.arrayContaining(["Lagos Live Night", "Ibadan Free Jam"]));
    expect(titles).not.toContain("Last month's party");
    expect(all.publicEvents.nodes.find((e) => e.title === "Lagos Live Night")).toMatchObject({ priceLabel: expect.stringContaining("5,000"), sourceLabel: "Added by SoftLifeMatch" });
    const ibadan = await member.client.ok<{ publicEvents: { nodes: { title: string }[] } }>(EVENTS, { f: { city: "ibadan" } });
    expect(ibadan.publicEvents.nodes.map((e) => e.title)).toEqual(["Ibadan Free Jam"]);
    const free = await member.client.ok<{ publicEvents: { nodes: { title: string }[] } }>(EVENTS, { f: { freeOnly: true } });
    expect(free.publicEvents.nodes.every((e) => e.title === "Ibadan Free Jam")).toBe(true);
    const found = await member.client.ok<{ publicEvents: { nodes: { title: string }[] } }>(EVENTS, { f: { search: "live night" } });
    expect(found.publicEvents.nodes.map((e) => e.title)).toEqual(["Lagos Live Night"]);

    // The description is stored as plain text.
    const detail = await member.client.ok<{ publicEvent: { description: string } }>(`query($id: ID!) { publicEvent(id: $id) { description } }`, { id: lagos.adminCreateExternalEvent.id });
    expect(detail.publicEvent.description).toBe("Live music");

    // Hiding takes it away from members, and unhiding brings it back.
    await admin.ok(`mutation($id: ID!) { adminSetEventHidden(id: $id, hidden: true, reason: "Wrong date") { hidden } }`, { id: lagos.adminCreateExternalEvent.id });
    expect((await member.client.ok<{ publicEvent: unknown }>(`query($id: ID!) { publicEvent(id: $id) { id } }`, { id: lagos.adminCreateExternalEvent.id })).publicEvent).toBeNull();
    expect((await member.client.ok<{ publicEvents: { nodes: { title: string }[] } }>(EVENTS, { f: {} })).publicEvents.nodes.map((e) => e.title)).not.toContain("Lagos Live Night");
    await admin.ok(`mutation($id: ID!) { adminSetEventHidden(id: $id, hidden: false) { hidden } }`, { id: lagos.adminCreateExternalEvent.id });
    const audit = await app.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.audit_logs where action in ('events.created', 'events.hidden', 'events.unhidden')`));
    expect(audit!.n).toBeGreaterThanOrEqual(4);
  });

  it("doesn't create duplicates, and a failing provider never breaks anything", async () => {
    const input = { title: "Duplicate Fest", startsAt: day(5), city: "Abuja", state: "FCT" };
    await admin.ok(ADD, { i: input });
    const again = await admin.gql(ADD, { i: { ...input, title: "duplicate fest" } });
    expect(again.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT"); // same title, day and city
    const rows = await app.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.external_events where lower(title) = 'duplicate fest'`));
    expect(rows!.n).toBe(1);

    const flaky: EventProvider = { name: "FLAKY", label: "Flaky", configured: () => true, help: "", fetchEvents: async () => { throw new Error("quota exceeded"); } };
    const unconfigured: EventProvider = { name: "NOKEY", label: "No key", configured: () => false, help: "Needs a key", fetchEvents: async () => { throw new Error("must not be called"); } };
    const good: EventProvider = {
      name: "GOOD",
      label: "Good",
      configured: () => true,
      help: "",
      fetchEvents: async () => [
        { provider: "GOOD", providerEventId: "g1", title: "Provider Concert", startsAt: new Date(Date.now() + 6 * 86_400_000), city: "Lagos", eventUrl: "https://example.com/g1" },
        { provider: "GOOD", providerEventId: "g1", title: "Provider Concert (updated)", startsAt: new Date(Date.now() + 6 * 86_400_000), city: "Lagos" },
        { provider: "GOOD", providerEventId: "bad", title: "x", startsAt: new Date(), city: "Lagos" },
      ],
    };
    expect(await syncEvents(app.db, [flaky, unconfigured, good])).toBe(2); // the duplicate id updates the same row; the bad record is skipped
    const stored = await app.db.asService((q) => q.query<{ title: string }>(`select title from public.external_events where provider = 'GOOD'`));
    expect(stored).toEqual([{ title: "Provider Concert (updated)" }]);
    const runs = await app.db.asService((q) => q.query<{ provider: string; ok: boolean; error: string | null }>(`select provider, ok, error from public.event_sync_runs order by provider`));
    expect(runs).toEqual([
      { provider: "FLAKY", ok: false, error: "quota exceeded" },
      { provider: "GOOD", ok: true, error: null },
    ]);
  });

  it("refreshes events about once a day, never more, so the free allowance lasts", async () => {
    let calls = 0;
    const daily: EventProvider = {
      name: "DAILY",
      label: "Daily",
      configured: () => true,
      help: "",
      fetchEvents: async () => {
        calls += 1;
        return [{ provider: "DAILY", providerEventId: "d1", title: "Daily Listing", startsAt: new Date(day(4)), city: "Lagos" }];
      },
    };
    // Every state is covered: the three biggest cities each time, the rest in turn.
    const first = await nextCities(app.db, 5);
    expect(first.slice(0, 3).map((c) => c.slug).sort()).toEqual(["abuja", "ibadan", "lagos"]);
    expect((await app.db.asService((q) => q.one<{ n: number }>(`select count(*)::int as n from public.event_cities where active`)))!.n).toBeGreaterThanOrEqual(37);
    const off: EventProvider = { ...daily, name: "OFF", configured: () => false };
    expect(await maybeSyncEvents(app.db, 24, [off])).toBeNull(); // nothing configured: nothing runs
    expect(await maybeSyncEvents(app.db, 24, [daily])).toBe(1);
    expect(await maybeSyncEvents(app.db, 24, [daily])).toBeNull(); // ran less than a day ago
    expect(calls).toBe(1);
    await app.db.asService((q) => q.query(`update public.event_sync_runs set started_at = now() - interval '25 hours' where provider = 'DAILY'`));
    expect(await maybeSyncEvents(app.db, 24, [daily])).not.toBeNull(); // a day later it runs again
    expect(calls).toBe(2);
  });

  it("runs Go Together: a plan linked to an event, with its own host, approvals and capacity", async () => {
    const host = await registerAndOnboard(app, { name: "Gola Host" });
    const one = await registerAndOnboard(app, { name: "Guest One" });
    const two = await registerAndOnboard(app, { name: "Guest Two" });
    const ev = await admin.ok<{ adminCreateExternalEvent: { id: string } }>(ADD, { i: { title: "Go Together Gig", startsAt: day(7), city: "Lagos", venueName: "Freedom Park" } });
    const eventId = ev.adminCreateExternalEvent.id;
    const category = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.activity_categories where slug = 'concerts'`)))!.id;
    const input = { categoryId: category, title: "Going to Go Together Gig", description: "Meet before the show and go in together.", startsAt: day(7), areaLabel: "Freedom Park", city: "Lagos", maxParticipants: 2, intention: "FRIENDSHIP", externalEventId: eventId };
    const CREATE = `mutation($i: ActivityInput!) { createActivity(input: $i) { id externalEvent { id title } } }`;

    expect((await host.client.gql(CREATE, { i: { ...input, externalEventId: "00000000-0000-4000-8000-000000000000" } })).errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    const plan = await host.client.ok<{ createActivity: { id: string; externalEvent: { title: string } } }>(CREATE, { i: input });
    expect(plan.createActivity.externalEvent.title).toBe("Go Together Gig");
    // A second group for the same event, from someone else: groups are never merged.
    await one.client.ok(CREATE, { i: { ...input, title: "Going with the girls", maxParticipants: 6 } });

    const view = await two.client.ok<{ publicEvent: { planCount: number; plans: { id: string; title: string }[] } }>(`query($id: ID!) { publicEvent(id: $id) { planCount plans { id title } } }`, { id: eventId });
    expect(view.publicEvent.planCount).toBe(2);
    expect(view.publicEvent.plans.map((p) => p.title).sort()).toEqual(["Going to Go Together Gig", "Going with the girls"]);

    // Join requests: no duplicates, host approves, capacity of 2 (host + 1) holds.
    const REQUEST = `mutation($id: ID!) { requestToJoinActivity(activityId: $id) { myRequestStatus } }`;
    await one.client.ok(REQUEST, { id: plan.createActivity.id });
    expect((await one.client.ok<{ requestToJoinActivity: { myRequestStatus: string } }>(REQUEST, { id: plan.createActivity.id })).requestToJoinActivity.myRequestStatus).toBe("PENDING");
    await two.client.ok(REQUEST, { id: plan.createActivity.id });
    const pending = await host.client.ok<{ activity: { pendingRequests: { id: string; profile: { displayName: string } }[] } }>(`query($id: ID!) { activity(id: $id) { pendingRequests { id profile { displayName } } } }`, { id: plan.createActivity.id });
    expect(pending.activity.pendingRequests).toHaveLength(2);
    expect((await two.client.gql(`mutation($r: ID!) { approveActivityRequest(requestId: $r) { id } }`, { r: pending.activity.pendingRequests[0]!.id })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN"); // only the host decides
    const APPROVE = `mutation($r: ID!) { approveActivityRequest(requestId: $r) { status participantCount } }`;
    await host.client.ok(APPROVE, { r: pending.activity.pendingRequests[0]!.id });
    const full = await host.client.gql(APPROVE, { r: pending.activity.pendingRequests[1]!.id });
    expect(full.errors?.[0]?.extensions?.code).toBe("CONFLICT"); // the group is full
  });

  it("lets only the host or staff set an activity's cover picture", async () => {
    const host = await registerAndOnboard(app, { name: "Cover Host" });
    const other = await registerAndOnboard(app, { name: "Cover Other" });
    const category = (await app.db.asService((q) => q.one<{ id: string }>(`select id from public.activity_categories where slug = 'food'`)))!.id;
    const made = await host.client.ok<{ createActivity: { id: string } }>(`mutation($i: ActivityInput!) { createActivity(input: $i) { id } }`, {
      i: { categoryId: category, title: "Cover test brunch", description: "A brunch with a cover picture.", startsAt: day(4), areaLabel: "Yaba", city: "Lagos", maxParticipants: 6, intention: "FRIENDSHIP" },
    });
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    const token = async (c: TestClient) => {
      const t = await c.ok<{ createUpload: { token: string } }>(`mutation($i: UploadRequestInput!) { createUpload(input: $i) { token } }`, { i: { purpose: "ACTIVITY_IMAGE", contentType: "image/png", sizeBytes: png.length } });
      await storeUpload(t.createUpload.token, "image/png", png);
      return t.createUpload.token;
    };
    const SET = `mutation($a: ID!, $t: String!) { setActivityImage(activityId: $a, uploadToken: $t) { imageUrl } }`;
    expect((await other.client.gql(SET, { a: made.createActivity.id, t: await token(other.client) })).errors?.[0]?.extensions?.code).toBe("FORBIDDEN");
    const ok = await host.client.ok<{ setActivityImage: { imageUrl: string } }>(SET, { a: made.createActivity.id, t: await token(host.client) });
    expect(ok.setActivityImage.imageUrl).toMatch(/^\/api\/media\//);
    const byStaff = await admin.ok<{ setActivityImage: { imageUrl: string } }>(SET, { a: made.createActivity.id, t: await token(admin) });
    expect(byStaff.setActivityImage.imageUrl).toMatch(/^\/api\/media\//);
    expect((await host.client.ok<{ removeActivityImage: { imageUrl: string | null } }>(`mutation($a: ID!) { removeActivityImage(activityId: $a) { imageUrl } }`, { a: made.createActivity.id })).removeActivityImage.imageUrl).toBeNull();
  });
});
