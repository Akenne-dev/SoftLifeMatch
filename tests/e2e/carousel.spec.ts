import { expect, test, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, watchErrors } from "./helpers";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.skip(({ isMobile }) => isMobile, "sets its own phone screen");

const carousel = (page: Page) => page.getByRole("region", { name: "Ways to connect on SoftLifeMatch" });
const dot = (page: Page, n: number) => carousel(page).getByRole("button", { name: new RegExp(`^Show slide ${n}:`) });

/** The dot, the visible slide and the progress bar all agree on slide `n`. */
async function expectSlide(page: Page, n: number) {
  await expect(dot(page, n)).toHaveAttribute("aria-current", "true");
  await expect(carousel(page).locator("[aria-current]")).toHaveCount(1);
  await expect(dot(page, n).getByTestId("carousel-progress")).toHaveCount(1);
  await expect(carousel(page).locator("[data-active=true]")).toHaveAttribute("id", `hero-slide-${n}`);
  await expect(carousel(page).locator("[role=group]:not([inert])")).toHaveCount(1);
  await expect.poll(() => dot(page, n).locator("span").first().evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(30);
}

/** A finger drag sent through the browser, at a finger's pace (instant moves count as a fling, which swallows the next tap). */
async function swipe(page: Page, fromX: number, toX: number, fromY = 300, toY = fromY) {
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: fromX, y: fromY }] });
  for (let i = 1; i <= 8; i++) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: fromX + ((toX - fromX) * i) / 8, y: fromY + ((toY - fromY) * i) / 8 }] });
    await page.waitForTimeout(16);
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await touch.detach();
}

test("swiping, dots and keys change the slide, while the message stays put", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expectSlide(page, 1);
  const heading = page.getByRole("heading", { level: 1 });
  const place = await heading.boundingBox();
  const size = await carousel(page).boundingBox();

  await swipe(page, 330, 80);
  await expectSlide(page, 2);
  await swipe(page, 80, 330);
  await expectSlide(page, 1);
  await swipe(page, 80, 330); // wraps backwards
  await expectSlide(page, 4);
  await swipe(page, 200, 215); // too short to count
  await expectSlide(page, 4);
  await swipe(page, 200, 190, 500, 150); // scrolling the page, not the carousel
  await expectSlide(page, 4);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));

  // A tap while the page is still settling from that scroll can be swallowed by the browser; tap again if so.
  await expect(async () => {
    await dot(page, 3).tap();
    await expect(dot(page, 3)).toHaveAttribute("aria-current", "true", { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await expectSlide(page, 3);
  // A swipe that starts on the button changes the slide without following the link.
  const cta = carousel(page).getByRole("link", { name: "Find Your Vibe" });
  const box = (await cta.boundingBox())!;
  // As with the tap above, a slow machine can swallow the first try.
  await expect(async () => {
    if ((await dot(page, 4).getAttribute("aria-current")) !== "true") await swipe(page, box.x + box.width - 10, box.x - 5, box.y + box.height / 2);
    await expect(dot(page, 4)).toHaveAttribute("aria-current", "true", { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await expectSlide(page, 4);
  await expect(page).toHaveURL(/\/$/);

  await dot(page, 4).focus();
  await page.keyboard.press("ArrowRight");
  await expectSlide(page, 1);
  await expect(dot(page, 1)).toBeFocused();
  await page.keyboard.press("End");
  await expectSlide(page, 4);
  await page.keyboard.press("ArrowLeft");
  await expectSlide(page, 3);

  expect(await heading.boundingBox()).toEqual(place);
  expect(await carousel(page).boundingBox()).toEqual(size);
  for (const n of [1, 2, 3, 4]) {
    await dot(page, n).tap();
    for (const image of await carousel(page).locator(`#hero-slide-${n} img`).all()) {
      await expect.poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
  }
  expect(errors).toEqual([]);
});

test("autoplay moves on after about five and a half seconds, and can be paused", async ({ page }) => {
  await page.goto("/");
  await expectSlide(page, 1);
  const began = Date.now();
  await expect(dot(page, 2)).toHaveAttribute("aria-current", "true", { timeout: 9000 });
  // (The first slide was already running when the clock started, longer on a slow machine.)
  expect(Date.now() - began).toBeGreaterThan(2000);
  await expectSlide(page, 2);

  await carousel(page).getByRole("button", { name: "Pause slideshow" }).tap();
  await page.waitForTimeout(7000);
  await expectSlide(page, 2);
  await carousel(page).getByRole("button", { name: "Play slideshow" }).tap();
  await expect(dot(page, 3)).toHaveAttribute("aria-current", "true", { timeout: 9000 });

  // Choosing a slide yourself stops it.
  await dot(page, 1).tap();
  await expect(carousel(page).getByRole("button", { name: "Play slideshow" })).toBeVisible();
  await page.waitForTimeout(7000);
  await expectSlide(page, 1);
});

test("autoplay waits while the page is hidden", async ({ page }) => {
  await page.goto("/");
  await expectSlide(page, 1);
  const setHidden = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (value ? "hidden" : "visible") });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await setHidden(true);
  const bar = carousel(page).getByTestId("carousel-progress");
  await expect(bar).toHaveCSS("animation-play-state", "paused");
  await page.waitForTimeout(7000);
  await expectSlide(page, 1);
  await setHidden(false);
  await expect(dot(page, 2)).toHaveAttribute("aria-current", "true", { timeout: 9000 });
});

test("with reduced motion nothing moves by itself", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(carousel(page).getByRole("button", { name: /slideshow/ })).toHaveCount(0);
  await page.waitForTimeout(7000);
  await expectSlide(page, 1);
  await dot(page, 2).tap();
  await expectSlide(page, 2);
});

test("fits narrow phones and tablets; wide screens have their own opening", async ({ page }) => {
  for (const width of [320, 390, 768, 1023]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(carousel(page)).toBeVisible();
    await expectNoSidewaysScroll(page);
    for (const button of await carousel(page).getByRole("button").all()) {
      const box = (await button.boundingBox())!;
      expect(Math.min(box.width, box.height), `tap area at ${width}px`).toBeGreaterThanOrEqual(24);
      expect(box.x >= 0 && box.x + box.width <= width).toBe(true);
    }
  }
  await page.setViewportSize({ width: 1366, height: 844 });
  await expect(carousel(page)).toBeHidden();
});
