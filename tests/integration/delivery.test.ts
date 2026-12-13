import { createECDH, randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generateRequestDetails } from "web-push";
import { processDeliveries, type MailMessage, type PushTarget, type SendPush } from "@/lib/notifications/deliver";
import { anonClient, configured, signIn, type Client } from "./clients";

/**
 * Drives the real email and push pipeline against the development database:
 * a notification row is queued by the database trigger, claimed by the worker
 * through the publishable key and the worker secret, rendered, encrypted for the
 * push service with the project's VAPID keys, and recorded as delivered.
 *
 * Only the final network hop is replaced: SMTP and the push service are
 * capture functions, so no email or push message leaves the machine.
 */
const workerSecret = process.env.NOTIFICATION_WORKER_SECRET ?? "";
const vapid = {
  publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
  privateKey: process.env.VAPID_PRIVATE_KEY ?? "",
  subject: process.env.VAPID_SUBJECT ?? "",
};
const ready = configured && workerSecret.length >= 32 && Boolean(vapid.publicKey && vapid.privateKey && vapid.subject);
const SITE = "https://rooted.example";

function deviceKeys() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return { p256dh: ecdh.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") };
}

function testEndpoint() {
  return `https://fcm.googleapis.com/fcm/send/integration-${randomBytes(8).toString("hex")}`;
}

describe.skipIf(!ready)("email and push delivery", () => {
  let grace: Client;
  let graceId: string;
  let daniel: Client;
  const worker = anonClient();
  const endpoints: string[] = [];
  const prayerIds: string[] = [];
  const startedAt = new Date().toISOString();

  beforeAll(async () => {
    ({ client: grace, userId: graceId } = await signIn("member@rooted.test"));
    ({ client: daniel } = await signIn("leader@rooted.test"));
  });

  afterAll(async () => {
    if (!grace) return;
    for (const endpoint of endpoints) await grace.from("push_subscriptions").delete().eq("endpoint", endpoint);
    await grace.from("notification_preferences").update({ email_enabled: false, push_enabled: true }).eq("user_id", graceId).eq("category", "prayer_update");
    for (const id of prayerIds) await grace.from("prayer_requests").delete().eq("id", id);
    for (const client of [grace, daniel]) await client.from("notifications").delete().gte("created_at", startedAt);
  });

  async function register(endpoint = testEndpoint()) {
    const keys = deviceKeys();
    const { error } = await grace.rpc("register_push_subscription", {
      p_endpoint: endpoint,
      p_p256dh: keys.p256dh,
      p_auth: keys.auth,
      p_user_agent: "integration test",
    });
    expect(error, error?.message).toBeNull();
    endpoints.push(endpoint);
    return endpoint;
  }

  /** Grace asks her group to pray and Daniel joins in, which notifies Grace. */
  async function prayerSupportNotification(title: string) {
    const { data, error } = await grace
      .from("prayer_requests")
      .insert({ title, category: "other", visibility: "group" })
      .select("id")
      .single();
    expect(error, error?.message).toBeNull();
    prayerIds.push(data!.id);
    const support = await daniel.rpc("toggle_prayer_support", { p_request: data!.id });
    expect(support.error, support.error?.message).toBeNull();
  }

  function captureTransports(pushStatus: number) {
    const mail: MailMessage[] = [];
    const push: { target: PushTarget; headers: Record<string, string>; body: Buffer }[] = [];
    const sendPush: SendPush = async (target, payload) => {
      const request = generateRequestDetails(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        payload,
        { vapidDetails: vapid, TTL: 60 },
      );
      push.push({ target, headers: request.headers as Record<string, string>, body: request.body as Buffer });
      return { statusCode: pushStatus };
    };
    return { mail, push, sendMail: async (m: MailMessage) => void mail.push(m), sendPush };
  }

  it("lets a member choose email and push for a category", async () => {
    const { error } = await grace
      .from("notification_preferences")
      .update({ email_enabled: true, push_enabled: true })
      .eq("user_id", graceId)
      .eq("category", "prayer_update");
    expect(error, error?.message).toBeNull();
  });

  it("registers only devices on known push services", async () => {
    await register();
    const keys = deviceKeys();
    for (const endpoint of ["https://evil.example/push", "https://169.254.169.254/latest", "http://fcm.googleapis.com/fcm/send/x"]) {
      const { error } = await grace.rpc("register_push_subscription", { p_endpoint: endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth });
      expect(error?.code, endpoint).toBe("22023");
    }
    const { error } = await grace.rpc("register_push_subscription", { p_endpoint: testEndpoint(), p_p256dh: "short", p_auth: keys.auth });
    expect(error?.code).toBe("22023");
  });

  it("shows each member only their own devices and lets nobody add one directly", async () => {
    const own = await grace.from("push_subscriptions").select("endpoint, user_id");
    expect(own.data!.every((s) => s.user_id === graceId)).toBe(true);
    expect(own.data!.map((s) => s.endpoint)).toContain(endpoints[0]);
    const theirs = await daniel.from("push_subscriptions").select("endpoint").in("endpoint", endpoints);
    expect(theirs.data).toEqual([]);
    const keys = deviceKeys();
    const direct = await grace.from("push_subscriptions").insert({ user_id: graceId, endpoint: testEndpoint(), p256dh: keys.p256dh, auth: keys.auth });
    expect(direct.error?.code).toBe("42501");
  });

  it("refuses the worker functions to members and to a wrong secret", async () => {
    const asMember = await grace.rpc("claim_notification_deliveries", { p_worker_secret: workerSecret });
    expect(asMember.error?.code).toBe("42501");
    const wrong = await worker.rpc("claim_notification_deliveries", { p_worker_secret: "x".repeat(43) });
    expect(wrong.error?.code).toBe("42501");
    const unsub = await worker.rpc("unsubscribe_email_category", { p_worker_secret: "x".repeat(43), p_user: graceId, p_category: "prayer_update" });
    expect(unsub.error?.code).toBe("42501");
  });

  it("delivers a real notification by email and push, exactly once", async () => {
    await prayerSupportNotification("[integration] Delivery test");
    const t = captureTransports(201);
    const summary = await processDeliveries({ supabase: worker, workerSecret, siteUrl: SITE, appName: "Rooted", sendMail: t.sendMail, sendPush: t.sendPush });
    expect(summary.sent).toBeGreaterThanOrEqual(2);
    expect(summary.failed).toBe(0);

    const email = t.mail.find((m) => m.to === "member@rooted.test");
    expect(email?.subject).toBe("Someone is praying with you");
    expect(email?.text).toContain(`${SITE}/prayer?tab=group`);
    expect(email?.headers["List-Unsubscribe"]).toContain(`${SITE}/api/notifications/unsubscribe?u=${graceId}`);

    const push = t.push.find((p) => p.target.endpoint === endpoints[0]);
    expect(push?.headers["Content-Encoding"]).toBe("aes128gcm");
    expect(push?.headers.Authorization).toMatch(/^vapid t=.+, k=.+$/);
    // The payload is encrypted for the device: the notification text never appears in the request.
    expect(push?.body.toString("latin1")).not.toContain("praying");

    const again = await processDeliveries({ supabase: worker, workerSecret, siteUrl: SITE, appName: "Rooted", sendMail: t.sendMail, sendPush: t.sendPush });
    expect(again.claimed).toBe(0);

    const { data: devices } = await grace.from("push_subscriptions").select("endpoint, last_success_at").eq("endpoint", endpoints[0]);
    expect(devices![0].last_success_at).not.toBeNull();
  });

  it("forgets a device whose push service says it is gone", async () => {
    await prayerSupportNotification("[integration] Gone device test");
    const t = captureTransports(410);
    const summary = await processDeliveries({ supabase: worker, workerSecret, siteUrl: SITE, appName: "Rooted", sendMail: t.sendMail, sendPush: t.sendPush });
    expect(summary.skipped).toBeGreaterThanOrEqual(1);
    const { data } = await grace.from("push_subscriptions").select("endpoint").eq("endpoint", endpoints[0]);
    expect(data).toEqual([]);
  });

  it("turns email off for a category from an unsubscribe link", async () => {
    const { error } = await worker.rpc("unsubscribe_email_category", { p_worker_secret: workerSecret, p_user: graceId, p_category: "prayer_update" });
    expect(error, error?.message).toBeNull();
    const { data } = await grace.from("notification_preferences").select("email_enabled").eq("user_id", graceId).eq("category", "prayer_update").single();
    expect(data!.email_enabled).toBe(false);
  });
});
