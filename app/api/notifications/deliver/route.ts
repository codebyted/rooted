import { APP_NAME, env } from "@/lib/env";
import { serverEnv, workerConfigured } from "@/lib/env.server";
import { processDeliveries, type DeliverySummary } from "@/lib/notifications/deliver";
import { createMailTransport, createPushTransport } from "@/lib/notifications/transports";
import { createWorkerClient } from "@/lib/supabase/worker";

export const maxDuration = 60;

/** The run in progress on this server instance, shared by calls that arrive meanwhile. */
let running: Promise<DeliverySummary> | null = null;

function run() {
  running ??= processDeliveries({
    supabase: createWorkerClient(),
    workerSecret: serverEnv.workerSecret,
    siteUrl: env.siteUrl,
    appName: APP_NAME,
    sendMail: createMailTransport(),
    sendPush: createPushTransport(),
  }).finally(() => {
    running = null;
  });
  return running;
}

/**
 * Sends due email and push notifications. pg_cron calls this every minute when
 * deliveries are waiting (private.trigger_delivery). It needs no credentials from
 * the caller: it only sends what the database says is due, each delivery once, so
 * an extra call does no harm, and calls that overlap share one run. The database
 * releases deliveries only to a caller holding NOTIFICATION_WORKER_SECRET, which
 * never leaves the server. The response carries counts only, never content.
 */
export async function POST() {
  if (!workerConfigured()) {
    return Response.json({ error: "Notification delivery is not configured." }, { status: 503 });
  }
  try {
    return Response.json(await run());
  } catch (err) {
    console.error("Notification delivery failed", err);
    return Response.json({ error: "Delivery failed. See the server log." }, { status: 500 });
  }
}
