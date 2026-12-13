import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed tokens for one-click email unsubscribe links. The token proves the link was
 * issued by this server for this member and category, so it needs no sign-in.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function signUnsubscribe(secret: string, userId: string, category: string) {
  return createHmac("sha256", secret).update(`unsubscribe:${userId}:${category}`).digest("base64url");
}

export function verifyUnsubscribe(secret: string, userId: string, category: string, token: string) {
  if (!secret || !UUID.test(userId) || !/^[a-z_]{1,40}$/.test(category) || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return false;
  }
  const expected = Buffer.from(signUnsubscribe(secret, userId, category));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function signedUrl(path: string, siteUrl: string, secret: string, userId: string, category: string) {
  const url = new URL(path, siteUrl);
  url.searchParams.set("u", userId);
  url.searchParams.set("c", category);
  url.searchParams.set("t", signUnsubscribe(secret, userId, category));
  return url.toString();
}

/** The link shown in the email: a page that asks the member to confirm. */
export function unsubscribeUrl(siteUrl: string, secret: string, userId: string, category: string) {
  return signedUrl("/unsubscribe", siteUrl, secret, userId, category);
}

/** RFC 8058 one-click endpoint for the List-Unsubscribe header (mail clients POST to it). */
export function unsubscribeApiUrl(siteUrl: string, secret: string, userId: string, category: string) {
  return signedUrl("/api/notifications/unsubscribe", siteUrl, secret, userId, category);
}
