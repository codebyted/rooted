"use server";

import { redirect } from "next/navigation";
import { serverEnv, workerConfigured } from "@/lib/env.server";
import { verifyUnsubscribe } from "@/lib/notifications/tokens";
import { createWorkerClient } from "@/lib/supabase/worker";
import type { NotificationCategory } from "@/lib/constants";

/** Turns off email for one category, authorised by the signed link from the email. */
export async function confirmUnsubscribe(formData: FormData) {
  const user = String(formData.get("u") ?? "");
  const category = String(formData.get("c") ?? "");
  const token = String(formData.get("t") ?? "");
  if (!workerConfigured() || !verifyUnsubscribe(serverEnv.workerSecret, user, category, token)) {
    redirect("/unsubscribe?error=invalid");
  }
  const { error } = await createWorkerClient().rpc("unsubscribe_email_category", {
    p_worker_secret: serverEnv.workerSecret,
    p_user: user,
    p_category: category as NotificationCategory,
  });
  if (error) redirect("/unsubscribe?error=failed");
  redirect(`/unsubscribe?done=1&c=${encodeURIComponent(category)}`);
}
