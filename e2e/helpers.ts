import type { Page } from "@playwright/test";

export const PASSWORD = process.env.TEST_USER_PASSWORD ?? "";

export const ACCOUNTS = {
  member: "member@rooted.test",
  leader: "leader@rooted.test",
  admin: "admin@rooted.test",
  newbie: "newbie@rooted.test",
} as const;

export type Role = keyof typeof ACCOUNTS;

export const authFile = (role: Role) => `e2e/.auth/${role}.json`;

export async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** A short unique suffix so test data never collides with real entries. */
export const stamp = () => `e2e-${Date.now().toString(36)}`;
