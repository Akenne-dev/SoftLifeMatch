import { expect, type Locator, type Page } from "@playwright/test";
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
  const wide =
    overflow > 1
      ? await page.evaluate(() =>
          [...document.querySelectorAll("body *")]
            .filter((el) => {
              if (el.getBoundingClientRect().right <= window.innerWidth + 1) return false;
              for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) if (getComputedStyle(up).overflowX !== "visible") return false;
              return true;
            })
            .slice(-6)
            .map((el) => `<${el.tagName.toLowerCase()} class="${el.getAttribute("class") ?? ""}"> ${(el.textContent ?? "").trim().slice(0, 40)} → ${Math.round(el.getBoundingClientRect().right)}`),
        )
      : [];
  expect(overflow, `horizontal overflow on ${page.url()}\n${wide.join("\n")}`).toBeLessThanOrEqual(1);
}

/** Text that can actually be read: contrast against the nearest solid background. */
export async function expectReadable(locator: Locator) {
  const ratio = await locator.evaluate((el) => {
    const rgba = (value: string) => {
      const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = value;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255] as const;
    };
    // Layer every background from the page down to the element.
    const chain: Element[] = [];
    for (let node: Element | null = el; node; node = node.parentElement) chain.unshift(node);
    let bg = [255, 255, 255];
    for (const node of chain) {
      const [r, g, b, a] = rgba(getComputedStyle(node).backgroundColor);
      bg = [r, g, b].map((c, i) => c * a + bg[i]! * (1 - a));
    }
    const [r, g, b, a] = rgba(getComputedStyle(el).color);
    const fg = [r, g, b].map((c, i) => c * a + bg[i]! * (1 - a));
    const light = (c: number[]) => {
      const [x, y, z] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * x! + 0.7152 * y! + 0.0722 * z!;
    };
    const [hi, lo] = [light(fg), light(bg)].sort((p, q) => q - p);
    return (hi! + 0.05) / (lo! + 0.05);
  });
  expect(ratio, `contrast of "${await locator.textContent()}"`).toBeGreaterThanOrEqual(4.5);
}

/** Every member sees a one-time "money credited" welcome the first time they reach the app. Close it. */
export async function dismissWelcome(page: Page) {
  const later = page.getByRole("button", { name: "Later" });
  if (await later.waitFor({ state: "visible", timeout: 10000 }).then(() => true, () => false)) {
    await later.click();
    await expect(later).toBeHidden();
  }
}

export async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/(app|admin|onboarding)$/);
  if (page.url().endsWith("/app")) await dismissWelcome(page);
}

/** An image that is really shown, not a broken link. */
export async function expectLoadedImage(page: Page, name: string) {
  const image = page.getByRole("img", { name }).filter({ visible: true }).first();
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth ?? 0), { message: `${name} should load` }).toBeGreaterThan(0);
}

const next = (page: Page) => page.getByRole("button", { name: /^(Continue|Skip for now)/ }).click();

/** Signs up through the real forms, including the profile picture step. */
export async function signUp(page: Page, person: { name: string; email: string; gender: string; photo?: string; skipPrompts?: boolean; nearMe?: boolean; throughApp?: boolean }) {
  await page.goto("/signup");
  await page.getByLabel("What should we call you?").fill(person.name);
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByLabel("Date of birth").fill("1999-04-12");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Your account has been created successfully.")).toBeVisible();
  await page.getByRole("button", { name: "Continue to set up your profile" }).click();
  await page.waitForURL(/\/onboarding$/);

  if (person.throughApp) {
    // Opening the app before finishing sends you back to onboarding (the same page session).
    await page.goto("/app");
    await page.waitForURL(/\/onboarding$/);
  }

  // Step 1 of 4: about you. A place is required, and the country list covers the world.
  await expect(page.getByText("Step 1 of 4")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await page.getByLabel("Country").selectOption("NG");
  await expect(page.getByLabel("State").getByRole("option")).toHaveCount(38); // 37 and the placeholder
  await page.getByLabel("State").selectOption("Lagos");
  await page.getByLabel("Gender (optional)").selectOption(person.gender);
  await page.getByLabel("Short bio").fill("Brunch, live music and long walks. Here to meet good people.");
  await expect(page.getByText("Show people close to me")).toBeVisible();
  if (person.nearMe) {
    await page.context().grantPermissions(["geolocation"]);
    await page.context().setGeolocation({ latitude: 6.5244, longitude: 3.3792 });
    await page.getByRole("switch", { name: /Show people close to me/ }).click();
    await expect(page.getByRole("switch", { name: /Show people close to me/ })).toBeChecked();
  }
  await next(page);

  // Step 2 of 4: what you want, your pace, and where you appear.
  await expect(page.getByText("Step 2 of 4")).toBeVisible();
  const intention = page.getByRole("radio", { name: /^Slow dating/ });
  await page.getByRole("radio", { name: /^Friendship Platonic/ }).click();
  await intention.click();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(1); // only one intention
  await expect(page.locator(".onboarding [role=progressbar] > div")).toHaveCSS("background-color", "rgb(232, 184, 102)");
  await page.getByRole("radio", { name: /Slow and steady/ }).click();
  await expect(page.getByRole("radio", { name: /^Friendship Platonic/ })).toHaveCSS("opacity", "0.45"); // the other answers grey out
  await expect(page.getByText("Age range")).toHaveCount(0);
  await next(page);

  // Step 3 of 4: interests.
  await expect(page.getByText("Step 3 of 4")).toBeVisible();
  for (const interest of ["Afrobeats", "Brunch", "Hiking", "Photography", "Live music", "Cooking"]) await page.getByRole("button", { name: interest, exact: true }).click();
  await next(page);

  // Step 4 of 4: a picture and some prompts (which can be skipped).
  await expect(page.getByText("Step 4 of 4")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Show yourself" })).toBeVisible();
  const prompts = page.getByRole("textbox");
  await expect(prompts).toHaveCount(7);
  if (person.skipPrompts) {
    // "Prefer not to answer": nothing has to be filled in.
    await page.getByRole("switch", { name: /Prefer not to answer/ }).click();
    await expect(prompts.first()).toBeDisabled();
  } else {
    for (let i = 0; i < 7; i++) await prompts.nth(i).fill(`Honest answer number ${i + 1}.`);
  }
  if (person.photo) {
    await page.getByLabel("Choose photos").setInputFiles(person.photo);
    await expectLoadedImage(page, `Photo of ${person.name}`);
  }
  await page.getByRole("button", { name: "Finish" }).click();
  await page.waitForURL(/\/app$/);
  await dismissWelcome(page);
  if (person.throughApp) {
    // It must stay on the app, not bounce back and forth with onboarding.
    const moves: string[] = [];
    page.on("framenavigated", (f) => f === page.mainFrame() && moves.push(f.url()));
    await page.waitForTimeout(3000);
    expect(moves.filter((u) => u.includes("/onboarding"))).toEqual([]);
    await expect(page).toHaveURL(/\/app$/);
  }
  await expect(page.getByRole("heading", { level: 1 })).toContainText(person.name);
}
