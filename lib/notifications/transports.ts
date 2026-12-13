import "server-only";
import nodemailer from "nodemailer";
import { sendNotification, WebPushError } from "web-push";
import { emailConfigured, pushConfigured, serverEnv } from "@/lib/env.server";
import { PUSH_ENDPOINT_PATTERN } from "./content";
import type { SendMail, SendPush } from "./deliver";

/** SMTP sender, or null when SMTP is not configured. Works with any SMTP provider. */
export function createMailTransport(): SendMail | null {
  if (!emailConfigured()) return null;
  const { host, port, secure, user, password, from } = serverEnv.smtp;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user ? { user, pass: password } : undefined,
  });
  return async (message) => {
    await transporter.sendMail({
      from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      headers: message.headers,
    });
  };
}

/** Web Push sender (VAPID), or null when the keys are not configured. */
export function createPushTransport(): SendPush | null {
  if (!pushConfigured()) return null;
  const vapidDetails = {
    subject: serverEnv.vapid.subject,
    publicKey: serverEnv.vapid.publicKey,
    privateKey: serverEnv.vapid.privateKey,
  };
  return async (target, payload) => {
    // The endpoint came from a browser. Never send a request anywhere but a known push service.
    if (!PUSH_ENDPOINT_PATTERN.test(target.endpoint)) throw new Error("Push endpoint is not on an allowed push service");
    try {
      const result = await sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        payload,
        // Reminders lose their value after a few hours; the push service drops them then.
        { vapidDetails, TTL: 6 * 60 * 60, urgency: "normal", timeout: 10_000 },
      );
      return { statusCode: result.statusCode };
    } catch (err) {
      if (err instanceof WebPushError) return { statusCode: err.statusCode };
      throw err;
    }
  };
}
