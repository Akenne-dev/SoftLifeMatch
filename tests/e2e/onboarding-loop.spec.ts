import { test } from "@playwright/test";
import { signUp } from "./helpers";

test("finishing onboarding lands on the app and stays there, even if the app was opened first", async ({ page, isMobile }) => {
  test.skip(isMobile, "one browser is enough");
  test.setTimeout(150_000);
  // Answer as slowly as a real server far away does.
  await page.route("**/api/graphql*", async (route) => {
    await new Promise((r) => setTimeout(r, 700));
    await route.continue();
  });
  await signUp(page, { name: "Looper", email: "looper.e2e@example.com", gender: "WOMAN", throughApp: true });
});
