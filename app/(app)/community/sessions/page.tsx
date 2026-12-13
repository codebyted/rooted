import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ColumnChart } from "@/components/charts/charts";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getWeekLeader } from "@/lib/data/group";
import { formatDateTime, formatDay, weekStartOf } from "@/lib/dates";
import { SESSION_TYPE_LABEL } from "@/lib/constants";

export const metadata: Metadata = { title: "Group sessions" };

interface GroupAnalytics {
  members: number;
  sessions: { week_start: string; session_type: string; status: string; present: number; recorded: number }[];
}

export default async function SessionsPage() {
  const viewer = await requireMember();
  const group = viewer.group!;
  const supabase = await createClient();
  const weekStart = weekStartOf(viewer.today);
  const [{ data: sessions }, leader, analyticsRes] = await Promise.all([
    supabase
      .from("study_sessions")
      .select("id, week_start, session_type, topic, scripture_reference, status, scheduled_at")
      .eq("group_id", group.id)
      .order("week_start", { ascending: false })
      .limit(40),
    getWeekLeader(supabase, group.id, weekStart),
    supabase.rpc("get_group_analytics", { p_group: group.id }),
  ]);
  const analytics = (analyticsRes.data ?? null) as GroupAnalytics | null;
  const canLead = viewer.isGroupLeader || viewer.isAdmin || leader?.userId === viewer.id;
  const attendance = (analytics?.sessions ?? [])
    .filter((s) => s.session_type === "bible_study" && s.recorded > 0)
    .map((s) => ({ label: formatDay(s.week_start, "d MMM"), detail: `Week of ${formatDay(s.week_start, "d MMMM")}`, value: s.present }));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Sessions"
        description="Weekly Bible studies and prayer meetings, prepared by the week's leader."
        actions={canLead ? <Button asChild><Link href={`/community/prepare?week=${weekStart}`}><Plus className="size-4" aria-hidden="true" />Prepare this week</Link></Button> : undefined}
      />
      {attendance.length > 1 ? (
        <section className="surface p-5" aria-labelledby="attendance-heading">
          <h2 id="attendance-heading" className="mb-4 text-base font-semibold">Bible study attendance</h2>
          <ColumnChart data={attendance} unit="present" caption="Members present at each recorded Bible study" height={200} />
        </section>
      ) : null}
      {!sessions?.length ? (
        <EmptyState icon={CalendarDays} title="No sessions yet" description="This week's leader can prepare the first session with questions and notes for everyone." />
      ) : (
        <ul className="surface divide-y divide-border">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link href={`/community/sessions/${s.id}`} className="flex flex-col gap-1 p-4 hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-4">
                <span className="w-32 shrink-0 text-sm text-muted-foreground">Week of {formatDay(s.week_start, "d MMM")}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{s.topic || SESSION_TYPE_LABEL[s.session_type]}</span>
                  <span className="block text-xs text-muted-foreground">
                    {SESSION_TYPE_LABEL[s.session_type]}
                    {s.scripture_reference ? ` · ${s.scripture_reference}` : ""}
                    {s.scheduled_at ? ` · ${formatDateTime(s.scheduled_at, viewer.timezone)}` : ""}
                  </span>
                </span>
                <Badge variant={s.status === "completed" ? "secondary" : s.status === "cancelled" ? "destructive" : "outline"}>
                  {s.status === "planned" ? "Planned" : s.status === "completed" ? "Completed" : "Cancelled"}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
