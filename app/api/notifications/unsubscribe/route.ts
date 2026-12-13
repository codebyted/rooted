import { serverEnv, workerConfigured } from "@/lib/env.server";
import { verifyUnsubscribe } from "@/lib/notifications/tokens";
import { createWorkerClient } from "@/lib/supabase/worker";
import type { NotificationCategory } from "@/lib/constants";

/**
 * RFC 8058 one-click unsubscribe. Mail clients POST here from the List-Unsubscribe
 * header; the signed token in the query string authorises the change. People who
 * click the link in the email land on /unsubscribe instead, which asks first.
 */
export async function POST(request: Request) {
  const params = new URL(request.url).searchParams;
  const user = params.get("u") ?? "";
  const category = params.get("c") ?? "";
  const token = params.get("t") ?? "";
  if (!workerConfigured() || !verifyUnsubscribe(serverEnv.workerSecret, user, category, token)) {
    return new Response("Invalid unsubscribe link.", { status: 400 });
  }
  const { error } = await createWorkerClient().rpc("unsubscribe_email_category", {
    p_worker_secret: serverEnv.workerSecret,
    p_user: user,
    p_category: category as NotificationCategory,
  });
  if (error) return new Response("Could not update your preferences.", { status: 500 });
  return new Response("You have been unsubscribed.", { status: 200 });
}
