"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { fail, friendlyError, ok, runAction, type ActionResult } from "@/lib/actions";
import { NOTIFICATION_CATEGORIES, type NotificationCategory } from "@/lib/constants";
import { APP_NAME, env } from "@/lib/env";
import { emailConfigured, pushConfigured, serverEnv } from "@/lib/env.server";
import { buildPushPayload, PUSH_ENDPOINT_PATTERN, renderNotificationEmail } from "@/lib/notifications/content";
import { createMailTransport, createPushTransport } from "@/lib/notifications/transports";
import { unsubscribeUrl } from "@/lib/notifications/tokens";

const validCategories = new Set<string>(NOTIFICATION_CATEGORIES.map((c) => c.value));
const CHANNEL_COLUMN = { in_app: "enabled", email: "email_enabled", push: "push_enabled" } as const;
export type NotificationChannel = keyof typeof CHANNEL_COLUMN;

async function currentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, uid: data?.claims?.sub ?? null };
}

const SESSION_ENDED = "Your session has ended. Please sign in again.";

function channelUpdate(channel: NotificationChannel, value: boolean): TablesUpdate<"notification_preferences"> {
  if (channel === "email") return { email_enabled: value };
  if (channel === "push") return { push_enabled: value };
  return { enabled: value };
}

export async function setNotificationChannel(
  category: string,
  channel: NotificationChannel,
  enabled: boolean,
): Promise<ActionResult> {
  return runAction(async () => {
    if (!validCategories.has(category) || !(channel in CHANNEL_COLUMN)) return fail("Unknown notification setting.");
    if (channel === "email" && enabled && !emailConfigured()) return fail("Email isn't set up for this community yet.");
    if (channel === "push" && enabled && !pushConfigured()) return fail("Push notifications aren't set up for this community yet.");
    const { supabase, uid } = await currentUser();
    if (!uid) return fail(SESSION_ENDED);
    const { error } = await supabase
      .from("notification_preferences")
      .update(channelUpdate(channel, Boolean(enabled)))
      .eq("user_id", uid)
      .eq("category", category as NotificationCategory);
    if (error) return fail(friendlyError(error));
    // The settings list keeps its optimistic value only until this action ends, then
    // shows the server's: refresh it so a saved change does not snap back.
    revalidatePath("/profile");
    return ok(null);
  });
}

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(1000).regex(PUSH_ENDPOINT_PATTERN, "This browser's push service is not supported."),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{80,100}={0,2}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{16,30}={0,2}$/),
  }),
});

/** Stores this device's push subscription for the signed-in member. Idempotent. */
export async function savePushSubscription(input: unknown, userAgent?: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!pushConfigured()) return fail("Push notifications aren't set up for this community yet.");
    const parsed = subscriptionSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "This browser's push subscription is not valid.");
    const { supabase, uid } = await currentUser();
    if (!uid) return fail(SESSION_ENDED);
    const { error } = await supabase.rpc("register_push_subscription", {
      p_endpoint: parsed.data.endpoint,
      p_p256dh: parsed.data.keys.p256dh,
      p_auth: parsed.data.keys.auth,
      p_user_agent: userAgent?.slice(0, 300),
    });
    if (error) return fail(friendlyError(error));
    revalidatePath("/profile");
    return ok(null);
  });
}

export async function removePushSubscription(endpoint: string): Promise<ActionResult> {
  return runAction(async () => {
    if (typeof endpoint !== "string" || endpoint.length > 1000) return fail("Invalid request.");
    const { supabase, uid } = await currentUser();
    if (!uid) return fail(SESSION_ENDED);
    const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
    if (error) return fail(friendlyError(error));
    revalidatePath("/profile");
    return ok(null);
  });
}

// Test messages go only to the member's own address or devices. A light per-instance
// throttle keeps a repeated click from flooding them.
const lastTest = new Map<string, number>();
function throttled(key: string) {
  const now = Date.now();
  if (now - (lastTest.get(key) ?? 0) < 30_000) return true;
  lastTest.set(key, now);
  return false;
}

export async function sendTestEmail(): Promise<ActionResult> {
  return runAction(async () => {
    const send = createMailTransport();
    if (!send) return fail("Email isn't set up for this community yet.");
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return fail(SESSION_ENDED);
    if (!user.email || !user.email_confirmed_at) return fail("Please verify your email address first.");
    if (throttled(`email:${user.id}`)) return fail("A test email is on its way. Please wait a moment before sending another.");
    const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).single();
    const email = renderNotificationEmail(
      {
        category: "system",
        title: "Email reminders are working",
        body: `This is a test message from ${APP_NAME}. Reminders you turn on for email will arrive like this.`,
        link: "/profile?tab=notifications",
        name: profile?.full_name ?? "",
      },
      { appName: APP_NAME, siteUrl: env.siteUrl, unsubscribeUrl: unsubscribeUrl(env.siteUrl, serverEnv.workerSecret, user.id, "system") },
    );
    try {
      await send({ to: user.email, subject: email.subject, html: email.html, text: email.text, headers: {} });
    } catch (err) {
      console.error("Test email failed", err);
      return fail("The email server didn't accept the message. Please let an administrator know.");
    }
    return ok(null, `Test email sent to ${user.email}.`);
  });
}

export async function sendTestPush(): Promise<ActionResult> {
  return runAction(async () => {
    const send = createPushTransport();
    if (!send) return fail("Push notifications aren't set up for this community yet.");
    const { supabase, uid } = await currentUser();
    if (!uid) return fail(SESSION_ENDED);
    if (throttled(`push:${uid}`)) return fail("A test notification is on its way. Please wait a moment before sending another.");
    const { data: subs, error } = await supabase.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", uid);
    if (error) return fail(friendlyError(error));
    if (!subs?.length) return fail("Turn on notifications on this device first.");

    const payload = buildPushPayload(
      {
        category: "system",
        title: "Notifications are working",
        body: `You'll see ${APP_NAME} reminders like this one.`,
        link: "/notifications",
        name: "",
      },
      { siteUrl: env.siteUrl },
    );
    let delivered = 0;
    for (const sub of subs) {
      try {
        const { statusCode } = await send(sub, payload);
        if (statusCode >= 200 && statusCode < 300) delivered++;
        else if (statusCode === 404 || statusCode === 410) await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      } catch (err) {
        console.error("Test push failed", err);
      }
    }
    if (!delivered) return fail("We couldn't reach your devices. Try turning notifications off and on again.");
    return ok(null, delivered === 1 ? "Test notification sent." : `Test notification sent to ${delivered} devices.`);
  });
}
