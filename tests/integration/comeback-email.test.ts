import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPubSub } from "@/server/graphql/pubsub";
import { COMEBACK_DAILY_CAP, sendComebackEmails, sendComebackPushes } from "@/server/services/dailyJobs";
import { createTestApp, registerAndOnboard, type TestApp } from "../helpers/app";

describe("the 'we miss you' email", () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  // Midday in Lagos, so the job is allowed to run.
  const noon = () => {
    const d = new Date();
    d.setUTCHours(11, 0, 0, 0);
    return d;
  };
  const daysAgo = (n: number) => new Date(noon().getTime() - n * 86_400_000).toISOString();
  const emailOf = async (id: string) => (await app.db.asService((q) => q.one<{ email: string }>(`select email from public.users where id = $1`, [id])))!.email;
  const prepare = (id: string, away: number | null, opts: { notifications?: boolean } = {}) =>
    app.db.asService((q) =>
      q.query(`update public.users set email_verified_at = now(), email_notifications = $2, last_active_at = $3, comeback_emailed_at = null where id = $1`, [id, opts.notifications ?? true, away === null ? new Date().toISOString() : daysAgo(away)]),
    );
  const mailsTo = (email: string) => globalThis.__outbox.filter((m) => m.to.toLowerCase() === email.toLowerCase() && m.text.includes("We've missed you"));

  it("emails people away for about a week, with only what is really waiting, and nobody else", async () => {
    const away = await registerAndOnboard(app, { name: "Away Ada" });
    const admirer = await registerAndOnboard(app, { name: "Admirer Ben" });
    const recent = await registerAndOnboard(app, { name: "Recent Rita" });
    const optedOut = await registerAndOnboard(app, { name: "Quiet Quin" });
    const longGone = await registerAndOnboard(app, { name: "Gone Gus" });

    await admirer.client.ok(`mutation($i: SendLikeInput!) { sendLike(input: $i) { like { id } } }`, { i: { profileId: away.id, mode: "FRIENDSHIP", comment: "Hi Ada!" } });
    await prepare(away.id, 10);
    await prepare(recent.id, 2);
    await prepare(optedOut.id, 10, { notifications: false });
    await prepare(longGone.id, 80);
    // The like must have come after Ada's last visit.
    await app.db.asService((q) => q.query(`update public.likes set created_at = $2 where to_user = $1`, [away.id, daysAgo(3)]));
    globalThis.__outbox.length = 0;

    const sent = await sendComebackEmails(app.db, noon());
    expect(sent).toBeGreaterThanOrEqual(1);

    const mail = mailsTo(await emailOf(away.id));
    expect(mail).toHaveLength(1);
    expect(mail[0]!.text).toContain("1 person liked you");
    expect(mail[0]!.text).toContain("Golden Hour");
    expect(mailsTo(await emailOf(recent.id))).toHaveLength(0); // still around
    expect(mailsTo(await emailOf(optedOut.id))).toHaveLength(0); // email notifications are off
    expect(mailsTo(await emailOf(longGone.id))).toHaveLength(0); // too long ago to nag
  });

  it("sends once a day, never twice in a row, and stops for the night", async () => {
    const away = await registerAndOnboard(app, { name: "Twice Tess" });
    await prepare(away.id, 10);
    globalThis.__outbox.length = 0;
    await app.db.asService((q) => q.query(`delete from public.daily_job_runs where job = 'comeback'`));
    const email = await emailOf(away.id);

    const night = noon();
    night.setUTCHours(1, 0, 0, 0); // 2am in Lagos
    expect(await sendComebackEmails(app.db, night)).toBe(0);

    await sendComebackEmails(app.db, noon());
    expect(mailsTo(email)).toHaveLength(1);
    expect(await sendComebackEmails(app.db, noon())).toBe(0); // the day's job already ran
    await app.db.asService((q) => q.query(`delete from public.daily_job_runs where job = 'comeback'`));
    await sendComebackEmails(app.db, noon());
    expect(mailsTo(email)).toHaveLength(1); // emailed recently, so not again
    expect(COMEBACK_DAILY_CAP).toBeLessThanOrEqual(100);
  });

  it("nudges the phone of someone away, only if they turned notifications on, at most once a week", async () => {
    const withPush = await registerAndOnboard(app, { name: "Push Pat" });
    const without = await registerAndOnboard(app, { name: "No Push Nia" });
    await prepare(withPush.id, 5);
    await prepare(without.id, 5);
    await app.db.asService((q) => q.query(`insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, 'https://push.example/pat', 'k', 'a')`, [withPush.id]));
    const nudges = async (id: string) => (await app.db.asService((q) => q.query(`select id from public.notifications where user_id = $1 and title like '%Golden Hour match is waiting%'`, [id]))).length;
    const reset = () => app.db.asService((q) => q.query(`delete from public.daily_job_runs where job = 'comeback-push'`));

    await reset();
    await sendComebackPushes(app.db, getPubSub(), noon());
    expect(await nudges(withPush.id)).toBe(1);
    expect(await nudges(without.id)).toBe(0);
    await reset();
    await sendComebackPushes(app.db, getPubSub(), noon());
    expect(await nudges(withPush.id)).toBe(1); // nudged recently, so not again
  });
});
