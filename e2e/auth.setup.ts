import { test as setup } from "@playwright/test";
import { ACCOUNTS, PASSWORD, authFile, signIn, type Role } from "./helpers";

for (const role of ["member", "leader", "admin"] as Role[]) {
  setup(`sign in as ${role}`, async ({ page }) => {
    setup.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");
    await signIn(page, ACCOUNTS[role]);
    await page.context().storageState({ path: authFile(role) });
  });
}
