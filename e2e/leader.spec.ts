import { expect, test } from "@playwright/test";
import { authFile, PASSWORD } from "./helpers";

test.use({ storageState: authFile("leader") });
test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");

test("group leaders see leader tools", async ({ page }) => {
  await page.goto("/community");
  const tabs = page.getByRole("navigation", { name: /community/i });
  await expect(tabs.getByRole("link", { name: "Moderation" })).toBeVisible();
  await page.goto("/community/prepare");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Prepare a session");
});
