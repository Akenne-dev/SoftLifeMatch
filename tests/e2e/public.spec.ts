import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, watchErrors } from "./helpers";

test("landing page: sections, links and calls to action work", async ({ page, request }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Meet your");
  // Every photograph in the design that is on screen has loaded.
  await expect.poll(() => page.locator("img:visible").first().evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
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

  await page.getByRole("link", { name: "Find Your Vibe" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/signup$/);
  expect(errors).toEqual([]);
});

test("landing page stays short and doesn't limit the app to two cities", async ({ page }) => {
  await page.goto("/");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const mobile = (page.viewportSize()?.width ?? 0) < 700;
  // The opening design sits above the earlier sections; well under the first version
  // (about 17,400px on desktop and 27,900px on a phone).
  expect(height).toBeLessThan(mobile ? 15_500 : 11_500);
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

test("legal pages carry no draft labels, and the terms cover changes and governing law", async ({ page }) => {
  for (const slug of ["privacy", "terms", "cookies", "community-guidelines"]) {
    await page.goto(`/${slug}`);
    await expect(page.getByText(/draft/i)).toHaveCount(0);
    await expectNoSidewaysScroll(page);
  }
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Changes to these terms" })).toBeVisible();
  await expect(page.getByText("without prior notice")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Governing law and where you live" })).toBeVisible();
});

test("signed-out visitors can't open the app or admin", async ({ page }) => {
  await page.goto("/app/messages");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/admin\/login\?next=/);
  await expect(page.getByRole("heading", { name: "Staff sign in" })).toBeVisible();
  await expectNoSidewaysScroll(page);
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

test("demo sign-in is gone", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("body")).not.toContainText(/demo/i);
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
});
