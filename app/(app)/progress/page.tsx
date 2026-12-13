import type { Metadata } from "next";
import { Award, BookOpen, Flame, Lock, NotebookPen, Star, Trophy, Users } from "lucide-react";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { UserAvatar } from "@/components/shared/user-avatar";
import { SubNav } from "@/components/shared/sub-nav";
import { NamedIcon } from "@/components/shared/icon";
import { ColumnChart } from "@/components/charts/charts";
import { LeaderboardToggle } from "@/components/progress/leaderboard-toggle";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMyProgress, getSetting } from "@/lib/data/progress";
import { addDaysISO, formatDay, formatShortDate, weekStartOf } from "@/lib/dates";
import { streakMessage } from "@/lib/streaks";
import { POINT_RULE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Progress" };

const PERIODS = { week: "This week", month: "This month", all: "All time" } as const;
type Period = keyof typeof PERIODS;

export default async function ProgressPage({ searchParams }: PageProps<"/progress">) {
  const viewer = await requireMember();
  const params = await searchParams;
  const period: Period = params.period === "month" || params.period === "all" ? params.period : "week";
  const supabase = await createClient();
  const weekStart = weekStartOf(viewer.today);
  const since = addDaysISO(weekStart, -7 * 11);

  const [progress, leaderboardsEnabled, { data: ledger }, { data: achievements }, { data: earned }, studies, plans, journal, sessions] = await Promise.all([
    getMyProgress(supabase),
    getSetting(supabase, "leaderboards_enabled", true),
    supabase.from("points_ledger").select("rule_key, points, activity_date").is("reversed_at", null).gte("activity_date", since),
    supabase.from("achievements").select("key, name, description, icon, threshold, position").order("position"),
    supabase.from("user_achievements").select("achievement_key, awarded_at"),
    supabase.from("bible_study_completions").select("study_id", { count: "exact", head: true }),
    supabase.from("user_reading_plans").select("id", { count: "exact", head: true }).eq("status", "completed"),
    supabase.from("journal_entries").select("id", { count: "exact", head: true }),
    supabase.from("group_attendance").select("session_id", { count: "exact", head: true }).eq("user_id", viewer.id).eq("status", "present"),
  ]);
  const board = leaderboardsEnabled && viewer.group ? (await supabase.rpc("get_group_leaderboard", { p_period: period })).data ?? [] : [];

  const weekly = Array.from({ length: 12 }, (_, i) => {
    const ws = addDaysISO(weekStart, -7 * (11 - i));
    const we = addDaysISO(ws, 6);
    const value = (ledger ?? []).filter((l) => l.activity_date >= ws && l.activity_date <= we).reduce((s, l) => s + l.points, 0);
    return { label: formatDay(ws, "d MMM"), detail: `Week of ${formatDay(ws, "d MMMM")}`, value };
  });
  const last30 = addDaysISO(viewer.today, -29);
  const byRule = new Map<string, number>();
  for (const l of ledger ?? []) if (l.activity_date >= last30) byRule.set(l.rule_key, (byRule.get(l.rule_key) ?? 0) + l.points);
  const ruleRows = [...byRule.entries()].sort((a, b) => b[1] - a[1]);
  const maxRule = Math.max(1, ...ruleRows.map(([, v]) => v));
  const earnedAt = new Map((earned ?? []).map((e) => [e.achievement_key, e.awarded_at]));

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="Your growth" title="Progress" description={streakMessage(progress.streak)} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Participation streak" value={progress.streak} hint="consecutive days" icon={Flame} />
        <StatCard label="Points this week" value={progress.points_week} hint={`${progress.points_today} today`} icon={Star} />
        <StatCard label="Points this month" value={progress.points_month} hint={`${progress.points_total} all time`} icon={Trophy} />
        <StatCard label="Milestones" value={`${progress.achievements}/${achievements?.length ?? 0}`} hint="reached" icon={Award} />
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
            <p className="text-sm text-muted-foreground">Points appear as you read, study, pray, journal and meet with your group.</p>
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Studies completed" value={studies.count ?? 0} icon={BookOpen} />
        <StatCard label="Plans finished" value={plans.count ?? 0} icon={Trophy} />
        <StatCard label="Journal entries" value={journal.count ?? 0} icon={NotebookPen} />
        <StatCard label="Sessions attended" value={sessions.count ?? 0} icon={Users} />
      </div>

      <section aria-labelledby="milestones-heading">
        <SectionHeading title="Milestones" description="Markers along the way. There's no rush." />
        <span id="milestones-heading" className="sr-only">Milestones</span>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(achievements ?? []).map((a) => {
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

      {leaderboardsEnabled && viewer.group ? (
        <section aria-labelledby="board-heading" className="space-y-4">
          <SectionHeading title="Encouragement board" description={`Celebrating faithfulness in ${viewer.group.name}. Members choose whether to appear.`} />
          <span id="board-heading" className="sr-only">Encouragement board</span>
          <LeaderboardToggle optedIn={viewer.leaderboardOptIn} />
          <SubNav
            label="Board period"
            items={(Object.keys(PERIODS) as Period[]).map((p) => ({ href: p === "week" ? "/progress" : `/progress?period=${p}`, label: PERIODS[p], active: period === p }))}
          />
          {board.length === 0 ? (
            <p className="text-sm text-muted-foreground">No one has points yet for this period.</p>
          ) : (
            <ol className="surface divide-y divide-border">
              {board.map((row, i) => (
                <li key={row.user_id} className={cn("flex items-center gap-3 px-4 py-3", row.is_me && "bg-sage-soft/60")}>
                  <span className="w-6 text-center font-heading text-sm font-semibold text-muted-foreground tabular-nums">{i + 1}</span>
                  <UserAvatar name={row.full_name} src={row.avatar_url} className="size-8" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {row.full_name}
                    {row.is_me ? <span className="font-normal text-muted-foreground"> (you{viewer.leaderboardOptIn ? "" : ", only visible to you"})</span> : null}
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{row.points}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}
    </div>
  );
}
