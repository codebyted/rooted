import { Award, BookOpen, Flame, Lock, NotebookPen, Star, Trophy } from "lucide-react";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { NamedIcon } from "@/components/shared/icon";
import { ColumnChart } from "@/components/charts/charts";
import { addDaysISO, formatDay, formatShortDate, weekStartOf } from "@/lib/dates";
import { streakMessage } from "@/lib/streaks";
import { POINT_RULE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { getAll } from "@offline/db/idb";
import type { JournalEntry, PlanEnrollment, PointEntry, StudyCompletion, UserAchievement } from "@offline/db/types";
import { useLive } from "@offline/data/live";
import { getViewer } from "@offline/data/profile";
import { getReference } from "@offline/data/content";
import { getMyProgress } from "@offline/data/rules";
import { useTitle } from "@offline/ui/title";

async function load() {
  const viewer = await getViewer();
  const [progress, ledger, reference, earned, studies, plans, journal] = await Promise.all([
    getMyProgress(),
    getAll<PointEntry>("points"),
    getReference(),
    getAll<UserAchievement>("achievements"),
    getAll<StudyCompletion>("studyCompletions"),
    getAll<PlanEnrollment>("planEnrollments"),
    getAll<JournalEntry>("journal"),
  ]);
  return {
    today: viewer.today,
    progress,
    ledger: ledger.filter((l) => !l.reversedAt),
    // Group gatherings need a group, so that milestone waits for sync.
    achievements: reference.achievements.filter((a) => a.criteria !== "group_study_attendance").sort((a, b) => a.position - b.position),
    earnedAt: new Map(earned.map((e) => [e.id, e.awardedAt])),
    studies: studies.length,
    plans: plans.filter((p) => p.status === "completed").length,
    journal: journal.length,
  };
}

export default function ProgressPage() {
  useTitle("Progress");
  const data = useLive(load, []);
  if (!data) return <PageSkeleton />;
  const { today, progress, ledger, achievements, earnedAt } = data;
  const weekStart = weekStartOf(today);

  const weekly = Array.from({ length: 12 }, (_, i) => {
    const ws = addDaysISO(weekStart, -7 * (11 - i));
    const we = addDaysISO(ws, 6);
    const value = ledger.filter((l) => l.date >= ws && l.date <= we).reduce((s, l) => s + l.points, 0);
    return { label: formatDay(ws, "d MMM"), detail: `Week of ${formatDay(ws, "d MMMM")}`, value };
  });
  const last30 = addDaysISO(today, -29);
  const byRule = new Map<string, number>();
  for (const l of ledger) if (l.date >= last30) byRule.set(l.rule, (byRule.get(l.rule) ?? 0) + l.points);
  const ruleRows = [...byRule.entries()].sort((a, b) => b[1] - a[1]);
  const maxRule = Math.max(1, ...ruleRows.map(([, v]) => v));

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="Your growth" title="Progress" description={streakMessage(progress.streak)} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Participation streak" value={progress.streak} hint="consecutive days" icon={Flame} />
        <StatCard label="Points this week" value={progress.points_week} hint={`${progress.points_today} today`} icon={Star} />
        <StatCard label="Points this month" value={progress.points_month} hint={`${progress.points_total} all time`} icon={Trophy} />
        <StatCard label="Milestones" value={`${achievements.filter((a) => earnedAt.has(a.key)).length}/${achievements.length}`} hint="reached" icon={Award} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="surface p-5" aria-labelledby="weekly-heading">
          <h2 id="weekly-heading" className="mb-4 text-base font-semibold">Participation points per week</h2>
          {weekly.some((w) => w.value > 0) ? (
            <ColumnChart data={weekly} unit="points" caption="Participation points earned per week for the last 12 weeks" />
          ) : (
            <p className="text-sm text-muted-foreground">Your weekly points will build up here as you take part. There&apos;s no rush.</p>
          )}
        </section>
        <section className="surface p-5" aria-labelledby="activity-heading">
          <h2 id="activity-heading" className="mb-4 text-base font-semibold">Last 30 days by activity</h2>
          {ruleRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Points appear as you read, study, pray and journal.</p>
          ) : (
            <ul className="space-y-3">
              {ruleRows.map(([rule, pts]) => (
                <li key={rule}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{POINT_RULE_LABELS[rule] ?? rule}</span>
                    <span className="font-medium tabular-nums">{pts}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted" aria-hidden="true">
                    <div className="h-2 rounded-full bg-forest" style={{ width: `${(pts / maxRule) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Studies completed" value={data.studies} icon={BookOpen} />
        <StatCard label="Plans finished" value={data.plans} icon={Trophy} />
        <StatCard label="Journal entries" value={data.journal} icon={NotebookPen} />
      </div>

      <section aria-labelledby="milestones-heading">
        <SectionHeading title="Milestones" description="Markers along the way. There's no rush." />
        <span id="milestones-heading" className="sr-only">Milestones</span>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((a) => {
            const when = earnedAt.get(a.key);
            return (
              <li key={a.key} className={cn("surface flex gap-3 p-4", !when && "bg-card/60")}>
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", when ? "bg-earth text-ivory" : "bg-muted text-muted-foreground")}>
                  {when ? <NamedIcon name={a.icon} className="size-5" /> : <Lock className="size-4" aria-hidden="true" />}
                </span>
                <div className="min-w-0">
                  <p className={cn("font-medium", !when && "text-muted-foreground")}>{a.name}</p>
                  <p className="text-xs text-muted-foreground">{a.description}</p>
                  {when ? <p className="mt-1 text-xs font-medium text-earth">Reached {formatShortDate(when)}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
