import type { Metadata } from "next";
import { Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { LeadershipInvite } from "@/components/community/leadership-invite";
import { LeadershipAvailability } from "@/components/community/leadership-availability";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getProfilesMap } from "@/lib/data/group";
import { addDaysISO, formatDay, weekStartOf } from "@/lib/dates";
import { LEADERSHIP_STATUS_LABEL } from "@/lib/constants";

export const metadata: Metadata = { title: "Weekly leadership" };

const METHOD_LABEL: Record<string, string> = { rotation: "Rotation", override: "Assigned by an administrator", replacement: "Replacement" };

export default async function LeadershipPage() {
  const viewer = await requireMember();
  const group = viewer.group!;
  const supabase = await createClient();
  const thisWeek = weekStartOf(viewer.today);
  const nextWeek = addDaysISO(thisWeek, 7);

  const [{ data: assignments }, { data: eligibility }] = await Promise.all([
    supabase
      .from("leadership_assignments")
      .select("id, user_id, week_start, status, method, response_reason, created_at")
      .eq("group_id", group.id)
      .order("week_start", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(60),
    supabase.from("leadership_eligibility").select("opted_out, unavailable_until, admin_excluded").eq("user_id", viewer.id).maybeSingle(),
  ]);
  const profiles = await getProfilesMap(supabase, (assignments ?? []).map((a) => a.user_id));
  const name = (id: string) => (id === viewer.id ? "You" : profiles.get(id)?.fullName ?? "Former member");
  const active = (week: string) => (assignments ?? []).find((a) => a.week_start === week && ["scheduled", "accepted", "completed"].includes(a.status));
  const upcoming = [
    { label: "This week", week: thisWeek, a: active(thisWeek) },
    { label: "Next week", week: nextWeek, a: active(nextWeek) },
  ];
  const mine = (assignments ?? []).filter((a) => a.user_id === viewer.id && ["scheduled", "accepted"].includes(a.status) && a.week_start >= thisWeek);
  const history = (assignments ?? []).filter((a) => a.week_start < nextWeek || !["scheduled", "accepted"].includes(a.status));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Weekly leadership"
        description="Each week a member guides the Bible study. Everyone gets a turn: whoever has gone longest without leading is invited next."
      />

      {mine.map((a) => (
        <LeadershipInvite key={a.id} assignmentId={a.id} weekStart={a.week_start} status={a.status as "scheduled" | "accepted"} groupName={group.name} />
      ))}

      <section aria-labelledby="schedule-heading" className="space-y-3">
        <h2 id="schedule-heading" className="text-lg font-semibold">Schedule</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {upcoming.map(({ label, week, a }) => (
            <div key={week} className="surface flex items-center gap-4 p-5">
              {a ? <UserAvatar name={name(a.user_id)} src={profiles.get(a.user_id)?.avatarUrl} className="size-11" /> : <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground"><Crown className="size-5" aria-hidden="true" /></span>}
              <div>
                <p className="text-xs font-semibold tracking-wide text-earth uppercase">{label} · {formatDay(week, "d MMM")}</p>
                <p className="font-medium">{a ? name(a.user_id) : "To be assigned"}</p>
                {a ? <p className="text-xs text-muted-foreground">{LEADERSHIP_STATUS_LABEL[a.status]}</p> : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="history-heading" className="space-y-3">
          <h2 id="history-heading" className="text-lg font-semibold">History</h2>
          {history.length === 0 ? (
            <EmptyState icon={Crown} title="No leadership history yet" description="Weekly assignments will appear here as your group meets." />
          ) : (
            <ul className="surface divide-y divide-border">
              {history.map((a) => (
                <li key={a.id} className="flex items-center gap-3 p-4">
                  <UserAvatar name={name(a.user_id)} src={profiles.get(a.user_id)?.avatarUrl} className="size-8" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{name(a.user_id)}</p>
                    <p className="text-xs text-muted-foreground">
                      Week of {formatDay(a.week_start, "d MMM yyyy")} · {METHOD_LABEL[a.method] ?? a.method}
                    </p>
                  </div>
                  <Badge variant={a.status === "completed" ? "secondary" : ["declined", "missed", "cancelled", "overridden"].includes(a.status) ? "outline" : "default"}>
                    {LEADERSHIP_STATUS_LABEL[a.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside aria-labelledby="availability-heading" className="surface h-fit space-y-3 p-5">
          <h2 id="availability-heading" className="text-base font-semibold">Your availability</h2>
          <LeadershipAvailability
            optedOut={eligibility?.opted_out ?? false}
            unavailableUntil={eligibility?.unavailable_until ?? null}
            adminExcluded={eligibility?.admin_excluded ?? false}
          />
        </aside>
      </div>
    </div>
  );
}
