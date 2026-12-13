import { describe, expect, it, vi } from "vitest";
import {
  absoluteLink,
  buildPushPayload,
  escapeHtml,
  PUSH_ENDPOINT_PATTERN,
  renderNotificationEmail,
} from "@/lib/notifications/content";
import { signUnsubscribe, unsubscribeUrl, verifyUnsubscribe } from "@/lib/notifications/tokens";
import { deliverOne, type ClaimedDelivery, type DeliveryOptions } from "@/lib/notifications/deliver";

const SITE = "https://rooted.example";
const SECRET = "s".repeat(43);
const USER = "6f1c2a0e-1b2c-4d5e-8f90-0123456789ab";
const notice = {
  category: "prayer_update",
  title: "Someone is praying with you",
  body: 'A member of your group is praying for "<b>Exams</b>".',
  link: "/prayer?tab=group",
  name: "Grace Mwangi",
};

describe("absoluteLink", () => {
  it("keeps site-relative links on this site", () => {
    expect(absoluteLink(SITE, "/prayer?tab=group")).toBe(`${SITE}/prayer?tab=group`);
  });
  it("never points elsewhere", () => {
    for (const bad of ["//evil.example/x", "https://evil.example", "/\\evil.example", "javascript:alert(1)", null]) {
      expect(absoluteLink(SITE, bad)).toBe(`${SITE}/notifications`);
    }
  });
});

describe("renderNotificationEmail", () => {
  const email = renderNotificationEmail(notice, { appName: "Rooted", siteUrl: SITE, unsubscribeUrl: `${SITE}/unsubscribe?x=1` });

  it("escapes notification text in the HTML", () => {
    expect(email.html).not.toContain("<b>Exams</b>");
    expect(email.html).toContain(escapeHtml('"<b>Exams</b>"'));
  });
  it("greets by first name and links back to the app", () => {
    expect(email.subject).toBe(notice.title);
    expect(email.text).toContain("Hi Grace,");
    expect(email.text).toContain(`${SITE}/prayer?tab=group`);
  });
  it("always explains why it was sent and how to stop it", () => {
    expect(email.text).toContain('email is turned on for "Prayer updates"');
    expect(email.text).toContain(`${SITE}/unsubscribe?x=1`);
    expect(email.html).toContain("Stop these emails");
  });
});

describe("buildPushPayload", () => {
  it("sends only a same-site path and short text", () => {
    const payload = JSON.parse(buildPushPayload({ ...notice, body: "x".repeat(500) }, { siteUrl: SITE }));
    expect(payload).toMatchObject({ title: notice.title, url: "/prayer?tab=group", tag: "prayer_update" });
    expect(payload.body).toHaveLength(300);
  });
});

describe("PUSH_ENDPOINT_PATTERN", () => {
  it("accepts the browsers' push services", () => {
    for (const ok of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://web.push.apple.com/QGz",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ]) {
      expect(PUSH_ENDPOINT_PATTERN.test(ok), ok).toBe(true);
    }
  });
  it("refuses anything the server should not call", () => {
    for (const bad of [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://fcm.googleapis.com.evil.example/x",
      "https://evil.example/fcm.googleapis.com/",
      "https://localhost/push",
      "https://169.254.169.254/latest/meta-data",
    ]) {
      expect(PUSH_ENDPOINT_PATTERN.test(bad), bad).toBe(false);
    }
  });
});

describe("unsubscribe tokens", () => {
  it("verify only for the same member and category", () => {
    const token = signUnsubscribe(SECRET, USER, "daily_reading");
    expect(verifyUnsubscribe(SECRET, USER, "daily_reading", token)).toBe(true);
    expect(verifyUnsubscribe(SECRET, USER, "announcement", token)).toBe(false);
    expect(verifyUnsubscribe(SECRET, "7f1c2a0e-1b2c-4d5e-8f90-0123456789ab", "daily_reading", token)).toBe(false);
    expect(verifyUnsubscribe("t".repeat(43), USER, "daily_reading", token)).toBe(false);
    expect(verifyUnsubscribe(SECRET, USER, "daily_reading", token.slice(0, -1) + "A")).toBe(false);
  });
  it("build links on this site", () => {
    const url = new URL(unsubscribeUrl(SITE, SECRET, USER, "daily_reading"));
    expect(url.origin + url.pathname).toBe(`${SITE}/unsubscribe`);
    expect(url.searchParams.get("u")).toBe(USER);
  });
});

describe("deliverOne", () => {
  const base: Omit<DeliveryOptions, "sendMail" | "sendPush"> = {
    supabase: {} as DeliveryOptions["supabase"],
    workerSecret: SECRET,
    siteUrl: SITE,
    appName: "Rooted",
  };
  const email: ClaimedDelivery = { ...notice, id: "d1", channel: "email", userId: USER, email: "grace@example.com", subscriptions: null };
  const sub = (endpoint: string) => ({ endpoint, p256dh: "p".repeat(87), auth: "a".repeat(22) });
  const push: ClaimedDelivery = {
    ...notice,
    id: "d2",
    channel: "push",
    userId: USER,
    email: null,
    subscriptions: [sub("https://fcm.googleapis.com/fcm/send/1"), sub("https://fcm.googleapis.com/fcm/send/2")],
  };

  it("skips a channel the server has not configured", async () => {
    expect(await deliverOne(email, { ...base, sendMail: null, sendPush: null })).toMatchObject({ ok: false, skip: true });
    expect(await deliverOne(push, { ...base, sendMail: null, sendPush: null })).toMatchObject({ ok: false, skip: true });
  });

  it("sends email with one-click unsubscribe headers", async () => {
    const sendMail = vi.fn().mockResolvedValue(undefined);
    expect(await deliverOne(email, { ...base, sendMail, sendPush: null })).toEqual({ id: "d1", ok: true });
    const message = sendMail.mock.calls[0][0];
    expect(message.to).toBe("grace@example.com");
    expect(message.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(message.headers["List-Unsubscribe"]).toMatch(/^<https:\/\/rooted\.example\/api\/notifications\/unsubscribe\?/);
  });

  it("reports an SMTP failure so it can be retried", async () => {
    const sendMail = vi.fn().mockRejectedValue(new Error("421 try later"));
    expect(await deliverOne(email, { ...base, sendMail, sendPush: null })).toMatchObject({ ok: false, error: "421 try later" });
  });

  it("counts a push delivered if any device accepted it and forgets devices that are gone", async () => {
    const sendPush = vi.fn().mockResolvedValueOnce({ statusCode: 201 }).mockResolvedValueOnce({ statusCode: 410 });
    const result = await deliverOne(push, { ...base, sendMail: null, sendPush });
    expect(result).toMatchObject({ ok: true, delivered_endpoints: [push.subscriptions![0].endpoint], gone_endpoints: [push.subscriptions![1].endpoint] });
  });

  it("skips when every device has unsubscribed, and retries on other failures", async () => {
    const gone = vi.fn().mockResolvedValue({ statusCode: 404 });
    expect(await deliverOne(push, { ...base, sendMail: null, sendPush: gone })).toMatchObject({ ok: false, skip: true });
    const busy = vi.fn().mockResolvedValue({ statusCode: 503 });
    expect(await deliverOne(push, { ...base, sendMail: null, sendPush: busy })).toMatchObject({ ok: false, error: "Push service answered 503" });
  });

  it("never contacts an endpoint outside the allowed push services", async () => {
    const sendPush = vi.fn();
    const evil: ClaimedDelivery = { ...push, subscriptions: [sub("https://169.254.169.254/latest")] };
    expect(await deliverOne(evil, { ...base, sendMail: null, sendPush })).toMatchObject({ ok: false, skip: true });
    expect(sendPush).not.toHaveBeenCalled();
  });
});
