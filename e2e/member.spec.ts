import { expect, test } from "@playwright/test";
import { authFile, PASSWORD, stamp } from "./helpers";

test.use({ storageState: authFile("member") });
test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");

test("the home dashboard shows today's essentials", async ({ page }) => {
  await page.goto("/home");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Grace");
  await expect(page.getByText(/verse of the day/i)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Today's study" })).toBeVisible();
  await expect(page.getByText("Cornerstone").first()).toBeVisible();
});

test("the sidebar reaches every member area", async ({ page }) => {
  await page.goto("/home");
  const nav = page.getByRole("navigation", { name: "Main" }).first();
  for (const [label, heading] of [
    ["Bible", "Bible"],
    ["Habits", "Habits"],
    ["Journal", "Journal"],
    ["Prayer", "Pray without ceasing"],
    ["Community", "Cornerstone"],
    ["Progress", "Progress"],
  ]) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  }
});

test("checking a habit updates progress and can be undone", async ({ page }) => {
  await page.goto("/habits");
  const toggle = page.getByRole("checkbox", { name: "Prayer done today" });
  const before = await toggle.getAttribute("aria-checked");
  const flipped = before === "true" ? "false" : "true";
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", flipped);
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Prayer done today" })).toHaveAttribute("aria-checked", flipped);
  // Put it back the way it was.
  await page.getByRole("checkbox", { name: "Prayer done today" }).click();
  await expect(page.getByRole("checkbox", { name: "Prayer done today" })).toHaveAttribute("aria-checked", before!);
});

test("a journal entry can be written, read and deleted", async ({ page }) => {
  const title = `Morning reflection ${stamp()}`;
  await page.goto("/journal/new");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Entry").fill("The Lord is my shepherd. Today I want to rest in that.");
  await page.getByRole("button", { name: /save/i }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  await page.goto("/journal");
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByText("The Lord is my shepherd")).toBeVisible();

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/journal$/);
  await expect(page.getByRole("link", { name: title })).toHaveCount(0);
});

test("a private prayer request can be added and removed", async ({ page }) => {
  const title = `Wisdom for a decision ${stamp()}`;
  await page.goto("/prayer");
  await page.getByRole("button", { name: "New request" }).click();
  await page.getByLabel("What would you like prayer for?").fill(title);
  await page.getByRole("button", { name: "Add request" }).click();
  const card = page.locator("article, li").filter({ hasText: title }).first();
  await expect(card).toBeVisible();

  await card.getByRole("button", { name: "Prayer request options" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText(title)).toHaveCount(0);
});

test("Scripture search finds passages and references open the reader", async ({ page }) => {
  await page.goto("/bible/search?q=shepherd");
  await expect(page.getByRole("heading", { name: /verses for “shepherd”/ })).toBeVisible();
  await page.goto("/bible/search?q=Psalm+23");
  await expect(page).toHaveURL(/\/bible\/read\/psalms\/23/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Psalm 23");
});

test("members cannot open administration", async ({ page }) => {
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/home$/);
});

test("journal privacy is explained on the page", async ({ page }) => {
  await page.goto("/journal");
  await expect(page.getByText(/only you can (see|read)/i).first()).toBeVisible();
});

test("a profile photo can be uploaded, shown and removed", async ({ page }) => {
  // A 1×1 PNG, small enough to keep the test fast.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqGcAAAIEAQCqY3k1AAAAAElFTkSuQmCC",
    "base64",
  );
  await page.goto("/profile");
  await page.getByLabel("Upload a profile photo").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("Photo updated.")).toBeVisible();
  const photo = page.locator('img[src*="/storage/v1/object/public/avatars/"]').first();
  await expect(photo).toBeVisible();

  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Photo removed.")).toBeVisible();
  await expect(page.locator('img[src*="/storage/v1/object/public/avatars/"]')).toHaveCount(0);
});
