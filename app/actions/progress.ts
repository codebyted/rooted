"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyError, ok, runAction, type ActionResult } from "@/lib/actions";

export async function setLeaderboardOptIn(optIn: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const uid = data?.claims?.sub;
    if (!uid) return fail("Please sign in again.");
    const { error } = await supabase.from("user_preferences").update({ leaderboard_opt_in: Boolean(optIn) }).eq("user_id", uid);
    if (error) return fail(friendlyError(error));
    revalidatePath("/progress");
    return ok(null, optIn ? "You'll appear on your group's board." : "You've been removed from the board.");
  });
}

export async function markNotificationRead(id: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
    if (error) return fail(friendlyError(error));
    revalidatePath("/notifications");
    return ok(null);
  });
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  return runAction(async () => {
    const supabase = await createClient();
    const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    if (error) return fail(friendlyError(error));
    revalidatePath("/notifications");
    return ok(null, "All caught up.");
  });
}

export async function deleteNotification(id: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    if (error) return fail(friendlyError(error));
    revalidatePath("/notifications");
    return ok(null);
  });
}

export async function clearReadNotifications(): Promise<ActionResult> {
  return runAction(async () => {
    const supabase = await createClient();
    const { error } = await supabase.from("notifications").delete().not("read_at", "is", null);
    if (error) return fail(friendlyError(error));
    revalidatePath("/notifications");
    return ok(null, "Cleared read notifications.");
  });
}
