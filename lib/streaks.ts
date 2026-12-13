import { addDaysISO, type ISODate } from "@/lib/dates";

/**
 * Consecutive days with activity ending today. If today has no activity yet the
 * streak still counts through yesterday, so a streak is never "lost" before the
 * day is over.
 */
export function currentStreak(activeDates: Iterable<ISODate>, today: ISODate): number {
  const days = new Set(activeDates);
  let cursor = days.has(today) ? today : addDaysISO(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export function longestStreak(activeDates: Iterable<ISODate>): number {
  const sorted = [...new Set(activeDates)].sort();
  let best = 0;
  let run = 0;
  let previous: ISODate | null = null;
  for (const day of sorted) {
    run = previous !== null && addDaysISO(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

/** Share of `possible` days that were completed, as a whole percentage (0–100). */
export function completionRate(completed: number, possible: number): number {
  if (possible <= 0) return 0;
  return Math.round((Math.min(completed, possible) / possible) * 100);
}

/** Completed days in a Monday-start week, plus whether the weekly goal is met. */
export function weekProgress(activeDates: Iterable<ISODate>, weekStart: ISODate, weeklyGoal: number) {
  const days = new Set(activeDates);
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));
  const done = week.filter((d) => days.has(d)).length;
  return { days: week.map((d) => ({ date: d, done: days.has(d) })), done, goalMet: done >= weeklyGoal };
}

/** Gentle, guilt-free encouragement for a streak value. */
export function streakMessage(streak: number): string {
  if (streak === 0) return "Every day is a fresh start. Begin whenever you're ready.";
  if (streak === 1) return "A faithful first step. Come back tomorrow to keep growing.";
  if (streak < 7) return `${streak} days of steady growth. Keep walking with Him.`;
  if (streak < 30) return `${streak} days rooted in rhythm. Beautiful consistency.`;
  return `${streak} days. Like a tree planted by streams of water.`;
}
