import { expect, test } from "@playwright/test";
import { authFile, PASSWORD, stamp } from "./helpers";

test.use({ storageState: authFile("admin") });
test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");

/* Creates an empty group named "E2E …" and archives it again. dev_cleanup.sql removes these. */
test("an administrator can create, edit and archive a group", async ({ page }) => {
  const name = `E2E ${stamp()}`;
  await page.goto("/admin/groups");
  await page.getByRole("button", { name: "New group" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Capacity").fill("8");
  await dialog.getByRole("button", { name: "Create group" }).click();

  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("No members yet")).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("dialog").getByLabel("Description").fill("A group created by the end-to-end tests.");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("A group created by the end-to-end tests.")).toBeVisible();

  await page.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archive group" }).click();
  await expect(page).toHaveURL(/\/admin\/groups$/);
  await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);

  await page.goto("/admin/audit?area=group");
  await expect(page.getByText("Archived a group").first()).toBeVisible();
});

test("duplicate active group names are refused", async ({ page }) => {
  await page.goto("/admin/groups");
  await page.getByRole("button", { name: "New group" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Cornerstone");
  await dialog.getByRole("button", { name: "Create group" }).click();
  await expect(dialog.getByText("An active group already has that name.").first()).toBeVisible();
});
