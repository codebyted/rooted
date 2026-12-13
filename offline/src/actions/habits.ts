// Offline versions of app/actions/habits.ts: same exports and results, stored on the device.
import { fail, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import { habitSchema } from "@/lib/validation";
import { addDaysISO, isISODate } from "@/lib/dates";
import { get, getAll, newId, put, remove } from "@offline/db/idb";
import type { Habit, HabitCompletion } from "@offline/db/types";
import { getReference } from "@offline/data/content";
import { awardPoints, checkAchievements, reversePoints } from "@offline/data/rules";
import { today } from "@offline/data/profile";
import { refreshAll } from "@offline/data/live";

export async function setHabitProgress(
  habitId: string,
  date: string,
  count: number,
): Promise<ActionResult<{ count: number; completed: boolean }>> {
  return runAction(async () => {
    if (!isISODate(date) || !Number.isInteger(count)) return fail("Invalid request.");
    const habit = await get<Habit>("habits", habitId);
    if (!habit) return fail("Habit not found");
    if (!habit.isActive) return fail("This habit is paused");
    const now = await today();
    if (date > now || date < addDaysISO(now, -6)) return fail("Habits can be updated for today and the previous six days");
    const value = Math.max(0, Math.min(count, 20));
    const id = `${habitId}:${date}`;
    if (value === 0) await remove("habitCompletions", id);
    else await put<HabitCompletion>("habitCompletions", { id, habitId, date, count: value });

    const { habitDefinitions } = await getReference();
    const rule = habitDefinitions.find((d) => d.key === habit.definitionKey)?.point_rule_key ?? null;
    if (rule) {
      if (value >= habit.dailyTarget) await awardPoints(rule, date, "habit", habitId);
      else await reversePoints(rule, date, "habit", habitId);
    }
    if (value > 0) await checkAchievements();
    await refreshAll();
    return ok({ count: value, completed: value >= habit.dailyTarget });
  });
}

function fields(input: { name: string; description: string; icon: string; dailyTarget: number; weeklyGoal: number; reminderTime: string }) {
  return {
    name: input.name,
    description: input.description,
    icon: input.icon,
    dailyTarget: input.dailyTarget,
    weeklyGoal: input.weeklyGoal,
    reminderTime: input.reminderTime || null,
  };
}

export async function createHabit(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = habitSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const habits = await getAll<Habit>("habits");
    if (habits.length >= 30) return fail("You can track up to 30 habits.");
    const now = new Date().toISOString();
    await put<Habit>("habits", {
      id: newId(),
      definitionKey: null,
      ...fields(parsed.data),
      position: 100 + habits.length,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    await refreshAll();
    return ok(null, "Habit added.");
  });
}

export async function updateHabit(habitId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = habitSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const habit = await get<Habit>("habits", habitId);
    if (!habit) return fail("Habit not found.");
    await put<Habit>("habits", { ...habit, ...fields(parsed.data), updatedAt: new Date().toISOString() });
    await refreshAll();
    return ok(null, "Habit updated.");
  });
}

export async function setHabitActive(habitId: string, active: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const habit = await get<Habit>("habits", habitId);
    if (!habit) return fail("Habit not found.");
    await put<Habit>("habits", { ...habit, isActive: active, updatedAt: new Date().toISOString() });
    await refreshAll();
    return ok(null, active ? "Habit resumed." : "Habit paused. Your history is kept.");
  });
}

/** Only custom habits can be deleted; built-in ones can be paused instead. */
export async function deleteHabit(habitId: string): Promise<ActionResult> {
  return runAction(async () => {
    const habit = await get<Habit>("habits", habitId);
    if (!habit || habit.definitionKey) return fail("Built-in habits can be paused but not deleted.");
    const completions = await getAll<HabitCompletion>("habitCompletions");
    await remove("habitCompletions", ...completions.filter((c) => c.habitId === habitId).map((c) => c.id));
    await remove("habits", habitId);
    await refreshAll();
    return ok(null, "Habit deleted.");
  });
}

export async function moveHabit(habitId: string, direction: "up" | "down"): Promise<ActionResult> {
  return runAction(async () => {
    const habits = (await getAll<Habit>("habits")).sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));
    const index = habits.findIndex((h) => h.id === habitId);
    const swapWith = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || swapWith < 0 || swapWith >= habits.length) return ok(null);
    [habits[index], habits[swapWith]] = [habits[swapWith], habits[index]];
    await put<Habit>("habits", ...habits.map((h, position) => ({ ...h, position })));
    await refreshAll();
    return ok(null);
  });
}
