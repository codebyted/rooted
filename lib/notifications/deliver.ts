import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import { buildPushPayload, PUSH_ENDPOINT_PATTERN, renderNotificationEmail, type DeliveryNotice } from "./content";
import { unsubscribeApiUrl, unsubscribeUrl } from "./tokens";

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface ClaimedDelivery extends DeliveryNotice {
  id: string;
  channel: "email" | "push";
  userId: string;
  email: string | null;
  subscriptions: PushTarget[] | null;
}

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
}

/** Sends one email. Throws when the SMTP server refuses it. */
export type SendMail = (message: MailMessage) => Promise<void>;
/** Sends one push message and reports the push service's HTTP status. */
export type SendPush = (target: PushTarget, payload: string) => Promise<{ statusCode: number }>;

export interface DeliveryResult {
  id: string;
  ok: boolean;
  skip?: boolean;
  error?: string;
  gone_endpoints?: string[];
  delivered_endpoints?: string[];
}

export interface DeliverySummary {
  claimed: number;
  sent: number;
  skipped: number;
  failed: number;
}

export interface DeliveryOptions {
  supabase: SupabaseClient<Database>;
  workerSecret: string;
  siteUrl: string;
  appName: string;
  sendMail: SendMail | null;
  sendPush: SendPush | null;
  /** Deliveries claimed per round (the database caps it at 200). */
  limit?: number;
  /** Rounds per run, so one invocation cannot run for ever. */
  maxRounds?: number;
}

function errorText(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return message.slice(0, 300) || "Unknown error";
}

export async function deliverOne(item: ClaimedDelivery, options: DeliveryOptions): Promise<DeliveryResult> {
  const { siteUrl, appName, workerSecret } = options;

  if (item.channel === "email") {
    if (!options.sendMail) return { id: item.id, ok: false, skip: true, error: "Email is not configured on this server" };
    if (!item.email) return { id: item.id, ok: false, skip: true, error: "No verified email address" };
    const email = renderNotificationEmail(item, {
      appName,
      siteUrl,
      unsubscribeUrl: unsubscribeUrl(siteUrl, workerSecret, item.userId, item.category),
    });
    try {
      await options.sendMail({
        to: item.email,
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: {
          "List-Unsubscribe": `<${unsubscribeApiUrl(siteUrl, workerSecret, item.userId, item.category)}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });
      return { id: item.id, ok: true };
    } catch (err) {
      return { id: item.id, ok: false, error: errorText(err) };
    }
  }

  if (!options.sendPush) return { id: item.id, ok: false, skip: true, error: "Push is not configured on this server" };
  const targets = (item.subscriptions ?? []).filter((t) => PUSH_ENDPOINT_PATTERN.test(t.endpoint));
  if (targets.length === 0) return { id: item.id, ok: false, skip: true, error: "No devices to notify" };

  const payload = buildPushPayload(item, { siteUrl });
  const delivered: string[] = [];
  const gone: string[] = [];
  const errors: string[] = [];
  await Promise.all(
    targets.map(async (target) => {
      try {
        const { statusCode } = await options.sendPush!(target, payload);
        if (statusCode >= 200 && statusCode < 300) delivered.push(target.endpoint);
        else if (statusCode === 404 || statusCode === 410) gone.push(target.endpoint);
        else errors.push(`Push service answered ${statusCode}`);
      } catch (err) {
        errors.push(errorText(err));
      }
    }),
  );

  if (delivered.length > 0) return { id: item.id, ok: true, gone_endpoints: gone, delivered_endpoints: delivered };
  if (errors.length === 0) {
    return { id: item.id, ok: false, skip: true, error: "Every device has unsubscribed", gone_endpoints: gone };
  }
  return { id: item.id, ok: false, error: errors[0], gone_endpoints: gone };
}

/**
 * Claims due deliveries from the database, sends them and records the outcome.
 * Safe to run concurrently: the claim locks rows with SKIP LOCKED.
 */
export async function processDeliveries(options: DeliveryOptions): Promise<DeliverySummary> {
  const summary: DeliverySummary = { claimed: 0, sent: 0, skipped: 0, failed: 0 };
  const rounds = options.maxRounds ?? 4;

  for (let round = 0; round < rounds; round++) {
    const { data, error } = await options.supabase.rpc("claim_notification_deliveries", {
      p_worker_secret: options.workerSecret,
      p_limit: options.limit ?? 50,
    });
    if (error) throw new Error(`Could not claim deliveries: ${error.message}`);
    const items = (data ?? []) as unknown as ClaimedDelivery[];
    if (items.length === 0) break;
    summary.claimed += items.length;

    const results: DeliveryResult[] = [];
    for (const item of items) results.push(await deliverOne(item, options));

    const { error: completeError } = await options.supabase.rpc("complete_notification_deliveries", {
      p_worker_secret: options.workerSecret,
      p_results: results as unknown as Json,
    });
    if (completeError) throw new Error(`Could not record deliveries: ${completeError.message}`);

    for (const r of results) {
      if (r.ok) summary.sent++;
      else if (r.skip) summary.skipped++;
      else summary.failed++;
    }
    if (items.length < (options.limit ?? 50)) break;
  }
  return summary;
}
