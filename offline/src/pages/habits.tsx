import { CalendarCheck, Flame, Plus, Sprout, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { HabitTodayList } from "@/components/habits/habit-today-list";
import { HabitWeekGrid } from "@/components/habits/habit-week-grid";
import { HabitFormDialog } from "@/components/habits/habit-form-dialog";
import { HabitManageList } from "@/components/habits/habit-manage-list";
import { ColumnChart } from "@/components/charts/charts";
import { ActivityHeatmap } from "@/components/charts/heatmap";
import { addDaysISO, dateRange, formatDay, lastNDays, monthStartOf, weekStartOf } from "@/lib/dates";
import { completionRate, currentStreak, longestStreak, weekProgress } from "@/lib/streaks";
import type { HabitWithHistory } from "@/lib/data/habits";
import { useLive } from "@offline/data/live";
import { getViewer } from "@offline/data/profile";
import { getHabits } from "@offline/data/queries";
import { useTitle } from "@offline/ui/title";

const WINDOW_DAYS = 84;

export default function HabitsPage() {
  useTitle("Habits");
  const data = useLive(async () => {
    const { today } = await getViewer();
    const from = addDaysISO(weekStartOf(today), -7 * 11);
    return { today, from, allHabits: await getHabits(from, today, { includeInactive: true }) };
  }, []);
  if (!data) return <PageSkeleton />;
  const { today, from, allHabits } = data;
  const habits = allHabits.filter((h) => h.isActive);

  const completedDates = (h: HabitWithHistory) => Object.entries(h.counts).filter(([, c]) => c >= h.dailyTarget).map(([d]) => d);
  const todayHabits = habits.map((h) => ({
    id: h.id,
    name: h.name,
    icon: h.icon,
    dailyTarget: h.dailyTarget,
    count: h.counts[today] ?? 0,
    streak: currentStreak(completedDates(h), today),
  }));

  const intensity: Record<string, number> = {};
  for (const day of dateRange(from, today)) {
    if (habits.length === 0) break;
    const done = habits.filter((h) => (h.counts[day] ?? 0) >= h.dailyTarget).length;
    if (done > 0) intensity[day] = done / habits.length;
  }
  const anyActivity = Object.keys(intensity);
  const last30 = lastNDays(today, 30);
  const possible30 = habits.length * 30;
  const done30 = habits.reduce((sum, h) => sum + last30.filter((d) => (h.counts[d] ?? 0) >= h.dailyTarget).length, 0);
  const monthDays = dateRange(monthStartOf(today), today);
  const activeDaysThisMonth = monthDays.filter((d) => intensity[d]).length;
  const weekStart = weekStartOf(today);
  const weeklyGoalsMet = habits.filter((h) => weekProgress(completedDates(h), weekStart, h.weeklyGoal).goalMet).length;
  const weeklyChart = Array.from({ length: 8 }, (_, i) => {
    const ws = addDaysISO(weekStart, -7 * (7 - i));
    const days = dateRange(ws, addDaysISO(ws, 6)).filter((d) => d <= today);
    const value = habits.reduce((sum, h) => sum + days.filter((d) => (h.counts[d] ?? 0) >= h.dailyTarget).length, 0);
    return { label: formatDay(ws, "d MMM"), detail: `Week of ${formatDay(ws, "d MMMM")}`, value };
  });

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Spiritual rhythms"
        title="Habits"
        description="Small, faithful steps. Mark what you've done; there's no penalty for a quiet day."
        actions={
          <HabitFormDialog
            trigger={
              <Button>
                <Plus className="size-4" aria-hidden="true" />
                New habit
              </Button>
            }
          />
        }
      />

      <section aria-labelledby="today-heading">
        <SectionHeading title="Today" description={formatDay(today, "EEEE d MMMM")} />
        <span id="today-heading" className="sr-only">Today</span>
        <HabitTodayList habits={todayHabits} date={today} />
      </section>

      {habits.length > 0 ? (
        <>
          <section aria-labelledby="week-heading">
            <SectionHeading title="The last seven days" description="Missed marking a day? You can fill it in for up to six days." />
            <span id="week-heading" className="sr-only">The last seven days</span>
            <HabitWeekGrid habits={habits} days={lastNDays(today, 7)} today={today} />
          </section>

          <section aria-label="Insights" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Current streak" value={currentStreak(anyActivity, today)} hint={`Longest: ${longestStreak(anyActivity)} days`} icon={Flame} />
            <StatCard label="Active days this month" value={activeDaysThisMonth} hint={`of ${monthDays.length} so far`} icon={CalendarCheck} />
            <StatCard label="30-day completion" value={`${completionRate(done30, possible30)}%`} hint={`${done30} habit-days`} icon={Sprout} />
            <StatCard label="Weekly goals met" value={`${weeklyGoalsMet}/${habits.length}`} hint="this week so far" icon={Target} />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="surface p-5" aria-labelledby="calendar-heading">
              <h2 id="calendar-heading" className="mb-4 text-base font-semibold">Last 12 weeks</h2>
              <ActivityHeatmap values={intensity} today={today} weeks={12} label="Share of habits completed each day over the last 12 weeks" />
            </section>
            <section className="surface p-5" aria-labelledby="chart-heading">
              <h2 id="chart-heading" className="mb-4 text-base font-semibold">Habit check-ins per week</h2>
              <ColumnChart data={weeklyChart} unit="check-ins" caption="Completed habit check-ins per week for the last eight weeks" />
            </section>
          </div>
        </>
      ) : null}

      <section aria-labelledby="manage-heading">
        <SectionHeading title="Your habits" description="Reorder, edit, pause or remove. Built-in habits can be paused." />
        <span id="manage-heading" className="sr-only">Your habits</span>
        {allHabits.length > 0 ? (
          <HabitManageList habits={allHabits} />
        ) : (
          <EmptyState icon={Sprout} title="No habits yet" description="Add a habit to start building a gentle daily rhythm." />
        )}
      </section>
      <p className="text-xs text-muted-foreground">Showing {WINDOW_DAYS / 7} weeks of history.</p>
    </div>
  );
}
