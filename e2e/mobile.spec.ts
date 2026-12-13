import { devices, expect, test } from "@playwright/test";
import { authFile, PASSWORD } from "./helpers";

test.use({ storageState: authFile("member") });
test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");

test("the bottom navigation and More sheet work on phones", async ({ page }) => {
  await page.goto("/home");
  const bottom = page.getByRole("navigation", { name: "Main" }).last();
  await expect(bottom).toBeVisible();
  await bottom.getByRole("link", { name: "Habits" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Habits");

  await bottom.getByRole("button", { name: "More" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("link", { name: "Journal" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Journal");
});

test("pages do not scroll sideways on a phone", async ({ page }) => {
  for (const path of ["/home", "/habits", "/bible", "/community", "/progress", "/prayer", "/profile"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(1);
  }
});

test.describe("on an iPhone", () => {
  test.use({ userAgent: devices["iPhone 14"].userAgent });

  test("the app explains how to add it to the home screen, which push needs", async ({ page }) => {
    // Safari on iPhone offers push only to apps opened from the home screen.
    await page.addInitScript(() => Reflect.deleteProperty(window, "PushManager"));

    await page.goto("/home");
    const card = page.getByRole("region", { name: /on your home screen/ });
    await expect(card).toContainText("Add to Home Screen");
    await card.getByRole("button", { name: "Dismiss" }).click();
    await expect(card).toBeHidden();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("region", { name: /on your home screen/ })).toBeHidden();

    await page.goto("/profile?tab=notifications");
    await expect(page.getByRole("region", { name: "Push notifications on this device" })).toContainText(
      "notifications work once",
    );
  });
});

test.describe("in the Android app", () => {
  // android/ adds this token to its web view's user agent.
  test.use({ userAgent: `${devices["Pixel 7"].userAgent} RootedAndroid/0.1.0` });

  test("the app hides install tips and explains notifications", async ({ page }) => {
    await page.goto("/profile?tab=notifications");
    await expect(page.getByRole("region", { name: "Push notifications on this device" })).toContainText(
      "Android app can't show phone notifications yet",
    );
    await expect(page.getByRole("region", { name: /on your home screen/ })).toHaveCount(0);

    await page.goto("/home");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("region", { name: /on your home screen/ })).toHaveCount(0);
  });
});
