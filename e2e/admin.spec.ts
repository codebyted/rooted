import { expect, test } from "@playwright/test";
import { authFile, PASSWORD } from "./helpers";

test.use({ storageState: authFile("admin") });
test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");

test("the admin overview loads community figures", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await expect(page.getByText("Members").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Group sizes" })).toBeVisible();
});

test("every admin section is reachable from the admin navigation", async ({ page }) => {
  await page.goto("/admin");
  const nav = page.getByRole("navigation", { name: "Administration" }).first();
  for (const [label, heading] of [
    ["Members", "Members"],
    ["Groups", "Groups"],
    ["Leadership", "Leadership rotation"],
    ["Content", "Content"],
    ["Moderation", "Moderation"],
    ["Settings", "Settings"],
    ["Audit log", "Audit log"],
  ]) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  }
});

test("member search and the member page work, without any journal access", async ({ page }) => {
  await page.goto("/admin/users");
  await page.getByPlaceholder("Search name or email").fill("grace");
  await page.getByRole("button", { name: "Filter" }).click();
  await page.getByRole("link", { name: /Grace Wanjiru/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Grace Wanjiru");
  await expect(page.getByText(/not available to administrators/)).toBeVisible();
  await expect(page.getByText(/Integration test entry|journal entry:/i)).toHaveCount(0);
});

test("a setting can be switched off and back on", async ({ page }) => {
  await page.goto("/admin/settings");
  const toggle = page.getByRole("switch", { name: "Encouragement board" });
  const initial = await toggle.getAttribute("aria-checked");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", initial === "true" ? "false" : "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", initial!);
});

test("the passage field checks references while typing", async ({ page }) => {
  await page.goto("/admin/content/studies/new");
  await page.getByLabel("Passage").fill("jn 15:1-11");
  await expect(page.getByText("John 15:1–11")).toBeVisible();
  await page.getByLabel("Passage").fill("not a passage");
  await expect(page.getByText(/couldn't read that reference/)).toBeVisible();
});
