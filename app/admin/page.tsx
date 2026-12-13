import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, BookOpen, Crown, Flag, LayoutDashboard, Sprout, UserPlus, Users } from "lucide-react";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ColumnChart, TrendChart } from "@/components/charts/charts";
import { createClient } from "@/lib/supabase/server";
import { getAdminAnalytics } from "@/lib/data/admin";
import { formatDay } from "@/lib/dates";
import { plural } from "@/lib/format";

export const metadata: Metadata = { title: "Overview" };

function rate(present: number, recorded: number): string {
  if (!recorded) return "No sessions recorded";
  return `${Math.round((present / recorded) * 100)}% present`;
}

export default async function AdminOverviewPage() {
  const supabase = await createClient();
  const { data: a, error } = await getAdminAnalytics(supabase);

  const weekly = [...a.weekly_engagement]
    .sort((x, y) => x.period.localeCompare(y.period))
    .map((w) => ({ label: formatDay(w.period, "d MMM"), detail: `Week of ${formatDay(w.period, "d MMM yyyy")}`, value: w.active_users }));
  const monthly = [...a.monthly_engagement]
    .sort((x, y) => x.period.localeCompare(y.period))
    .map((m) => ({ label: formatDay(m.period, "MMM"), detail: formatDay(m.period, "MMMM yyyy"), value: m.new_users }));
  const maxMembers = Math.max(1, ...a.group_distribution.map((g) => g.members));
  const leadershipGaps = Math.max(0, a.leadership_this_week.groups - a.leadership_this_week.assigned);

  const alerts = [
    a.open_reports > 0 && {
      href: "/admin/moderation",
      icon: Flag,
      text: `${plural(a.open_reports, "report")} waiting for review`,
    },
    a.unassigned_users > 0 && {
      href: "/admin/groups",
      icon: UserPlus,
      text: `${plural(a.unassigned_users, "member")} without a group`,
    },
    leadershipGaps > 0 && {
      href: "/admin/leadership",
      icon: Crown,
      text: `${plural(leadershipGaps, "group")} without a leader this week`,
    },
  ].filter((x): x is { href: string; icon: typeof Flag; text: string } => Boolean(x));

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Administration" title="Overview" description="How the community is doing. Private journals and private prayers are never included." />

      {error ? (
        <p role="alert" className="surface flex items-center gap-2 p-4 text-sm text-destructive">
          <AlertTriangle className="size-4" aria-hidden="true" />
          We couldn&apos;t load the latest figures. Refresh the page to try again.
        </p>
      ) : null}

      {alerts.length > 0 ? (
        <ul className="grid gap-2 sm:grid-cols-3">
          {alerts.map((alert) => (
            <li key={alert.href}>
              <Link
                href={alert.href}
                className="flex h-full items-center gap-3 rounded-2xl border border-earth/30 bg-earth-soft px-4 py-3 text-sm font-medium transition-colors hover:border-earth/60"
              >
                <alert.icon className="size-4 shrink-0 text-earth" aria-hidden="true" />
                <span className="flex-1">{alert.text}</span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Members" value={a.total_users.toLocaleString()} hint={`${a.onboarded_users} onboarded · ${a.suspended_users} suspended`} icon={Users} />
        <StatCard label="Active this week" value={a.active_users_7d.toLocaleString()} hint={`${a.active_users_30d} in the last 30 days`} icon={Sprout} />
        <StatCard label="Groups" value={a.total_groups} hint={`${a.leadership_this_week.assigned} of ${a.leadership_this_week.groups} have a leader this week`} icon={LayoutDashboard} />
        <StatCard label="Studies completed" value={a.study_completions_30d.toLocaleString()} hint="Last 30 days" icon={BookOpen} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface p-5">
          <SectionHeading title="Weekly active members" description="Members who earned points or checked in a habit, last 12 weeks" />
          {weekly.some((w) => w.value > 0) ? <TrendChart data={weekly} unit="members" caption="Weekly active members over the last 12 weeks" /> : <p className="text-sm text-muted-foreground">No participation recorded in the last 12 weeks yet.</p>}
        </section>
        <section className="surface p-5">
          <SectionHeading title="New members" description="Sign-ups per month, last 6 months" />
          {monthly.length ? <ColumnChart data={monthly} unit="new members" caption="New members per month over the last 6 months" /> : <p className="text-sm text-muted-foreground">No sign-ups yet.</p>}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="surface p-5 lg:col-span-3">
          <SectionHeading
            title="Group sizes"
            description="Active members in each group"
            action={<Link href="/admin/groups" className="text-sm font-medium text-forest hover:underline">Manage</Link>}
          />
          {a.group_distribution.length === 0 ? (
            <p className="text-sm text-muted-foreground">No active groups yet.</p>
          ) : (
            <ul className="space-y-3">
              {a.group_distribution.map((g) => (
                <li key={g.group_id}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                    <Link href={`/admin/groups/${g.group_id}`} className="truncate font-medium hover:underline">{g.name}</Link>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {plural(g.members, "member")}
                      {g.leader_id ? "" : " · no leader"}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted" aria-hidden="true">
                    <div className="h-2 rounded-full bg-forest" style={{ width: `${Math.max(4, (g.members / maxMembers) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface space-y-4 p-5 lg:col-span-2">
          <SectionHeading title="Last 30 days" />
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-3 border-b border-border pb-3">
              <dt className="text-muted-foreground">Bible study attendance</dt>
              <dd className="text-right font-medium tabular-nums">
                {rate(a.attendance_30d.bible_study_present, a.attendance_30d.bible_study_recorded)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-3">
              <dt className="text-muted-foreground">Prayer meeting attendance</dt>
              <dd className="text-right font-medium tabular-nums">
                {rate(a.attendance_30d.prayer_meeting_present, a.attendance_30d.prayer_meeting_recorded)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-3">
              <dt className="text-muted-foreground">Habit check-ins</dt>
              <dd className="text-right font-medium tabular-nums">{a.habit_completions_30d.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-3">
              <dt className="text-muted-foreground">Members building habits</dt>
              <dd className="text-right font-medium tabular-nums">{a.habit_participants_30d.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Open reports</dt>
              <dd className="text-right font-medium tabular-nums">{a.open_reports}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="surface p-5">
        <SectionHeading
          title="Reading plans"
          description="Enrolments and completions"
          action={<Link href="/admin/content?tab=plans" className="text-sm font-medium text-forest hover:underline">Manage</Link>}
        />
        {a.reading_plans.length === 0 ? (
          <p className="text-sm text-muted-foreground">No reading plans yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-md text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="py-2 font-medium">Plan</th>
                  <th scope="col" className="py-2 text-right font-medium">Enrolled</th>
                  <th scope="col" className="py-2 text-right font-medium">Completed</th>
                  <th scope="col" className="py-2 text-right font-medium">Completion</th>
                </tr>
              </thead>
              <tbody>
                {a.reading_plans.map((p) => (
                  <tr key={p.plan_id} className="border-b border-border/60 last:border-0">
                    <td className="py-2.5 font-medium">{p.title}</td>
                    <td className="py-2.5 text-right tabular-nums">{p.enrolled}</td>
                    <td className="py-2.5 text-right tabular-nums">{p.completed}</td>
                    <td className="py-2.5 text-right text-muted-foreground tabular-nums">
                      {p.enrolled ? `${Math.round((p.completed / p.enrolled) * 100)}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
