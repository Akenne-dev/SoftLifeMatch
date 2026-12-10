import { expect, test } from "@playwright/test";
import { dismissWelcome, expectNoSidewaysScroll, expectReadable, signUp, watchErrors } from "./helpers";

/** Set SCREENSHOT_DIR to keep pictures of each page. */
const shots = process.env.SCREENSHOT_DIR;

test("dark theme stays readable, with Cinema, All and greyed-out interests", async ({ page, isMobile }) => {
  test.skip(isMobile, "one browser is enough");
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await signUp(page, { name: "Tola", email: "tola.e2e@example.com", gender: "WOMAN", photo: "tests/e2e/fixtures/couple.jpg" });
  const shot = async (name: string) => {
    if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  };

  await page.goto("/app/settings");
  await dismissWelcome(page);
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expectReadable(page.getByRole("heading", { name: "Appearance" }));
  const all = page.getByRole("button", { name: "All", exact: true }).first();
  await all.click();
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Non-binary" }).first()).toHaveAttribute("aria-pressed", "true");
  // Cards take the dark accent too: its text and the highlight behind the current menu item.
  await page.goto("/app");
  await expectReadable(page.getByRole("link", { name: "View all connections" }));
  await expectReadable(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" }));
  await shot("dark-settings");

  // The choice is applied before the page is drawn, on every page of the app.
  for (const [path, name] of [
    ["/app", "dark-home"],
    ["/app/discover", "dark-discover"],
    ["/app/messages", "dark-messages"],
    ["/app/gifts", "dark-gifts"],
    ["/app/profile", "dark-profile"],
    ["/app/activities", "dark-activities"],
  ] as const) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expectReadable(page.getByRole("heading", { level: 1 }).first());
    await expectNoSidewaysScroll(page);
    await page.waitForLoadState("networkidle", { timeout: 2_000 }).catch(() => {});
    await shot(name);
  }

  await page.getByRole("tab", { name: "Cinema" }).click();
  await expect(page.getByRole("link", { name: "Find cinemas" })).toBeVisible();
  await page.getByLabel("Cinema city").selectOption("Ibadan");
  await expect(page.getByRole("link", { name: "Today's showtimes" })).toHaveAttribute("href", /Ibadan/);
  await shot("dark-cinema");
  await page.getByRole("link", { name: "Plan a movie night" }).click();
  await expect(page.getByLabel("Title")).toHaveValue(/Movie night/);

  // Two picks fill a topic, and the rest of it greys out.
  await page.goto("/app/profile?edit=interests");
  const card = page.locator("#interests");
  await expect(card.getByRole("button").first()).toBeVisible();
  await expect(card.locator("button[aria-pressed]:disabled").first()).toBeVisible();
  await shot("dark-interests");

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(errors).toEqual([]);
});
