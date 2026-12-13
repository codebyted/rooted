import { NOTIFICATION_CATEGORIES } from "@/lib/constants";

/** What the database returns for one notification to deliver. */
export interface DeliveryNotice {
  category: string;
  title: string;
  body: string;
  link: string | null;
  name: string;
}

export function categoryLabel(category: string) {
  return NOTIFICATION_CATEGORIES.find((c) => c.value === category)?.label ?? "Notifications";
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Turns a notification's in-app link into an absolute URL on this site. Links are
 * stored as site-relative paths; anything else falls back to the notifications page.
 */
export function absoluteLink(siteUrl: string, link: string | null) {
  const base = new URL(siteUrl);
  if (link && /^\/[^/\\]/.test(link)) {
    const url = new URL(link, base);
    if (url.origin === base.origin) return url.toString();
  }
  return new URL("/notifications", base).toString();
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "friend";
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function renderNotificationEmail(
  notice: DeliveryNotice,
  options: { appName: string; siteUrl: string; unsubscribeUrl: string },
): RenderedEmail {
  const { appName, siteUrl, unsubscribeUrl } = options;
  const openUrl = absoluteLink(siteUrl, notice.link);
  const settingsUrl = new URL("/profile?tab=notifications", siteUrl).toString();
  const label = categoryLabel(notice.category);
  const greeting = `Hi ${firstName(notice.name)},`;
  const reason = `You're receiving this because email is turned on for "${label}" in ${appName}.`;

  const text = [
    greeting,
    "",
    notice.title,
    notice.body,
    "",
    `Open ${appName}: ${openUrl}`,
    "",
    "—",
    reason,
    `Notification settings: ${settingsUrl}`,
    `Stop these emails: ${unsubscribeUrl}`,
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(notice.title)}</title></head>
<body style="margin:0;padding:0;background:#F8F6F0;color:#292D29;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8F6F0;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
        <tr><td style="padding:0 4px 16px;font-family:Lora,Georgia,serif;font-size:18px;font-weight:600;color:#344C3D;">${e(appName)}</td></tr>
        <tr><td style="background:#FFFEFA;border:1px solid #E8E3D9;border-radius:16px;padding:28px 24px;">
          <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#77796F;">${e(greeting)}</p>
          <h1 style="margin:0 0 8px;font-family:Lora,Georgia,serif;font-size:22px;line-height:1.3;font-weight:600;color:#292D29;">${e(notice.title)}</h1>
          ${notice.body ? `<p style="margin:0 0 24px;font-size:15px;line-height:1.6;">${e(notice.body)}</p>` : ""}
          <a href="${e(openUrl)}" style="display:inline-block;background:#344C3D;color:#FFFEFA;text-decoration:none;font-size:15px;font-weight:600;padding:12px 20px;border-radius:999px;">Open ${e(appName)}</a>
        </td></tr>
        <tr><td style="padding:16px 4px 0;font-size:12px;line-height:1.6;color:#77796F;">
          ${e(reason)}<br>
          <a href="${e(settingsUrl)}" style="color:#344C3D;">Notification settings</a> · <a href="${e(unsubscribeUrl)}" style="color:#344C3D;">Stop these emails</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject: notice.title, html, text };
}

/** The JSON the service worker turns into a system notification (public/sw.js). */
export function buildPushPayload(notice: DeliveryNotice, options: { siteUrl: string }) {
  const url = absoluteLink(options.siteUrl, notice.link);
  return JSON.stringify({
    title: notice.title.slice(0, 120),
    body: notice.body.slice(0, 300),
    url: new URL(url).pathname + new URL(url).search,
    tag: notice.category,
  });
}

/** Push endpoints the server may contact (mirrors the database check). */
export const PUSH_ENDPOINT_PATTERN =
  /^https:\/\/(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\//;
