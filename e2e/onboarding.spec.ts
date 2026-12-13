import { expect, test } from "@playwright/test";
import { ACCOUNTS, PASSWORD, signIn } from "./helpers";

/*
 * Uses newbie@rooted.test, the seeded account that has not finished onboarding.
 * Finishing onboarding places them in a group, so re-seed the database
 * (supabase/seed/dev_cleanup.sql, then dev_seed.sql) to run this test again.
 */
test("a new member completes onboarding and is placed in a group", async ({ page }) => {
  test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");
  await signIn(page, ACCOUNTS.newbie);
  await page.goto("/onboarding");
  test.skip(!page.url().includes("/onboarding"), "newbie@rooted.test has already finished onboarding; re-seed to repeat");

  await page.getByRole("button", { name: "Let's begin" }).click();
  await page.getByLabel("Full name").fill("Esther Njeri");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Gospels" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Read the Bible daily" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click(); // daily rhythm
  await page.getByRole("button", { name: "Continue" }).click(); // notifications
  await page.getByRole("button", { name: "Finish" }).click();

  await expect(page.getByRole("heading", { name: /You're all set, Esther/ })).toBeVisible();
  await expect(page.getByText(/You've joined (Cornerstone|Living Water)/)).toBeVisible();
  await page.getByRole("button", { name: "Go to my home" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Esther");
});
