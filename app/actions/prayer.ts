"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyError, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import { answeredPrayerSchema, encouragementSchema, prayerSchema } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refresh() {
  revalidatePath("/prayer");
  revalidatePath("/home");
}

/** Group requests get their group from a database trigger; private ones are owner-only under RLS. */
export async function createPrayerRequest(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = prayerSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const supabase = await createClient();
    const { error } = await supabase
      .from("prayer_requests")
      .insert({ title: v.title, details: v.details, category: v.category, visibility: v.visibility, remind: v.remind });
    if (error) return fail(friendlyError(error));
    refresh();
    return ok(null, v.visibility === "group" ? "Shared with your group." : "Prayer request saved privately.");
  });
}

export async function updatePrayerRequest(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const parsed = prayerSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("prayer_requests")
      .update({ title: v.title, details: v.details, category: v.category, visibility: v.visibility, remind: v.remind }, { count: "exact" })
      .eq("id", id);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("Prayer request not found.");
    refresh();
    return ok(null, "Prayer request updated.");
  });
}

export async function markPrayerAnswered(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const parsed = answeredPrayerSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("prayer_requests")
      .update({ status: "answered", answer_reflection: parsed.data.reflection, remind: false }, { count: "exact" })
      .eq("id", id);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("Prayer request not found.");
    refresh();
    return ok(null, "Praise God! Marked as answered.");
  });
}

export async function setPrayerStatus(id: string, status: "active" | "archived"): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id) || !["active", "archived"].includes(status)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error, count } = await supabase.from("prayer_requests").update({ status }, { count: "exact" }).eq("id", id);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("Prayer request not found.");
    refresh();
    return ok(null, status === "archived" ? "Archived." : "Moved back to active prayers.");
  });
}

export async function deletePrayerRequest(id: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error, count } = await supabase.from("prayer_requests").delete({ count: "exact" }).eq("id", id);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("You can only delete your own requests.");
    refresh();
    return ok(null, "Prayer request deleted.");
  });
}

export async function togglePraying(id: string): Promise<ActionResult<{ praying: boolean }>> {
  return runAction<{ praying: boolean }>(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("toggle_prayer_support", { p_request: id });
    if (error) return fail(friendlyError(error));
    refresh();
    return ok({ praying: Boolean(data) });
  });
}

export async function addEncouragement(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const parsed = encouragementSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await createClient();
    const { error } = await supabase
      .from("prayer_interactions")
      .insert({ request_id: id, kind: "encouragement", message: parsed.data.message });
    if (error) return fail(friendlyError(error));
    refresh();
    return ok(null, "Encouragement sent.");
  });
}

export async function deleteEncouragement(id: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.from("prayer_interactions").delete().eq("id", id).eq("kind", "encouragement");
    if (error) return fail(friendlyError(error));
    refresh();
    return ok(null, "Encouragement removed.");
  });
}
