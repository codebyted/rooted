import { expect, test } from "@playwright/test";
import { ACCOUNTS, PASSWORD, signIn } from "./helpers";

test.describe("authentication", () => {
  test("protected pages send visitors to sign in and back", async ({ page }) => {
    await page.goto("/habits");
    await expect(page).toHaveURL(/\/login\?next=%2Fhabits/);
    test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");
    await page.getByLabel("Email").fill(ACCOUNTS.member);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/habits$/);
  });

  test("sign-in redirects are never cached", async ({ request }) => {
    // Browsers replay cached responses on Back without asking the server. A cached
    // "/home -> /login" from before sign-in plus "/login -> /home" after it looped forever.
    const toLogin = await request.get("/home", { maxRedirects: 0 });
    expect(toLogin.status()).toBe(307);
    expect(toLogin.headers()["cache-control"]).toBe("no-store");
  });

  test("Back after signing in returns to the app, not a redirect loop", async ({ page }) => {
    test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login\?next=%2Fhome/);
    await page.getByLabel("Email").fill(ACCOUNTS.member);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/home$/);
    await page.goto("/profile");
    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("a wrong password shows a friendly error", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(ACCOUNTS.member);
    await page.getByLabel("Password", { exact: true }).fill("definitely-wrong-1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("forms validate before submitting", async ({ page }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: /create account/i }).click();
    await expect(page.getByText("Your name is required")).toBeVisible();
  });

  test("signing out ends the session", async ({ page }) => {
    test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");
    await signIn(page, ACCOUNTS.member);
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login/);
  });

  test("open redirects are refused", async ({ page }) => {
    test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");
    await page.goto("/login?next=https://example.com");
    await page.getByLabel("Email").fill(ACCOUNTS.member);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/localhost:3000\/home/);
  });
});
