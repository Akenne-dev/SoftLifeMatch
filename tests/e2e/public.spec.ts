import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, watchErrors } from "./helpers";

test("landing page: sections, links and calls to action work", async ({ page, request }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Meet your people.");
  for (const id of ["discover", "how-it-works", "features", "safety", "pricing"]) await expect(page.locator(`#${id}`)).toBeAttached();
  await expectNoSidewaysScroll(page);

  // Every internal link resolves, and every in-page anchor has a target.
  const hrefs = await page.locator("a[href]").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
  for (const href of hrefs) {
    expect(href, "placeholder link").not.toBe("#");
    if (!href.startsWith("/") && !href.startsWith("#")) continue;
    const [path, hash] = href.split("#");
    if (path) expect((await request.get(path)).status(), href).toBeLessThan(400);
    if (hash && (path === "/" || path === "")) await expect(page.locator(`#${hash}`), href).toBeAttached();
  }

  await page.getByRole("link", { name: "Find Your Vibe" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  expect(errors).toEqual([]);
});

test("landing page stays short and doesn't limit the app to two cities", async ({ page }) => {
  await page.goto("/");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const mobile = (page.viewportSize()?.width ?? 0) < 700;
  // Half of the first version (about 17,400px on desktop and 27,900px on a phone).
  expect(height).toBeLessThan(mobile ? 14_000 : 8_700);
  await expect(page.locator("body")).not.toContainText("Lagos & Abuja");
});

test("landing page content is visible with reduced motion and without JavaScript", async ({ browser }) => {
  for (const options of [{ reducedMotion: "reduce" as const }, { javaScriptEnabled: false }]) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await page.goto("/");
    const headings = page.locator("main h1, main h2, main h3");
    expect(await headings.count()).toBeGreaterThan(25);
    for (let i = 0; i < (await headings.count()); i++) {
      const heading = headings.nth(i);
      // With motion allowed, sections fade in as they scroll into view.
      if (!("reducedMotion" in options)) await heading.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await expect
        .poll(
          () =>
            heading.evaluate((node) => {
              let opacity = 1;
              for (let el: Element | null = node; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity);
              return opacity;
            }),
          { message: `${await heading.textContent()} ${JSON.stringify(options)}` },
        )
        .toBeGreaterThan(0.5);
    }
    await context.close();
  }
});

test("legal pages are clearly marked as drafts", async ({ page }) => {
  for (const slug of ["privacy", "terms", "cookies", "community-guidelines"]) {
    await page.goto(`/${slug}`);
    await expect(page.getByText("Draft document.")).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});

test("signed-out visitors can't open the app or admin", async ({ page }) => {
  await page.goto("/app/messages");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=/);
});

test("under-18 sign-up is refused", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("What should we call you?").fill("Young");
  await page.getByLabel("Email").fill("young@example.com");
  await page.getByLabel("Password", { exact: true }).fill("softlife-pass-123");
  await page.getByLabel("Confirm password").fill("softlife-pass-123");
  await page.getByLabel("Date of birth").fill(`${new Date().getFullYear() - 15}-01-01`);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("SoftLifeMatch is for adults aged 18 and over")).toBeVisible();
});

test("signed-in screens render without errors or sideways scrolling", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/login");
  await page.getByRole("button", { name: /^Member/ }).click();
  await page.waitForURL(/\/app$/);
  const screens = ["", "discover", "activities", "activities/new", "chemistry", "matches", "messages", "moments", "gifts", "profile", "love-dna", "vibe-check", "cupid", "double-dates", "premium", "settings", "notifications"];
  for (const s of screens) {
    await page.goto(`/app/${s}`);
    await expect(page.locator("main h1").first(), `/app/${s}`).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
  await page.goto("/app/messages");
  await page.locator("main ul a").first().click();
  await expect(page.getByLabel("Message", { exact: true })).toBeVisible();
  await expectNoSidewaysScroll(page);
  expect(errors).toEqual([]);
});
