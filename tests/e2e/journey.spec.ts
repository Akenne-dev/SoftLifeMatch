import { expect, test, type Page } from "@playwright/test";
import { ADMIN } from "./accounts";
import { expectLoadedImage, expectNoSidewaysScroll, expectReadable, logIn, signUp, watchErrors } from "./helpers";

/** Two real members, created through the sign-up form, then the admin. */
test.describe.serial("two members meet", () => {
  let zuri: Page;
  let kofi: Page;
  let zuriErrors: string[];
  let kofiErrors: string[];

  test.beforeAll(async ({ browser }) => {
    zuri = await (await browser.newContext()).newPage();
    kofi = await (await browser.newContext()).newPage();
    zuriErrors = watchErrors(zuri);
    kofiErrors = watchErrors(kofi);
  });
  test.afterAll(async () => {
    await zuri.context().close();
    await kofi.context().close();
  });

  test("both sign up and add a profile picture", async () => {
    await signUp(zuri, { name: "Zuri", email: "zuri.e2e@example.com", gender: "WOMAN", photo: "tests/e2e/fixtures/couple.jpg" });
    await signUp(kofi, { name: "Kofi", email: "kofi.e2e@example.com", gender: "MAN", photo: "public/icons/icon-512.png" });
    await expect(zuri.getByText("Confirm your email").filter({ visible: true })).toBeVisible();
  });

  test("the picture shows in the profile preview, and on a second device", async ({ browser }) => {
    await zuri.goto("/app/profile");
    await expectLoadedImage(zuri, "Photo of Zuri");
    await zuri.getByRole("main").getByRole("link", { name: "Preview" }).click();
    await zuri.waitForURL(/\/app\/profile\/[0-9a-f-]{36}$/);
    await expectLoadedImage(zuri, "Photo of Zuri");

    const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await logIn(phone, "zuri.e2e@example.com");
    await phone.goto("/app/profile");
    await expectLoadedImage(phone, "Photo of Zuri");
    await expect(phone.getByRole("link", { name: "Change profile picture" })).toBeVisible();
    await expectNoSidewaysScroll(phone);
    await phone.context().close();
  });

  test("they like each other and both see the pictures and names merge", async () => {
    await kofi.goto("/app");
    await zuri.goto("/app/discover");
    const beFriends = zuri.getByRole("article", { name: "Kofi's profile" }).getByRole("button", { name: "Be friends" });
    await expectReadable(beFriends);
    await beFriends.click();
    await expect(zuri.getByRole("article", { name: "Kofi's profile" })).toHaveCount(0);

    await kofi.goto("/app/discover");
    // Wide screens show a plain card: no swipe hint.
    await expect(kofi.getByText("Swipe right to like")).toBeHidden();
    // Kofi swipes Zuri's card to the right on a phone-sized screen (in Friends, to match her request).
    const wide = kofi.viewportSize()!;
    await kofi.setViewportSize({ width: 390, height: 844 });
    await kofi.getByRole("tab", { name: "Friends" }).click();
    await kofi.waitForTimeout(1500); // the deck reloads for the new tab
    await expect(kofi.getByRole("article", { name: "Zuri's profile" })).toBeVisible();
    const box = (await kofi.getByTestId("swipe-card").boundingBox())!;
    const start = { x: box.x + box.width / 2, y: box.y + 80 };
    await kofi.mouse.move(start.x, start.y);
    await kofi.mouse.down();
    await kofi.mouse.move(start.x + 260, start.y, { steps: 12 });
    await kofi.mouse.up();
    await kofi.setViewportSize(wide);
    for (const [page, names] of [[kofi, "Kofi and Zuri"], [zuri, "Zuri and Kofi"]] as const) {
      const celebration = page.getByRole("dialog", { name: "New match" });
      await expect(celebration).toBeVisible();
      await expect(celebration.getByTestId("merged-picture")).toBeVisible();
      await expect(celebration.getByTestId("merged-picture").getByRole("img")).toHaveCount(2);
      await expect(celebration.getByLabel(names)).toBeVisible();
    }
    await zuri.getByRole("dialog", { name: "New match" }).getByRole("button", { name: "Keep exploring" }).click();
    await kofi.getByRole("dialog", { name: "New match" }).getByRole("link", { name: "Send a message" }).click();
    await kofi.waitForURL(/\/app\/messages\//);
  });

  test("anyone can be found with search, even after liking them", async () => {
    await zuri.goto("/app/discover");
    await zuri.getByRole("button", { name: "Search", exact: true }).click();
    const results = zuri.getByRole("region", { name: "All members" });
    await expect(results.getByRole("link", { name: /Kofi/ })).toBeVisible();
    await zuri.getByLabel("Search by name").fill("nobody-by-this-name");
    await expect(results.getByText("Nobody matches that search")).toBeVisible();
    await zuri.getByLabel("Search by name").fill("kof");
    await results.getByRole("link", { name: /Kofi/ }).click();
    await zuri.waitForURL(/\/app\/profile\/[0-9a-f-]{36}$/);
    await expectLoadedImage(zuri, "Photo of Kofi");
    // Already friends: the profile says so, offers to end it, and asks for nothing else.
    const body = zuri.getByRole("main");
    await expect(body.getByText("Friends", { exact: true }).and(body.locator("span")).filter({ visible: true }).first()).toBeVisible();
    await expect(body.getByRole("button", { name: /^(Be friends|Accept friend|Interested|Like back)$/ })).toHaveCount(0);
    await body.getByRole("button", { name: "Unfriend" }).click();
    await expect(zuri.getByRole("dialog", { name: "Unfriend Kofi?" })).toBeVisible();
    await zuri.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    // Like the profile; the owner sees the total.
    await zuri.getByRole("button", { name: "Like profile" }).click();
    await expect(zuri.getByRole("button", { name: "Profile liked" })).toBeVisible();
    await expect(zuri.getByTestId("like-count")).toContainText("1");
    await kofi.context().pages()[0]!.waitForTimeout(200);
    await zuri.goto("/app/matches");
    await expectReadable(zuri.getByText(/^Stage \d/).first());
    await zuri.goto("/app/activities");
    await expect(zuri.getByText("Never send money")).toHaveCount(0);
    await kofi.reload();
    await expect(kofi.getByText("Never share financial details")).toHaveCount(0);
  });

  test("they chat and send an emoji gift", async () => {
    await kofi.getByLabel("Message", { exact: true }).fill("Hi! Which brunch spot should we try?");
    await kofi.getByRole("button", { name: "Send", exact: true }).click();
    await expect(kofi.getByText("Which brunch spot should we try?")).toBeVisible();

    await kofi.goto("/app/gifts");
    await kofi.getByRole("button", { name: /Claim this week/ }).click();
    await expect(kofi.getByText(/Claimed! Next refresh/)).toBeVisible();
    await expect(kofi.getByRole("main")).toContainText("🤗");
    await kofi.getByLabel("Recipient").selectOption({ label: "Zuri (friends)" });
    await kofi.getByRole("main").getByRole("button", { name: "Send gift" }).click();
    const dialog = kofi.getByRole("dialog");
    // Romantic gifts are tagged and greyed out for friends; friendship gifts are tagged and available.
    await expect(dialog.getByRole("radio", { name: /Rose/ })).toBeDisabled();
    await expect(dialog.getByRole("radio", { name: /Rose/ })).toContainText("Dating only");
    await expect(dialog.getByRole("radio", { name: /Bestie badge/ })).toBeEnabled();
    await expect(dialog.getByRole("radio", { name: /Bestie badge/ })).toContainText("Friends");
    await expect(dialog.getByRole("radio", { name: /Virtual hug/ })).toContainText("5 left");
    await dialog.getByRole("radio", { name: /Virtual hug/ }).click();
    await dialog.getByRole("button", { name: "Send gift" }).click();
    await expect(dialog.getByText("Virtual hug sent!")).toBeVisible();

    await expect(kofi.getByRole("main").getByRole("listitem").filter({ hasText: "Virtual hug" }).first()).toContainText("4 left");

    // It pops up for two and a half seconds when the chat is opened.
    await zuri.goto("/app/messages");
    await zuri.getByRole("link", { name: "Open chat: Kofi" }).click();
    const burst = zuri.getByTestId("gift-burst");
    await expect(burst).toContainText("Kofi sent you Virtual hug");
    await zuri.waitForTimeout(1500); // still showing after a second and a half
    await expect(burst).toBeVisible();
    await expect(burst).toHaveCount(0, { timeout: 3000 }); // and gone by three seconds
    await expect(zuri.getByRole("main")).toContainText("🤗");
    await zuri.goto("/app/gifts");
    await expect(zuri.getByRole("region", { name: "Gifts you've received" })).toContainText("Virtual hug (1)");
    await zuri.screenshot({ path: "test-results/gifts-desktop.png", fullPage: true });
  });

  test("the match page shows both pictures, and a challenge opens from the chat", async () => {
    await kofi.goto("/app/matches");
    await kofi.getByRole("link", { name: /Zuri/ }).first().click();
    await expect(kofi.getByTestId("couple").getByRole("img")).toHaveCount(2);
    await kofi.getByRole("button", { name: /Would You Rather/ }).click();
    await zuri.goto("/app/messages");
    await zuri.getByRole("link", { name: "Open chat: Kofi" }).click();
    // The chat list also mentions it, so pick the card inside the chat.
    await zuri.getByRole("link", { name: /Open the challenge/ }).click();
    await zuri.waitForURL(/\/app\/matches\/[0-9a-f-]{36}#challenges$/);
    await expect(zuri.locator("#challenges")).toBeInViewport();
  });

  test("typing starts with a capital, and unfinished profile steps are links", async () => {
    await zuri.goto("/app/profile");
    const steps = zuri.getByRole("list", { name: "Next steps" });
    await steps.getByRole("link", { name: "Share how you like to communicate" }).click();
    await expect(zuri.locator("#preferences")).toBeInViewport();
    await zuri.getByRole("tab", { name: "Basics" }).click();
    await expect(zuri.locator("#about")).toBeVisible();
    await zuri.getByLabel("Work", { exact: true }).fill("");
    await zuri.getByLabel("Work", { exact: true }).pressSequentially("designer");
    await expect(zuri.getByLabel("Work", { exact: true })).toHaveValue("Designer");
    await zuri.getByLabel("Bio", { exact: true }).fill("");
    await zuri.getByLabel("Bio", { exact: true }).pressSequentially("hello from me, nice to meet you all.");
    await expect(zuri.getByLabel("Bio", { exact: true })).toHaveValue("Hello from me, nice to meet you all.");
    const about = zuri.locator("#about");
    await expect(about.getByRole("status")).toHaveText("You haven't saved these changes.");
    await about.getByRole("button", { name: "Save changes" }).click();
    await expect(about.getByRole("button", { name: "Saved", exact: true })).toBeDisabled();
    await expect(about.getByRole("status")).toHaveCount(0);
    await zuri.goto("/app");
    await zuri.getByRole("link", { name: "Love DNA" }).filter({ visible: true }).first().click();
    await zuri.waitForURL(/\/app\/love-dna$/);
  });

  test("each profile section says whether it is saved, and details carry icons", async () => {
    await zuri.goto("/app/profile");
    await zuri.getByRole("button", { name: "Edit profile" }).click();
    await zuri.getByRole("tab", { name: "Prompts" }).click();
    const prompts = zuri.locator("#prompts");
    await expect(prompts.getByRole("button", { name: "Saved", exact: true })).toBeDisabled();
    const first = prompts.getByRole("textbox").first();
    const before = await first.inputValue();
    await first.fill("Something new to say.");
    await expect(prompts.getByRole("button", { name: "Save prompts" })).toBeEnabled();
    await first.fill(before); // putting it back is not a change
    await expect(prompts.getByRole("button", { name: "Saved", exact: true })).toBeDisabled();
    await zuri.getByRole("main").getByRole("link", { name: "Preview" }).click();
    await zuri.waitForURL(/\/app\/profile\/[0-9a-f-]{36}$/);
    await expect(zuri.getByRole("region", { name: "What I'm looking for" })).toContainText("Slow dating");
    for (const detail of ["Lagos", "Female", "Designer"]) {
      await expect(zuri.getByRole("main").locator("span:visible", { hasText: new RegExp(`^\\s*${detail}$`) }).first().locator("svg")).toBeVisible();
    }
  });

  test("several photos can be chosen at once, up to six", async () => {
    await zuri.goto("/app/profile");
    await zuri.getByRole("main").getByRole("link", { name: "Add photos" }).click();
    const photos = zuri.locator("#photos");
    const remove = photos.getByRole("button", { name: "Remove photo" });
    await expect(remove).toHaveCount(1);
    const file = "tests/e2e/fixtures/couple.jpg";
    await photos.getByLabel("Choose photos").setInputFiles([file, file]);
    await expect(remove).toHaveCount(3, { timeout: 15000 });
    await photos.getByLabel("Choose photos").setInputFiles([file, file, file, file, file]);
    await expect(zuri.getByText("only the first 3 will be added")).toBeVisible();
    await expect(remove).toHaveCount(6, { timeout: 20000 });
    await expect(photos.getByRole("button", { name: "Change profile picture" })).toBeDisabled();
    await expect(photos.getByRole("button", { name: "Add photos" })).toHaveCount(0);
  });

  test("the profile looks right on a computer and a phone, in view, preview and edit", async ({ browser }) => {
    await zuri.goto("/app/profile");
    await expect(zuri.getByRole("heading", { name: "Zuri" })).toBeVisible();
    await expectLoadedImage(zuri, "Photo of Zuri");
    // A cover picture can be added like a profile picture, and every tag says what it means.
    await zuri.getByLabel("Choose a cover picture").setInputFiles("tests/e2e/fixtures/couple.jpg");
    // It can be moved and zoomed before saving, so nothing important is cut off.
    const crop = zuri.getByRole("dialog", { name: "Position your cover picture" });
    await expect(crop).toBeVisible();
    await crop.getByRole("button", { name: "Zoom in" }).click();
    const frame = crop.getByRole("img", { name: "Cover picture preview" });
    const box = (await frame.boundingBox())!;
    await zuri.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await zuri.mouse.down();
    await zuri.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2 + 10, { steps: 4 });
    await zuri.mouse.up();
    await crop.getByRole("button", { name: "Save cover" }).click();
    await expect(crop).toHaveCount(0);
    await expectLoadedImage(zuri, "Zuri's cover picture");
    await expect(zuri.getByRole("button", { name: "Change cover" })).toBeVisible();
    await expect(zuri.getByRole("main")).toContainText("Intention: Slow dating");
    await expect(zuri.getByRole("main")).toContainText("Open to dating");
    await zuri.screenshot({ path: "test-results/profile-desktop.png", fullPage: true });
    await zuri.getByRole("main").getByRole("link", { name: "Preview" }).click();
    await zuri.waitForURL(/\/app\/profile\/[0-9a-f-]{36}$/);
    await expectLoadedImage(zuri, "Photo of Zuri");
    await expectLoadedImage(zuri, "Zuri's cover picture");
    await expect(zuri.getByRole("button", { name: "Change cover" })).toHaveCount(0);
    await zuri.screenshot({ path: "test-results/profile-preview-desktop.png", fullPage: true });
    await kofi.goto(zuri.url());
    await expect(kofi.getByRole("heading", { name: "Zuri" })).toBeVisible();
    await kofi.screenshot({ path: "test-results/profile-other-desktop.png", fullPage: true });
    await zuri.getByRole("button", { name: "Go back" }).click();
    await zuri.waitForURL(/\/app\/profile$/);

    const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await logIn(phone, "zuri.e2e@example.com");
    await phone.goto("/app/profile");
    await expectLoadedImage(phone, "Photo of Zuri");
    await expectNoSidewaysScroll(phone);
    await phone.screenshot({ path: "test-results/profile-phone.png", fullPage: true });
    // Tapping a section's title opens it.
    await phone.getByRole("button", { name: "About me" }).click();
    await expect(phone.getByRole("region", { name: "About me" })).toContainText("Hello from me");
    await phone.getByRole("button", { name: "Edit profile" }).click();
    await expect(phone.getByLabel("Display name")).toBeVisible();
    await expectNoSidewaysScroll(phone);
    await phone.screenshot({ path: "test-results/profile-edit-phone.png", fullPage: true });
    await phone.context().close();
  });

  test("a Vibe Check answer shows as chosen, with how many agree, and can be switched", async () => {
    await zuri.goto("/app/vibe-check");
    const main = zuri.getByRole("main");
    const options = main.locator("button[aria-pressed]");
    await expect(options).toHaveCount(6);
    await options.first().click();
    await expect(options.first()).toHaveAttribute("aria-pressed", "true");
    await expect(options.first()).toContainText("%");
    // Both answers stay on screen, so changing your mind is one tap.
    await options.nth(1).click();
    await expect(options.nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(options.first()).toHaveAttribute("aria-pressed", "false");
    await expect(main.getByRole("heading", { name: "Your streaks" })).toBeVisible();
    await zuri.screenshot({ path: "test-results/vibe-check-desktop.png", fullPage: true });
  });

  test("a gift sent from the chat pops up for both people at once", async () => {
    await kofi.goto("/app/messages");
    await kofi.getByRole("link", { name: "Open chat: Zuri" }).click();
    // Opening the chat shows the earlier gift once; let it finish.
    await expect(kofi.getByTestId("gift-burst")).toContainText("You sent Virtual hug");
    await expect(kofi.getByTestId("gift-burst")).toHaveCount(0, { timeout: 9000 });
    // Zuri is in the same chat while Kofi sends.
    await zuri.goto("/app/messages");
    await zuri.getByRole("link", { name: "Open chat: Kofi" }).click();
    await expect(zuri.getByLabel("Message", { exact: true })).toBeVisible();
    await zuri.waitForTimeout(1500);
    await kofi.getByRole("button", { name: "Send a gift" }).click();
    const dialog = kofi.getByRole("dialog");
    await dialog.getByRole("radio", { name: /Coffee/ }).first().click();
    await dialog.getByRole("button", { name: "Send gift" }).click();
    await expect(zuri.getByTestId("gift-burst")).toContainText("Kofi sent you");
    await expect(kofi.getByTestId("gift-burst")).toContainText("You sent");
    await expect(zuri.getByTestId("gift-burst")).toHaveCount(0, { timeout: 9000 });
  });

  test("a used-up gift stays visible but can't be chosen", async () => {
    const hugs = async () => {
      await kofi.getByRole("button", { name: "Send a gift" }).click();
      return kofi.getByRole("dialog").getByRole("radio", { name: /Virtual hug/ });
    };
    for (let left = 4; left > 0; left--) {
      const hug = await hugs();
      await expect(hug).toContainText(`${left} left`);
      await hug.click();
      await kofi.getByRole("dialog").getByRole("button", { name: "Send gift" }).click();
      await expect(kofi.getByRole("dialog")).toHaveCount(0);
    }
    const hug = await hugs();
    await expect(hug).toBeDisabled();
    await expect(hug).toContainText("None left");
    await kofi.keyboard.press("Escape");
    await kofi.goto("/app/profile");
    await expect(kofi.getByTestId("like-count")).toContainText("1");
    await zuri.goto("/app/profile");
    await expect(zuri.getByTestId("gift-count")).toContainText("6");
  });

  test("a message can be edited, and both see that it was", async () => {
    await kofi.goto("/app/messages");
    await kofi.getByRole("link", { name: "Open chat: Zuri" }).click();
    await zuri.goto("/app/messages");
    await zuri.getByRole("link", { name: "Open chat: Kofi" }).click();
    const original = "Hi! Which brunch spot should we try?";
    await expect(zuri.getByText(original)).toBeVisible();
    await kofi.getByText(original).hover();
    await kofi.getByRole("button", { name: "Edit message" }).first().click();
    await kofi.getByLabel("Message", { exact: true }).fill("Hi! Which brunch spot on Saturday?");
    await kofi.getByRole("button", { name: "Save changes" }).click();
    for (const page of [kofi, zuri]) {
      await expect(page.getByText("Which brunch spot on Saturday?")).toBeVisible();
      await expect(page.getByText("edited", { exact: true })).toBeVisible();
      await expect(page.getByText(original)).toHaveCount(0);
    }
  });

  test("conversations can be searched and filtered", async () => {
    await kofi.goto("/app/messages");
    await expect(kofi.getByRole("link", { name: "Open chat: Zuri" })).toBeVisible();
    await kofi.getByLabel("Search conversations").fill("nobody-here");
    await expect(kofi.getByText("No conversations match")).toBeVisible();
    await kofi.getByLabel("Search conversations").fill("zur");
    await expect(kofi.getByRole("link", { name: "Open chat: Zuri" })).toBeVisible();
    await kofi.getByLabel("Search conversations").fill("");
    await kofi.getByRole("button", { name: /Activity groups/ }).click();
    await expect(kofi.getByRole("link", { name: "Open chat: Zuri" })).toHaveCount(0);
    await kofi.getByRole("button", { name: "All", exact: true }).click();
    await expect(kofi.getByRole("link", { name: "Open chat: Zuri" })).toBeVisible();
  });

  test("notifications are grouped, filtered and can all be marked read", async () => {
    await zuri.goto("/app/notifications");
    await expect(zuri.getByRole("heading", { name: "What's new" })).toBeVisible();
    const filters = zuri.getByRole("group", { name: "Filter notifications" });
    await filters.getByRole("button", { name: /^Matches/ }).click();
    await expect(filters.getByRole("button", { name: /^Matches/ })).toHaveAttribute("aria-pressed", "true");
    await filters.getByRole("button", { name: /^All/ }).click();
    await expect(zuri.getByRole("region", { name: "Today" })).toBeVisible();
    await zuri.screenshot({ path: "test-results/notifications-desktop.png" });
    await kofi.goto("/app/messages");
    await expect(kofi.getByRole("link", { name: "Open chat: Zuri" })).toBeVisible();
    await kofi.screenshot({ path: "test-results/messages-desktop.png" });
    await zuri.getByRole("button", { name: "Mark all as read" }).click();
    await expect(zuri.getByRole("button", { name: "Mark all as read" })).toBeDisabled();
  });

  test("on a phone the bottom bar is short and the message box sits just above it", async () => {
    await zuri.setViewportSize({ width: 390, height: 740 });
    await zuri.goto("/app/messages");
    await zuri.getByRole("link", { name: "Open chat: Kofi" }).click();
    const box = zuri.getByLabel("Message", { exact: true });
    await expect(box).toBeInViewport({ ratio: 1 });
    const nav = (await zuri.getByRole("navigation", { name: "Main" }).filter({ visible: true }).boundingBox())!;
    expect(nav.height).toBeLessThanOrEqual(54);
    await expect.poll(async () => nav.y - ((await box.boundingBox())!.y + (await box.boundingBox())!.height)).toBeLessThanOrEqual(20);
    expect((await box.boundingBox())!.y + (await box.boundingBox())!.height).toBeLessThanOrEqual(nav.y);
    expect(await zuri.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(2);
    await zuri.setViewportSize({ width: 1280, height: 720 });
  });

  test("very long messages never stretch a phone screen, and notifications are in both menus", async () => {
    await kofi.goto("/app/messages");
    await kofi.getByRole("main").getByRole("link", { name: "Open chat: Zuri" }).click();
    for (const text of ["Averylongmessagewithoutasinglespace".repeat(12), "A long message with ordinary words in it. ".repeat(12)]) {
      await kofi.getByLabel("Message", { exact: true }).fill(text);
      await kofi.getByRole("button", { name: "Send", exact: true }).click();
      await expect(kofi.getByLabel("Message", { exact: true })).toHaveValue("");
      await zuri.setViewportSize({ width: 360, height: 740 });
      const chat = kofi.url().split("/").pop()!;
      for (const path of ["/app/matches", "/app/messages", `/app/messages/${chat}`, "/app/notifications", "/app"]) {
        await zuri.goto(path);
        await expect(zuri.getByRole("main").getByText(/long ?message/i).or(zuri.getByRole("main").getByRole("heading")).filter({ visible: true }).first()).toBeVisible();
        await zuri.waitForTimeout(700);
        await expectNoSidewaysScroll(zuri);
      }
    }
    // On a phone the bell in the top bar opens the alerts (the bottom bar now carries Profile).
    await zuri.getByRole("link", { name: /^Notifications/ }).filter({ visible: true }).first().click();
    await zuri.waitForURL(/\/app\/notifications$/);
    await expect(zuri.getByRole("heading", { name: "Today" })).toBeVisible();
    await zuri.screenshot({ path: "test-results/phone-alerts.png" });
    await zuri.goto("/app/messages");
    await expect(zuri.getByRole("link", { name: "Open chat: Kofi" })).toBeVisible();
    await zuri.screenshot({ path: "test-results/phone-messages.png" });
    await zuri.goto("/app/gifts");
    await expect(zuri.getByRole("heading", { name: "Gift catalogue" })).toBeVisible();
    await expectNoSidewaysScroll(zuri);
    await zuri.screenshot({ path: "test-results/phone-gifts.png", fullPage: true });
    await zuri.setViewportSize({ width: 1280, height: 720 });
    await expect(zuri.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name: /^Notifications/ })).toBeVisible();
  });

  test("an activity one posts is seen by the other", async () => {
    await zuri.goto("/app/activities");
    await expect(zuri.getByText("Nothing posted yet")).toBeVisible();
    await zuri.getByRole("link", { name: "Post an activity" }).first().click();
    await zuri.getByRole("radio", { name: "Food adventures" }).click();
    await zuri.getByLabel("Title").fill("Sunday small chops tasting");
    await zuri.getByLabel("What's the plan?").fill("We try three spots and rate every puff-puff.");
    await zuri.getByLabel("Date").fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
    await zuri.getByLabel("Area or neighbourhood").fill("Yaba");
    await zuri.getByRole("button", { name: "Publish activity" }).click();
    await zuri.waitForURL(/\/app\/activities\/[0-9a-f-]{36}$/);
    await zuri.getByRole("link", { name: "Edit details" }).click();
    const title = zuri.getByRole("textbox", { name: "Title" }); // role queries skip pages kept hidden
    await expect(title).toHaveValue("Sunday small chops tasting");
    await title.fill("Sunday small chops crawl");
    await zuri.getByRole("button", { name: "Save changes" }).click();
    await expect(zuri.getByRole("heading", { level: 1 })).toHaveText("Sunday small chops crawl");

    await kofi.goto("/app/activities");
    await expect(kofi.getByRole("heading", { name: "In Lagos" })).toBeVisible();
    await expect(kofi.getByRole("heading", { name: "Sunday small chops crawl" }).first()).toBeVisible();

    // A request to join puts a red indicator on the host's Activities until it is answered.
    await kofi.getByRole("heading", { name: "Sunday small chops crawl" }).first().click();
    await kofi.getByRole("button", { name: /join/i }).first().click();
    await kofi.getByRole("dialog").getByRole("button", { name: /send|request/i }).click();
    await zuri.goto("/app/activities");
    const nav = zuri.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /^Activities/ }).filter({ visible: true });
    await expect(nav).toContainText("1");
    await expect(zuri.getByText("1 wants to join").first()).toBeVisible();
    await zuri.getByText("1 wants to join").first().click();
    await zuri.getByRole("button", { name: "Approve Kofi" }).click();
    await expect(nav).toHaveText("Activities");
  });

  test("a community one starts can be joined and chatted in", async () => {
    await zuri.goto("/app/activities");
    await zuri.getByRole("button", { name: "Start a community" }).first().click();
    const dialog = zuri.getByRole("dialog");
    await dialog.getByLabel("Name").fill("Lagos Brunch Friends");
    await dialog.getByLabel("What is it about?").fill("Finding the best brunch tables together.");
    await dialog.getByRole("button", { name: "Create community" }).click();
    await expect(zuri.getByText("Lagos Brunch Friends")).toBeVisible();

    await kofi.goto("/app/activities");
    await kofi.getByRole("button", { name: "Join" }).click();
    await kofi.getByRole("link", { name: "Chat" }).click();
    await kofi.waitForURL(/\/app\/messages\//);
    await kofi.getByLabel("Message", { exact: true }).fill("Count me in for Saturday");
    await kofi.getByRole("button", { name: "Send", exact: true }).click();
    await zuri.getByRole("link", { name: "Chat" }).click();
    await expect(zuri.getByText("Count me in for Saturday")).toBeVisible();
  });

  test("Love DNA has six questions and all must be answered", async () => {
    await zuri.goto("/app/love-dna");
    await expect(zuri.getByText("Question 1 of 6")).toBeVisible();
    await expect(zuri.getByRole("button", { name: "Next" })).toBeDisabled();
    // Answer every question with its first option, then see the result card.
    for (let i = 1; i <= 6; i++) {
      await expect(zuri.getByText(`Question ${i} of 6`)).toBeVisible();
      const radio = zuri.getByRole("main").getByRole("radio").first();
      if (await radio.count()) await radio.click();
      else await zuri.getByRole("main").locator("button[aria-pressed]").first().click();
      if (i < 6) await zuri.getByRole("button", { name: "Next" }).click();
    }
    await zuri.getByRole("button", { name: "See my Love DNA" }).click();
    await expect(zuri.getByRole("heading", { name: /Your Love DNA/ })).toBeVisible();
    await expect(zuri.getByRole("list", { name: "Your Love DNA themes" }).getByRole("progressbar")).toHaveCount(7);
    await expect(zuri.getByRole("heading", { name: "Your connection style" })).toBeVisible();
    await expect(zuri.getByRole("heading", { name: "What makes you feel connected?" })).toBeVisible();
    await expect(zuri.getByRole("heading", { name: "Compare Love DNA" })).toBeVisible();
    await zuri.getByRole("switch", { name: "Shareable link" }).click();
    await expect(zuri.getByRole("switch", { name: "Shareable link" })).toHaveAttribute("aria-checked", "true");
    await zuri.screenshot({ path: "test-results/love-dna-desktop.png", fullPage: true });
  });

  test("Double Dates: the getting-started card, pairs to discover and creating a pair", async () => {
    await zuri.goto("/app/double-dates");
    await expect(zuri.getByRole("heading", { name: "Bring a friend, meet another pair" })).toBeVisible();
    await expectLoadedImage(zuri, "Two friends smiling and taking a selfie");
    await expect(zuri.getByRole("heading", { name: "Discover pairs" })).toBeVisible();
    await expect(zuri.getByRole("region", { name: "How Double Dates work" })).toBeVisible();
    await zuri.screenshot({ path: "test-results/double-dates-desktop.png", fullPage: true });
    await zuri.getByRole("button", { name: "Create your pair" }).click();
    const dialog = zuri.getByRole("dialog", { name: "Create your pair" });
    await dialog.getByLabel("Pair name").fill("The Brunch Duo");
    await dialog.getByLabel("Friend").selectOption({ label: "Kofi" });
    await dialog.getByRole("button", { name: "Create pair" }).click();
    await expect(zuri.getByText("Waiting for your friend")).toBeVisible();
    await kofi.goto("/app/double-dates");
    await kofi.getByRole("button", { name: "Accept invite" }).click();
    await expect(kofi.getByText("Active", { exact: true })).toBeVisible();
  });

  test("Cupid AI: bio options to choose and edit, toned openers, real date spots and a profile boost", async () => {
    await zuri.goto("/app/cupid");
    await expect(zuri.getByRole("heading", { name: /A little help, never a ghostwriter/ })).toBeVisible();
    await expect(zuri.getByText("isn't switched on")).toHaveCount(0);
    await zuri.getByRole("button", { name: "Generate bio ideas" }).click();
    const bios = zuri.getByRole("radiogroup", { name: "Bio options" });
    await expect(bios.getByRole("radio")).toHaveCount(3);
    await bios.getByRole("radio").nth(1).click();
    await expect(bios.getByRole("radio").nth(1)).toHaveAttribute("aria-checked", "true");
    await bios.getByRole("button", { name: "Edit" }).first().click();
    await zuri.getByLabel("Edit suggestion").fill("My own edited bio.");
    await zuri.getByRole("button", { name: "Done" }).click();
    await expect(bios).toContainText("My own edited bio.");
    const starters = zuri.getByRole("region", { name: "Conversation starters" });
    await starters.getByLabel("Vibe").selectOption("deep");
    await starters.getByRole("button", { name: "Get starters" }).click();
    await expect(starters.getByRole("list", { name: "Suggested openers" }).getByRole("listitem")).toHaveCount(3);
    await zuri.getByRole("tab", { name: /Date & hangout ideas/ }).click();
    const dates = zuri.getByRole("region", { name: "Date & hangout ideas" });
    await dates.getByLabel("Location").selectOption("Lagos");
    await dates.getByRole("button", { name: "Suggest ideas" }).click();
    await expect(dates.getByText("Real, public place").first()).toBeVisible();
    await zuri.getByRole("tab", { name: /Profile boost/ }).click();
    await expect(zuri.getByRole("region", { name: "Profile boost" })).toContainText("Voice");
    await zuri.getByRole("tab", { name: /Write for me/ }).click();
    await zuri.screenshot({ path: "test-results/cupid-desktop.png", fullPage: true });
    await zuri.goto("/app/wrapped");
    await expect(zuri.getByRole("heading", { name: /Your week on SoftLifeMatch/ })).toBeVisible();
    await expect(zuri.getByRole("heading", { name: "Your week at a glance" })).toBeVisible();
    await expect(zuri.getByRole("button", { name: "Share my week" })).toBeVisible();
    await expectLoadedImage(zuri, "Photo of Zuri");
    await zuri.screenshot({ path: "test-results/wrapped-desktop.png", fullPage: true });
  });


  test("every screen opens without errors", async () => {
    const screens = ["", "discover", "activities", "activities/new", "chemistry", "matches", "messages", "gifts", "profile", "love-dna", "vibe-check", "cupid", "double-dates", "premium", "settings", "notifications"];
    for (const size of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
      await zuri.setViewportSize(size);
      for (const s of screens) {
        await zuri.goto(`/app/${s}`);
        await expect(zuri.locator("main h1").first(), `/app/${s}`).toBeVisible();
        await expectNoSidewaysScroll(zuri);
      }
    }
    await zuri.setViewportSize({ width: 1280, height: 720 });
    await expect(zuri.getByRole("link", { name: "Moments" })).toHaveCount(0);
    expect(zuriErrors).toEqual([]);
  });

  test("reports and blocks an account", async () => {
    await zuri.goto("/app/matches");
    await zuri.getByRole("link", { name: /Kofi/ }).first().click();
    // Scoped to the page body: the sidebar also has a "Profile" link (your own).
    await zuri.getByRole("main").getByRole("link", { name: "Profile", exact: true }).click();
    await zuri.waitForURL(/\/app\/profile\/[0-9a-f-]{36}$/);
    await zuri.getByRole("button", { name: "More options" }).click();
    await zuri.getByRole("menuitem", { name: "Report" }).click();
    await zuri.getByRole("button", { name: "Send report" }).click();
    await expect(zuri.getByText("Our trust & safety team will review this.")).toBeVisible();
    await zuri.getByRole("button", { name: "More options" }).click();
    await zuri.getByRole("menuitem", { name: "Block" }).click();
    await zuri.getByRole("dialog").getByRole("button", { name: "Block", exact: true }).click();
    await zuri.waitForURL(/\/app\/discover$/);
    await zuri.goto("/app/settings");
    await expect(zuri.getByText("1 blocked")).toBeVisible();
    await zuri.getByRole("button", { name: "Manage blocked list" }).click();
    await expect(zuri.getByRole("button", { name: "Unblock" })).toBeVisible();
    expect(zuriErrors).toEqual([]);
  });

  test("settings: notifications, sections, discovery preferences and a copy of your data", async () => {
    // Opened directly, Back goes to the page's section; after browsing around, it goes to the page you came from.
    await zuri.goto("/app/settings");
    await zuri.getByRole("button", { name: "Go back" }).click();
    await zuri.waitForURL(/\/app$/);
    await zuri.getByRole("link", { name: "Gifts" }).filter({ visible: true }).first().click();
    await zuri.waitForURL(/\/app\/gifts$/);
    await zuri.getByRole("button", { name: "Go back" }).click();
    await zuri.waitForURL(/\/app$/);
    await expect(zuri.getByRole("button", { name: "Go back" })).toHaveCount(0); // Home has nothing to go back to
    await zuri.goto("/app/settings");
    await expect(zuri.getByRole("switch", { name: "Push notifications on this device" })).toBeVisible();
    await expect(zuri.getByRole("switch", { name: "Email notifications" })).toBeVisible();
    const nav = zuri.getByRole("navigation", { name: "Settings sections" });
    for (const s of ["Notifications", "Two-factor sign-in", "Verification", "Privacy", "Discovery preferences", "Safety check-ins", "Blocked people", "Account"]) await expect(nav.getByRole("button", { name: s })).toBeVisible();
    await nav.getByRole("button", { name: "Discovery preferences" }).click();
    const dating = zuri.locator("#preferences [data-mode=DATING]");
    await expect(dating.getByRole("button", { name: "Saved" })).toBeDisabled();
    // The saved age range shows as it is, all the way up to 100.
    await expect(dating.getByLabel("Maximum age")).toHaveValue("100");
    await dating.getByRole("button", { name: "Male", exact: true }).click();
    await dating.getByRole("button", { name: "Save" }).click();
    await expect(dating.getByRole("button", { name: "Saved" })).toBeDisabled();
    // A birthday can be shown as day and month (never the year); it is private until turned on.
    await expect(zuri.getByRole("switch", { name: "Show my birthday" })).toHaveAttribute("aria-checked", "false");
    await zuri.getByRole("switch", { name: "Show my birthday" }).click();
    await expect(zuri.getByRole("switch", { name: "Show my birthday" })).toHaveAttribute("aria-checked", "true");
    await zuri.goto("/app/profile");
    await expect(zuri.getByRole("main").getByTitle("Birthday")).toContainText(/\d{1,2} [A-Z][a-z]+/);
    await expect(zuri.getByRole("main").getByTitle("Birthday")).not.toContainText(/\d{4}/);
    await zuri.goto("/app/settings");
    await zuri.getByRole("button", { name: "Manage verification" }).click();
    await expect(zuri.getByText("Photo verification", { exact: true })).toBeVisible();
    const download = zuri.waitForEvent("download");
    await zuri.getByRole("button", { name: "Download my data" }).click();
    expect((await download).suggestedFilename()).toMatch(/^softlifematch-my-data-\d{4}-\d{2}-\d{2}\.json$/);
    await zuri.getByRole("button", { name: "Safety tips" }).click();
    await expect(zuri.getByRole("dialog", { name: "Safety tips" })).toBeVisible();
    await zuri.keyboard.press("Escape");
    await zuri.screenshot({ path: "test-results/settings-desktop.png", fullPage: true });
    await zuri.goto("/app/premium");
    await expect(zuri.getByRole("heading", { name: "Free where it matters" })).toBeVisible();
    await expect(zuri.getByRole("region", { name: "Free" })).toContainText("Current plan");
    await expect(zuri.getByRole("heading", { name: "Payment history" })).toBeVisible();
    await zuri.screenshot({ path: "test-results/plans-desktop.png", fullPage: true });
  });

  test("the staff page refuses a member and says why", async () => {
    await zuri.goto("/admin");
    await zuri.waitForURL(/\/admin\/login$/);
    await expect(zuri.getByRole("heading", { name: "No admin access" })).toBeVisible();
    await expect(zuri.getByRole("main")).toContainText("zuri.e2e@example.com");
    await expect(zuri.getByRole("main")).toContainText("isn't confirmed");
    await expect(zuri.getByRole("button", { name: "Log out" })).toBeVisible();
  });

  test("the admin reviews reports, manages content and sends an announcement", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(ADMIN.email);
    await page.getByLabel("Password", { exact: true }).fill(ADMIN.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    // The queue shows what's waiting (an open report was filed earlier in this journey).
    await expect(page.getByRole("heading", { name: /Moderation queue \([1-9]/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Recent audit activity" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Review reports" })).toBeVisible();
    await page.screenshot({ path: "test-results/admin-desktop.png", fullPage: true });
    await page.getByLabel("Title").fill("Welcome");
    await page.getByLabel("Message").fill("Thanks for joining SoftLifeMatch.");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.getByText(/Sent to 3 members/)).toBeVisible();
    await page.goto("/admin/reports");
    await page.getByRole("button", { name: "Review" }).first().click();
    await page.getByLabel("Note (required)").fill("Checked during end-to-end test.");
    await page.getByRole("button", { name: "Confirm decision" }).click();
    await expect(page.getByText("Report resolved")).toBeVisible();

    // Public events opens (it once crashed) and lists the event sources and every state's cities.
    await page.goto("/admin/events");
    await expect(page.getByRole("heading", { name: "Public events" })).toBeVisible();
    await expect(page.getByText("Listed on Google Events")).toBeVisible();
    await expect(page.getByRole("button", { name: "Maiduguri, Borno" })).toBeVisible();

    await page.goto("/admin/content");
    await expect(page.getByText("Sunday small chops crawl")).toBeVisible();
    await page.getByRole("tab", { name: /Communities/ }).click();
    await expect(page.getByText("Lagos Brunch Friends")).toBeVisible();
    await page.getByRole("tab", { name: /Photos/ }).click();
    // One card per member; opening it shows that member's own photos.
    await expectLoadedImage(page, "Album cover for Zuri");
    await page.getByRole("img", { name: "Album cover for Zuri" }).click();
    await expectLoadedImage(page, "Photo uploaded by Zuri");
    await page.getByRole("button", { name: "Remove" }).first().click();
    const why = page.getByRole("dialog");
    await expect(why.getByLabel("Why is this photo being removed?")).toHaveValue("SENSITIVE");
    await expect(why.getByRole("checkbox", { name: /Count this as a strike/ })).toBeChecked();
    await why.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("tab", { name: /Activities/ }).click();
    await page.getByRole("button", { name: "Remove" }).first().click();
    await page.getByLabel("Reason").fill("End-to-end check");
    await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("removed", { exact: true })).toBeVisible();
    for (const s of ["verifications", "users", "audit"]) {
      await page.goto(`/admin/${s}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
    await page.goto("/admin/users");
    await expect(page.getByRole("columnheader", { name: "Last active" })).toBeVisible();
    await expect(page.getByText("Online now").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a member deletes their account for good", async () => {
    await kofi.goto("/app/settings");
    await kofi.getByRole("button", { name: "Delete my account" }).click();
    await kofi.getByLabel("Type DELETE to confirm").fill("DELETE");
    await kofi.getByRole("dialog").getByRole("button", { name: "Delete account" }).click();
    await kofi.waitForURL(/localhost:\d+\/$/);
    await kofi.goto("/login");
    await kofi.getByLabel("Email").fill("kofi.e2e@example.com");
    await kofi.getByLabel("Password", { exact: true }).fill("softlife-pass-123");
    await kofi.getByRole("button", { name: "Log in" }).click();
    await expect(kofi.getByText("That email and password don't match.")).toBeVisible();
    void kofiErrors;
  });
});
