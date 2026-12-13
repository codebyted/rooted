// Reads that several pages share.
import type { HabitWithHistory } from "@/lib/data/habits";
import { getAll } from "@offline/db/idb";
import type { Habit, HabitCompletion, PlanEnrollment, PlanProgress, StudyCompletion } from "@offline/db/types";
import { getPlans } from "@offline/data/content";

export async function getHabits(from: string, to: string, options: { includeInactive?: boolean } = {}): Promise<HabitWithHistory[]> {
  const [habits, completions] = await Promise.all([getAll<Habit>("habits"), getAll<HabitCompletion>("habitCompletions")]);
  const byHabit = new Map<string, Record<string, number>>();
  for (const c of completions) {
    if (c.date < from || c.date > to) continue;
    const counts = byHabit.get(c.habitId) ?? {};
    counts[c.date] = c.count;
    byHabit.set(c.habitId, counts);
  }
  return habits
    .filter((h) => options.includeInactive || h.isActive)
    .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
    .map((h) => ({
      id: h.id,
      definitionKey: h.definitionKey,
      name: h.name,
      description: h.description,
      icon: h.icon,
      dailyTarget: h.dailyTarget,
      weeklyGoal: h.weeklyGoal,
      reminderTime: h.reminderTime,
      position: h.position,
      isActive: h.isActive,
      counts: byHabit.get(h.id) ?? {},
    }));
}

export async function getStudyCompletions(): Promise<Map<string, string>> {
  const rows = await getAll<StudyCompletion>("studyCompletions");
  return new Map(rows.map((r) => [r.id, r.completedAt]));
}

export interface PlanSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  status: PlanEnrollment["status"] | null;
  startedAt: string | null;
  done: number;
  total: number;
  nextTitle: string | null;
}

export async function getPlanSummaries(): Promise<PlanSummary[]> {
  const [plans, enrollments, progress] = await Promise.all([getPlans(), getAll<PlanEnrollment>("planEnrollments"), getAll<PlanProgress>("planProgress")]);
  const doneIds = new Set(progress.map((p) => p.id));
  const byPlan = new Map(enrollments.map((e) => [e.id, e]));
  return plans.map((plan) => {
    const done = plan.days.filter((d) => doneIds.has(d.id));
    const next = plan.days.find((d) => !doneIds.has(d.id));
    const enrollment = byPlan.get(plan.id);
    return {
      id: plan.id,
      slug: plan.slug,
      title: plan.title,
      summary: plan.summary,
      category: plan.category,
      status: enrollment?.status ?? null,
      startedAt: enrollment?.startedAt ?? null,
      done: done.length,
      total: plan.days.length,
      nextTitle: next ? `Day ${next.day_number}: ${next.title}` : null,
    };
  });
}
