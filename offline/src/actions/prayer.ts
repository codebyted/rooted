// Offline versions of app/actions/prayer.ts. Requests are private to this phone until
// sync arrives; sharing with a group, praying with others and encouragements need it.
import { fail, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import { answeredPrayerSchema, prayerSchema } from "@/lib/validation";
import { get, newId, put, remove } from "@offline/db/idb";
import type { Prayer } from "@offline/db/types";
import { refreshAll } from "@offline/data/live";

const GROUP_LATER = "Sharing with a group arrives with sync. For now your requests stay on this phone.";

export async function createPrayerRequest(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = prayerSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    if (v.visibility === "group") return fail(GROUP_LATER);
    const now = new Date().toISOString();
    await put<Prayer>("prayers", {
      id: newId(),
      title: v.title,
      details: v.details,
      category: v.category,
      status: "active",
      remind: v.remind,
      answeredAt: null,
      answerReflection: "",
      createdAt: now,
      updatedAt: now,
    });
    await refreshAll();
    return ok(null, "Prayer request saved privately.");
  });
}

export async function updatePrayerRequest(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = prayerSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    if (v.visibility === "group") return fail(GROUP_LATER);
    const prayer = await get<Prayer>("prayers", id);
    if (!prayer) return fail("Prayer request not found.");
    await put<Prayer>("prayers", { ...prayer, title: v.title, details: v.details, category: v.category, remind: v.remind, updatedAt: new Date().toISOString() });
    await refreshAll();
    return ok(null, "Prayer request updated.");
  });
}

export async function markPrayerAnswered(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = answeredPrayerSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const prayer = await get<Prayer>("prayers", id);
    if (!prayer) return fail("Prayer request not found.");
    const now = new Date().toISOString();
    await put<Prayer>("prayers", { ...prayer, status: "answered", answerReflection: parsed.data.reflection, remind: false, answeredAt: now, updatedAt: now });
    await refreshAll();
    return ok(null, "Praise God! Marked as answered.");
  });
}

export async function setPrayerStatus(id: string, status: "active" | "archived"): Promise<ActionResult> {
  return runAction(async () => {
    if (!["active", "archived"].includes(status)) return fail("Invalid request.");
    const prayer = await get<Prayer>("prayers", id);
    if (!prayer) return fail("Prayer request not found.");
    await put<Prayer>("prayers", { ...prayer, status, updatedAt: new Date().toISOString() });
    await refreshAll();
    return ok(null, status === "archived" ? "Archived." : "Moved back to active prayers.");
  });
}

export async function deletePrayerRequest(id: string): Promise<ActionResult> {
  return runAction(async () => {
    await remove("prayers", id);
    await refreshAll();
    return ok(null, "Prayer request deleted.");
  });
}

export async function togglePraying(_id: string): Promise<ActionResult<{ praying: boolean }>> {
  return fail(GROUP_LATER);
}

export async function addEncouragement(_id: string, _input: unknown): Promise<ActionResult> {
  return fail(GROUP_LATER);
}

export async function deleteEncouragement(_id: string): Promise<ActionResult> {
  return fail(GROUP_LATER);
}
