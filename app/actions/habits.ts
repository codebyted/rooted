"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyError, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import { habitSchema } from "@/lib/validation";
import { isISODate } from "@/lib/dates";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Points and streaks are computed by the database; the client only reports a count. */
export async function setHabitProgress(
  habitId: string,
  date: string,
  count: number,
): Promise<ActionResult<{ count: number; completed: boolean }>> {
  return runAction(async () => {
    if (!UUID.test(habitId) || !isISODate(date) || !Number.isInteger(count)) return fail("Invalid request.");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("set_habit_progress", { p_habit: habitId, p_date: date, p_count: count });
    if (error) return fail(friendlyError(error));
    revalidatePath("/habits");
    revalidatePath("/home");
    revalidatePath("/progress");
    return ok(data as { count: number; completed: boolean });
  });
}

export async function createHabit(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = habitSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const supabase = await createClient();
    const { count } = await supabase.from("user_habits").select("id", { count: "exact", head: true });
    if ((count ?? 0) >= 30) return fail("You can track up to 30 habits.");
    const { error } = await supabase.from("user_habits").insert({
      name: v.name,
      description: v.description,
      icon: v.icon,
      daily_target: v.dailyTarget,
      weekly_goal: v.weeklyGoal,
      reminder_time: v.reminderTime || null,
      position: 100 + (count ?? 0),
    });
    if (error) return fail(friendlyError(error));
    revalidatePath("/habits");
    revalidatePath("/home");
    return ok(null, "Habit added.");
  });
}

export async function updateHabit(habitId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(habitId)) return fail("Invalid request.");
    const parsed = habitSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("user_habits")
      .update(
        {
          name: v.name,
          description: v.description,
          icon: v.icon,
          daily_target: v.dailyTarget,
          weekly_goal: v.weeklyGoal,
          reminder_time: v.reminderTime || null,
        },
        { count: "exact" },
      )
      .eq("id", habitId);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("Habit not found.");
    revalidatePath("/habits");
    revalidatePath("/home");
    return ok(null, "Habit updated.");
  });
}

export async function setHabitActive(habitId: string, active: boolean): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(habitId)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.from("user_habits").update({ is_active: active }).eq("id", habitId);
    if (error) return fail(friendlyError(error));
    revalidatePath("/habits");
    revalidatePath("/home");
    return ok(null, active ? "Habit resumed." : "Habit paused. Your history is kept.");
  });
}

/** Only custom habits can be deleted; built-in ones can be paused instead (enforced by RLS). */
export async function deleteHabit(habitId: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(habitId)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error, count } = await supabase.from("user_habits").delete({ count: "exact" }).eq("id", habitId);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("Built-in habits can be paused but not deleted.");
    revalidatePath("/habits");
    revalidatePath("/home");
    return ok(null, "Habit deleted.");
  });
}

export async function moveHabit(habitId: string, direction: "up" | "down"): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(habitId)) return fail("Invalid request.");
    const supabase = await createClient();
    const { data: habits, error } = await supabase.from("user_habits").select("id, position").order("position").order("created_at");
    if (error || !habits) return fail(friendlyError(error));
    const index = habits.findIndex((h) => h.id === habitId);
    const swapWith = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || swapWith < 0 || swapWith >= habits.length) return ok(null);
    const reordered = [...habits];
    [reordered[index], reordered[swapWith]] = [reordered[swapWith], reordered[index]];
    for (const [position, h] of reordered.entries()) {
      if (h.position !== position) {
        const { error: updateError } = await supabase.from("user_habits").update({ position }).eq("id", h.id);
        if (updateError) return fail(friendlyError(updateError));
      }
    }
    revalidatePath("/habits");
    revalidatePath("/home");
    return ok(null);
  });
}
