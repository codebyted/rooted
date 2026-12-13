import { createECDH, randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { authFile, PASSWORD } from "./helpers";

test.use({ storageState: authFile("member") });
test.skip(!PASSWORD, "TEST_USER_PASSWORD is not set");

const pushOn = Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
const emailOn = Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM);

/** The device card leaves its "Checking…" state once the page has hydrated. */
async function openNotificationSettings(page: Page) {
  await page.goto("/profile?tab=notifications");
  const card = page.getByRole("region", { name: "Push notifications on this device" });
  await expect(card).not.toContainText("Checking what this device supports");
  return card;
}

/** Waits for the server action a control triggers, so a reload sees the saved value. */
async function saved(page: Page, action: () => Promise<void>) {
  const response = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/profile"));
  await action();
  await response;
}

test("the app can be installed: manifest, icons and service worker", async ({ page, request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ start_url: "/home", display: "standalone", scope: "/" });
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  for (const icon of manifest.icons as { src: string }[]) {
    const res = await request.get(icon.src);
    expect(res.status(), icon.src).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
  }

  await page.goto("/home");
  const script = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL);
  expect(script).toMatch(/\/sw\.js$/);
  expect((await request.get("/offline.html")).status()).toBe(200);
});

test("offline, pages show the offline page, icon included", async ({ page, context }) => {
  await page.goto("/home");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // now controlled by the service worker
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  await context.setOffline(true);
  try {
    await page.goto("/journal");
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
    const icon = page.locator("img").first();
    await expect.poll(() => icon.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  } finally {
    await context.setOffline(false);
  }
});

test("each kind of notification can also go to push, and the choice is kept", async ({ page }) => {
  test.skip(!pushOn, "Push is not configured in .env.local");
  await openNotificationSettings(page);
  await expect(page.getByRole("heading", { name: "What to send" })).toBeVisible();
  await expect(page.locator("#np-daily_reading-email")).toHaveCount(emailOn ? 1 : 0);

  const push = page.locator("#np-daily_reading-push");
  await expect(push).toBeChecked();
  await saved(page, () => push.click());
  // The saved value stays shown after the action ends, then survives a reload.
  await expect(push).not.toBeChecked();
  await openNotificationSettings(page);
  await expect(push).not.toBeChecked();

  await saved(page, () => push.click());
  await expect(push).toBeChecked();
  await openNotificationSettings(page);
  await expect(push).toBeChecked();
});

test("push can be turned on and off for this device", async ({ page }) => {
  test.skip(!pushOn, "Push is not configured in .env.local");
  // Headless Chromium has no push service and always reports notifications as
  // blocked, so the permission prompt and the browser's PushManager are replaced:
  // the prompt answers "Allow" and subscribing hands out a subscription with real
  // P-256 keys. Everything after that (the server action, the database checks,
  // turning it off) is the real app.
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const device = {
    endpoint: `https://fcm.googleapis.com/fcm/send/e2e-${randomBytes(8).toString("hex")}`,
    p256dh: ecdh.getPublicKey().toString("base64url"),
    auth: randomBytes(16).toString("base64url"),
  };
  await page.addInitScript(({ endpoint, p256dh, auth }) => {
    let permission: NotificationPermission = "default";
    Object.defineProperty(Notification, "permission", { get: () => permission });
    Notification.requestPermission = async () => (permission = "granted");
    let current: PushSubscription | null = null;
    const make = () =>
      ({
        endpoint,
        expirationTime: null,
        toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh, auth } }),
        unsubscribe: async () => {
          current = null;
          return true;
        },
      }) as unknown as PushSubscription;
    PushManager.prototype.getSubscription = async () => current;
    PushManager.prototype.subscribe = async () => (current = make());
  }, device);

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  await supabase.auth.signInWithPassword({ email: "member@rooted.test", password: PASSWORD! });
  const stored = async () => (await supabase.from("push_subscriptions").select("endpoint").eq("endpoint", device.endpoint)).data ?? [];

  try {
    const card = await openNotificationSettings(page);
    await card.getByRole("button", { name: "Turn on notifications" }).click();
    await expect(page.getByText("Notifications are on for this device.")).toBeVisible();
    await expect(card.getByRole("button", { name: "Turn off on this device" })).toBeVisible();
    expect(await stored()).toHaveLength(1);

    await card.getByRole("button", { name: "Turn off on this device" }).click();
    await expect(page.getByText("Notifications are off for this device.")).toBeVisible();
    await expect(card.getByRole("button", { name: "Turn on notifications" })).toBeVisible();
    expect(await stored()).toHaveLength(0);
  } finally {
    await supabase.from("push_subscriptions").delete().eq("endpoint", device.endpoint);
  }
});
