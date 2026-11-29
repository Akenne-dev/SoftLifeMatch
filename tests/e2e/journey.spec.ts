import { expect, test, type Page } from "@playwright/test";
import { demoSignIn, watchErrors } from "./helpers";

const next = (page: Page) => page.getByRole("button", { name: "Continue" }).click();

test.describe.serial("a new member's journey", () => {
  let page: Page;
  let errors: string[];
  let friend = "";

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    errors = watchErrors(page);
  });
  test.afterAll(() => page.close());

  test("registers and completes onboarding", async () => {
    await page.goto("/signup");
    await page.getByLabel("What should we call you?").fill("Zuri");
    await page.getByLabel("Email").fill("zuri.e2e@example.com");
    await page.getByLabel("Password", { exact: true }).fill("softlife-pass-123");
    await page.getByLabel("Confirm password").fill("softlife-pass-124");
    await page.getByLabel("Date of birth").fill("1999-04-12");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("The passwords don't match")).toBeVisible();
    await page.getByRole("button", { name: "Show password" }).first().click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "password");
    await page.getByLabel("Confirm password").fill("softlife-pass-123");
    await page.getByRole("checkbox").uncheck();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL(/\/onboarding$/);

    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled(); // a state is required
    await expect(page.getByLabel("State").getByRole("option")).toHaveCount(38); // 37 and the placeholder
    await page.getByLabel("State").selectOption("Lagos");
    await page.getByLabel("Short bio").fill("Brunch, live music and long walks. Here to meet good people.");
    await next(page);
    await page.getByRole("button", { name: /^Friendship Platonic/ }).click();
    await page.getByRole("button", { name: /^Slow dating/ }).click();
    await next(page);
    await page.getByRole("button", { name: /Slow and steady/ }).click();
    await next(page);
    await next(page); // modes: defaults follow the chosen intentions
    for (const name of ["Afrobeats", "Brunch", "Hiking", "Photography", "Live music", "Cooking"]) await page.getByRole("button", { name, exact: true }).click();
    await next(page);
    const prompts = page.getByRole("textbox");
    await expect(prompts).toHaveCount(7);
    for (let i = 0; i < 7; i++) await prompts.nth(i).fill(`Honest answer number ${i + 1}.`);
    await next(page);
    await page.getByRole("button", { name: "Finish" }).click();
    await page.waitForURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Zuri");
  });

  test("switches modes", async () => {
    const sidebar = page.getByRole("complementary", { name: "App navigation" });
    await sidebar.getByRole("radio", { name: "Friends" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-mode", "FRIENDSHIP");
    await expect(sidebar.getByRole("radio", { name: "Friends" })).toBeChecked();
  });

  test("discovers people, sends a like and matches", async () => {
    await page.goto("/app/discover");
    const celebration = page.getByRole("dialog", { name: "New match" });
    for (let i = 0; i < 8 && !(await celebration.isVisible()); i++) {
      const card = page.getByRole("article").first();
      await expect(card).toBeVisible();
      const label = (await card.getAttribute("aria-label"))!;
      friend = label.replace("'s profile", "");
      await card.getByRole("button", { name: "Be friends" }).click();
      await expect(celebration.or(page.getByRole("article", { name: label, exact: true }).first())).toBeVisible().catch(() => undefined);
      await page.waitForTimeout(800);
    }
    await expect(celebration).toBeVisible();
    await expect(celebration).toContainText(friend);
    await celebration.getByRole("link", { name: "Send a message" }).click();
    await page.waitForURL(/\/app\/messages\//);
  });

  test("messages the new match", async () => {
    await page.getByLabel("Message", { exact: true }).fill("Hi! Which brunch spot should we try?");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Which brunch spot should we try?")).toBeVisible();
  });

  test("claims weekly gifts and sends one", async () => {
    await page.goto("/app/gifts");
    await page.getByRole("button", { name: /Claim this week/ }).click();
    await expect(page.getByText(/Claimed! Next refresh/)).toBeVisible();
    await page.getByLabel("Recipient").selectOption({ label: `${friend} (friends)` });
    await page.getByRole("button", { name: "Choose gift" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("radio", { name: /Rose/ })).toHaveCount(0); // romantic gifts are dating-only
    await dialog.getByRole("radio", { name: /Virtual hug/ }).click();
    await dialog.getByRole("button", { name: "Send gift" }).click();
    await expect(dialog.getByText("Virtual hug sent!")).toBeVisible();
  });

  test("creates an activity", async () => {
    await page.goto("/app/activities/new");
    await page.getByRole("radio", { name: "Food adventures" }).click();
    await page.getByLabel("Title").fill("Sunday small chops tasting");
    await page.getByLabel("What's the plan?").fill("We try three spots and rate every puff-puff.");
    await page.getByLabel("Date").fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
    await page.getByLabel("Area or neighbourhood").fill("Yaba");
    await page.getByRole("button", { name: "Publish activity" }).click();
    await page.waitForURL(/\/app\/activities\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sunday small chops tasting");
  });

  test("edits the activity", async () => {
    await page.getByRole("link", { name: "Edit details" }).click();
    const title = page.getByRole("textbox", { name: "Title" }); // role queries skip pages kept hidden
    await expect(title).toHaveValue("Sunday small chops tasting");
    await title.fill("Sunday small chops crawl");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sunday small chops crawl");
  });

  test("reports and blocks an account", async () => {
    await page.goto("/app/matches");
    await page.getByRole("link", { name: new RegExp(friend) }).first().click();
    // Scoped to the page body: the sidebar also has a "Profile" link (your own).
    await page.getByRole("main").getByRole("link", { name: "Profile", exact: true }).click();
    await page.waitForURL(/\/app\/profile\/[0-9a-f-]{36}$/);
    await page.getByRole("button", { name: "More options" }).click();
    await page.getByRole("menuitem", { name: "Report" }).click();
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(page.getByText("Our trust & safety team will review this.")).toBeVisible();
    await page.getByRole("button", { name: "More options" }).click();
    await page.getByRole("menuitem", { name: "Block" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Block", exact: true }).click();
    await page.waitForURL(/\/app\/discover$/);
    await page.goto("/app/settings");
    await expect(page.getByRole("button", { name: "Unblock" })).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test("an admin reviews the report queue", async ({ page }) => {
  const errors = watchErrors(page);
  await demoSignIn(page, "Admin");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.goto("/admin/reports");
  await page.getByRole("button", { name: "Review" }).first().click();
  await page.getByLabel("Note (required)").fill("Checked during end-to-end test.");
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await expect(page.getByText("Report resolved")).toBeVisible();
  for (const s of ["verifications", "users", "audit"]) {
    await page.goto(`/admin/${s}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(errors).toEqual([]);
});
