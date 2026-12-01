import { expect, test } from "@playwright/test";

// The default headless browser refuses notifications; the full one allows them.
test.use({ channel: "chromium" });

test("a push message becomes a notification with sound", async ({ page, context, baseURL, isMobile }) => {
  test.skip(isMobile, "one browser is enough");
  await context.grantPermissions(["notifications"], { origin: baseURL });
  const worker = await page.request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toContain("no-cache");

  const devtools = await context.newCDPSession(page);
  const registrations: { registrationId: string; scopeURL: string }[] = [];
  devtools.on("ServiceWorker.workerRegistrationUpdated", (e) => registrations.push(...e.registrations));
  await devtools.send("ServiceWorker.enable");

  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => registrations.length).toBeGreaterThan(0);
  await devtools.send("ServiceWorker.deliverPushMessage", {
    origin: new URL(baseURL!).origin,
    registrationId: registrations[0]!.registrationId,
    data: JSON.stringify({ title: "Amara", body: "Sent you a message", url: "/app/messages", tag: "chat-1" }),
  });

  await expect
    .poll(() =>
      page.evaluate(async () => {
        const shown = await (await navigator.serviceWorker.ready).getNotifications();
        return shown.map((n) => ({ title: n.title, body: n.body, silent: n.silent }));
      }),
    )
    .toEqual([{ title: "Amara", body: "Sent you a message", silent: false }]);
});
