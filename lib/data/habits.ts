import "server-only";
import type { ServerClient } from "@/lib/supabase/server";

export interface HabitWithHistory {
  id: string;
  definitionKey: string | null;
  name: string;
  description: string;
  icon: string;
  dailyTarget: number;
  weeklyGoal: number;
  reminderTime: string | null;
  position: number;
  isActive: boolean;
  /** count per ISO date within the requested window */
  counts: Record<string, number>;
}

export async function getHabits(
  supabase: ServerClient,
  userId: string,
  from: string,
  to: string,
  options: { includeInactive?: boolean } = {},
): Promise<HabitWithHistory[]> {
  let habitsQuery = supabase
    .from("user_habits")
    .select("id, definition_key, name, description, icon, daily_target, weekly_goal, reminder_time, position, is_active")
    .eq("user_id", userId)
    .order("position")
    .order("created_at");
  if (!options.includeInactive) habitsQuery = habitsQuery.eq("is_active", true);

  const [{ data: habits }, { data: completions }] = await Promise.all([
    habitsQuery,
    supabase
      .from("habit_completions")
      .select("user_habit_id, completed_on, count")
      .eq("user_id", userId)
      .gte("completed_on", from)
      .lte("completed_on", to),
  ]);

  const byHabit = new Map<string, Record<string, number>>();
  for (const c of completions ?? []) {
    const counts = byHabit.get(c.user_habit_id) ?? {};
    counts[c.completed_on] = c.count;
    byHabit.set(c.user_habit_id, counts);
  }

  return (habits ?? []).map((h) => ({
    id: h.id,
    definitionKey: h.definition_key,
    name: h.name,
    description: h.description,
    icon: h.icon,
    dailyTarget: h.daily_target,
    weeklyGoal: h.weekly_goal,
    reminderTime: h.reminder_time,
    position: h.position,
    isActive: h.is_active,
    counts: byHabit.get(h.id) ?? {},
  }));
}
