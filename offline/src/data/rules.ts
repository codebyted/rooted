// Points, streaks and milestones, computed on the device with the same rules as the
// website's database (supabase/migrations: award_points, participation_streak,
// check_achievements): at most one award per rule per day, reversals keep history.
import { toast } from "sonner";
import { getAll, newId, put } from "@offline/db/idb";
import type { HabitCompletion, JournalEntry, PlanEnrollment, PointEntry, StudyCompletion, UserAchievement } from "@offline/db/types";
import { getReference } from "@offline/data/content";
import { addDaysISO, monthStartOf, todayIn, weekStartOf } from "@/lib/dates";
import { getViewer } from "@offline/data/profile";

const active = (entries: PointEntry[]) => entries.filter((e) => !e.reversedAt);

/** Awards a rule's points for a day once. Returns the points awarded (0 if already awarded). */
export async function awardPoints(rule: string, date: string, sourceType: string, sourceId: string | null): Promise<number> {
  const { pointRules } = await getReference();
  const definition = pointRules.find((r) => r.key === rule && r.is_active);
  if (!definition || definition.points === 0) return 0;
  const ledger = await getAll<PointEntry>("points");
  if (active(ledger).some((e) => e.rule === rule && e.date === date)) return 0;
  await put<PointEntry>("points", {
    id: newId(),
    rule,
    points: definition.points,
    date,
    sourceType,
    sourceId,
    createdAt: new Date().toISOString(),
    reversedAt: null,
  });
  await checkAchievements();
  return definition.points;
}

/** Reverses an award only if it came from the same source. */
export async function reversePoints(rule: string, date: string, sourceType: string, sourceId: string | null): Promise<void> {
  const ledger = await getAll<PointEntry>("points");
  const entry = active(ledger).find((e) => e.rule === rule && e.date === date && e.sourceType === sourceType && e.sourceId === sourceId);
  if (entry) await put<PointEntry>("points", { ...entry, reversedAt: new Date().toISOString() });
}

/** Consecutive days with any activity, ending today or yesterday. */
export function participationStreak(activityDates: Iterable<string>, today: string): number {
  const days = new Set(activityDates);
  let day = days.has(today) ? today : addDaysISO(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak++;
    day = addDaysISO(day, -1);
  }
  return streak;
}

async function activityDates(): Promise<string[]> {
  const [ledger, completions] = await Promise.all([getAll<PointEntry>("points"), getAll<HabitCompletion>("habitCompletions")]);
  return [...active(ledger).map((e) => e.date), ...completions.map((c) => c.date)];
}

/** Awards any milestone now reached, and says so. */
export async function checkAchievements(): Promise<void> {
  const viewer = await getViewer();
  const [{ achievements }, earned, completions, ledger, journal, plans, dates] = await Promise.all([
    getReference(),
    getAll<UserAchievement>("achievements"),
    getAll<StudyCompletion>("studyCompletions"),
    getAll<PointEntry>("points"),
    getAll<JournalEntry>("journal"),
    getAll<PlanEnrollment>("planEnrollments"),
    activityDates(),
  ]);
  const have = new Set(earned.map((e) => e.id));
  const values: Record<string, number> = {
    study_completions: completions.length,
    participation_streak: participationStreak(dates, viewer.today),
    journal_days: new Set(journal.map((j) => todayIn(viewer.timezone, new Date(j.createdAt)))).size,
    memorization_days: active(ledger).filter((e) => e.rule === "memorization").length,
    group_study_attendance: 0,
    plan_completions: plans.filter((p) => p.status === "completed").length,
  };
  const reached = achievements
    .filter((a) => !have.has(a.key) && (values[a.criteria] ?? 0) >= a.threshold)
    .sort((a, b) => a.position - b.position);
  if (reached.length === 0) return;
  const now = new Date().toISOString();
  await put<UserAchievement>("achievements", ...reached.map((a) => ({ id: a.key, awardedAt: now })));
  for (const a of reached) toast.success(`Milestone reached: ${a.name}`, { description: a.description });
}

export interface MyProgress {
  today: string;
  streak: number;
  points_today: number;
  points_week: number;
  points_month: number;
  points_total: number;
  achievements: number;
}

export async function getMyProgress(): Promise<MyProgress> {
  const viewer = await getViewer();
  const [ledger, earned, dates] = await Promise.all([getAll<PointEntry>("points"), getAll<UserAchievement>("achievements"), activityDates()]);
  const entries = active(ledger);
  const sum = (from: string) => entries.filter((e) => e.date >= from && e.date <= viewer.today).reduce((s, e) => s + e.points, 0);
  return {
    today: viewer.today,
    streak: participationStreak(dates, viewer.today),
    points_today: sum(viewer.today),
    points_week: sum(weekStartOf(viewer.today)),
    points_month: sum(monthStartOf(viewer.today)),
    points_total: entries.reduce((s, e) => s + e.points, 0),
    achievements: earned.length,
  };
}
