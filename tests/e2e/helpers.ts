import { expect, type Page } from "@playwright/test";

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

export async function demoSignIn(page: Page, account: "Member" | "Admin") {
  await page.goto("/login");
  await page.getByRole("button", { name: new RegExp(`^${account}`) }).click();
  await page.waitForURL(account === "Member" ? /\/app$/ : /\/admin$/);
}
