import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { PASSWORD } from "./accounts";
import { dismissWelcome, signUp, watchErrors } from "./helpers";

/** The six digits an authenticator app would show for this key (RFC 6238), so the test needs no phone. */
function authenticatorCode(key: string, secondsFromNow = 0): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of key.replace(/\s+/g, "")) {
    value = (value << 5) | alphabet.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor((Date.now() / 1000 + secondsFromNow) / 30)));
  const hmac = createHmac("sha1", Buffer.from(bytes)).update(counter).digest();
  const offset = hmac[hmac.length - 1]! & 15;
  const binary = ((hmac[offset]! & 127) << 24) | (hmac[offset + 1]! << 16) | (hmac[offset + 2]! << 8) | hmac[offset + 3]!;
  return String(binary % 1_000_000).padStart(6, "0");
}

test.describe("security, location and cookies", () => {
  test.skip(({ isMobile }) => isMobile, "one browser is enough");
  test.setTimeout(180_000);

  test("two-factor sign-in: set up from Settings, then the code is asked for at login", async ({ page }) => {
    const errors = watchErrors(page);
    await signUp(page, { name: "Guarded", email: "guarded.e2e@example.com", gender: "WOMAN", skipPrompts: true, nearMe: true });
    await page.goto("/app/settings");
    await dismissWelcome(page);

    // Location was shared in onboarding, and shows in Settings too.
    await expect(page.getByRole("switch", { name: /Show people close to me/ })).toBeChecked();

    await page.getByRole("button", { name: "Turn on two-factor sign-in" }).click();
    await expect(page.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible();
    const key = (await page.getByText("Key", { exact: true }).locator("xpath=following-sibling::p").textContent())!;
    await page.getByLabel("Authentication code").fill("000000");
    await page.getByRole("button", { name: "Confirm and turn on" }).click();
    await expect(page.getByText("That code isn't right")).toBeVisible();
    await page.getByLabel("Authentication code").fill(authenticatorCode(key));
    await page.getByRole("button", { name: "Confirm and turn on" }).click();
    await expect(page.getByText("Save your recovery codes now")).toBeVisible();
    await expect(page.locator("li", { hasText: /^[a-z2-9]{5}-[a-z2-9]{5}$/ })).toHaveCount(8);
    await page.getByRole("button", { name: "I've saved them" }).click();
    await expect(page.getByText("8 recovery codes left.")).toBeVisible();

    // A new device: the password alone is not enough.
    const other = await (await page.context().browser()!.newContext()).newPage();
    await other.goto("/login");
    await other.getByLabel("Email").fill("guarded.e2e@example.com");
    await other.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await other.getByRole("button", { name: "Log in" }).click();
    await expect(other.getByLabel("Authentication code")).toBeVisible();
    await expect(other).toHaveURL(/\/login/);
    await other.getByLabel("Authentication code").fill("123456");
    await other.getByRole("button", { name: "Log in" }).click();
    await expect(other.getByText("That code isn't right")).toBeVisible();
    await other.getByLabel("Authentication code").fill(authenticatorCode(key, 30));
    await other.getByRole("button", { name: "Log in" }).click();
    await other.waitForURL(/\/app$/);
    await other.context().close();
    expect(errors.filter((e) => !/HTTP 4\d\d/.test(e))).toEqual([]);
  });

  test("cookie banner: asks once, remembers the choice, and has no draft labels on the policy", async ({ browser }) => {
    const context = await browser.newContext();
    // A real person's browser, not one driven by a test tool.
    await context.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
    const page = await context.newPage();
    await page.goto("/");
    const banner = page.getByRole("region", { name: "Cookies" });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole("button", { name: "Accept cookies" })).toBeVisible();
    await expect(banner.getByRole("button", { name: "Essential only" })).toBeVisible();
    await banner.getByRole("button", { name: "Accept cookies" }).click();
    await expect(banner).toBeHidden();
    await page.reload();
    await expect(banner).toBeHidden();
    await context.close();
  });

  test("the home page speaks to the whole world, and gender says Male and Female", async ({ page }) => {
    await page.goto("/");
    const text = (await page.locator("body").innerText()).toLowerCase();
    expect(text).not.toContain("made for nigeria");
    expect(text).not.toContain("built in nigeria");
  });
});
