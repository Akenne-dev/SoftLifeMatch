import { expect, type Page } from "@playwright/test";
import { PASSWORD } from "./accounts";

/** Collects uncaught exceptions and console errors so tests can assert there are none. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  page.on("pageerror", (e) => errors.push(`pageerror ${page.url()}: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console ${page.url()}: ${m.text()}`);
  });
  return errors;
}

export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `horizontal overflow on ${page.url()}`).toBeLessThanOrEqual(1);
}

export async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/(app|admin|onboarding)$/);
}

/** An image that is really shown, not a broken link. */
export async function expectLoadedImage(page: Page, name: string) {
  const image = page.getByRole("img", { name }).filter({ visible: true }).first();
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth ?? 0), { message: `${name} should load` }).toBeGreaterThan(0);
}

const next = (page: Page) => page.getByRole("button", { name: /^(Continue|Skip for now)/ }).click();

/** Signs up through the real forms, including the profile picture step. */
export async function signUp(page: Page, person: { name: string; email: string; gender: string; photo?: string }) {
  await page.goto("/signup");
  await page.getByLabel("What should we call you?").fill(person.name);
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByLabel("Date of birth").fill("1999-04-12");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding$/);

  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled(); // a state is required
  await expect(page.getByLabel("State").getByRole("option")).toHaveCount(38); // 37 and the placeholder
  await page.getByLabel("State").selectOption("Lagos");
  await page.getByLabel("Gender (optional)").selectOption(person.gender);
  await page.getByLabel("Short bio").fill("Brunch, live music and long walks. Here to meet good people.");
  await next(page);
  const intention = page.getByRole("radio", { name: /^Slow dating/ });
  await page.getByRole("radio", { name: /^Friendship Platonic/ }).click();
  await intention.click();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(1); // only one intention
  await expect(page.locator(".onboarding [role=progressbar] > div")).toHaveCSS("background-color", "rgb(227, 180, 107)");
  await next(page);
  await page.getByRole("button", { name: /Slow and steady/ }).click();
  await next(page);
  await expect(page.getByText("Age range")).toHaveCount(0);
  await next(page); // modes: defaults follow the chosen intention
  for (const interest of ["Afrobeats", "Brunch", "Hiking", "Photography", "Live music", "Cooking"]) await page.getByRole("button", { name: interest, exact: true }).click();
  await next(page);
  const prompts = page.getByRole("textbox");
  await expect(prompts).toHaveCount(7);
  for (let i = 0; i < 7; i++) await prompts.nth(i).fill(`Honest answer number ${i + 1}.`);
  await next(page);

  await expect(page.getByRole("heading", { name: "Add your profile picture" })).toBeVisible();
  if (person.photo) {
    await page.getByLabel("Choose a photo").setInputFiles(person.photo);
    await expectLoadedImage(page, `Photo of ${person.name}`);
  }
  await next(page);
  await page.getByRole("button", { name: "Finish" }).click();
  await page.waitForURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(person.name);
}
