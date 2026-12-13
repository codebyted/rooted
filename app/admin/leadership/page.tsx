import type { Metadata } from "next";
import Link from "next/link";
import { Crown } from "lucide-react";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { OverrideLeaderButton, RunRotationButton } from "@/components/admin/leadership-admin";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getProfilesMap } from "@/lib/data/group";
import { LEADERSHIP_STATUS_LABEL } from "@/lib/constants";
import { addDaysISO, formatDay, timeAgo, weekStartOf } from "@/lib/dates";

export const metadata: Metadata = { title: "Leadership" };

const LIVE = ["scheduled", "accepted", "completed"] as const;

export default async function AdminLeadershipPage() {
  const viewer = await requireAdmin();
  const supabase = await createClient();
  const week = weekStartOf(viewer.today);
  const next = addDaysISO(week, 7);

  const [{ data: groups }, { data: memberships }, { data: current }, { data: history }] = await Promise.all([
    supabase.from("groups").select("id, name").eq("status", "active").order("name"),
    supabase.from("group_memberships").select("group_id, user_id").is("left_at", null),
    supabase
      .from("leadership_assignments")
      .select("id, group_id, user_id, week_start, status, method")
      .in("week_start", [week, next])
      .in("status", [...LIVE]),
    supabase
      .from("leadership_assignments")
      .select("id, group_id, user_id, week_start, status, method, override_reason, response_reason, responded_at, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const people = await getProfilesMap(supabase, [
    ...(memberships ?? []).map((m) => m.user_id),
    ...(history ?? []).map((h) => h.user_id),
  ]);
  const groupNames = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const membersOf = (groupId: string) =>
    (memberships ?? [])
      .filter((m) => m.group_id === groupId)
      .map((m) => ({ id: m.user_id, fullName: people.get(m.user_id)?.fullName ?? "Member" }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  const assignment = (groupId: string, weekStart: string) =>
    (current ?? []).find((a) => a.group_id === groupId && a.week_start === weekStart) ?? null;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Leadership rotation"
        description="Each week a member of every group is invited to guide the Bible study. Turns rotate fairly: whoever has waited longest goes next, and nobody leads twice in a row when someone else can."
        actions={<RunRotationButton />}
      />

      {!groups?.length ? (
        <EmptyState icon={Crown} title="No active groups" description="Create a group first." />
      ) : (
        <section>
          <SectionHeading title="This week and next" description={`Weeks start on Monday · ${formatDay(week, "d MMM")} and ${formatDay(next, "d MMM")}`} />
          <div className="surface overflow-x-auto">
            <table className="w-full min-w-2xl text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-medium">Group</th>
                  <th scope="col" className="px-4 py-3 font-medium">This week</th>
                  <th scope="col" className="px-4 py-3 font-medium">Next week</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => {
                  const members = membersOf(g.id);
                  return (
                    <tr key={g.id} className="border-b border-border/60 align-top last:border-0">
                      <td className="px-4 py-3">
                        <Link href={`/admin/groups/${g.id}`} className="font-medium hover:underline">{g.name}</Link>
                        <p className="text-xs text-muted-foreground">{members.length} members</p>
                      </td>
                      {[week, next].map((w) => {
                        const a = assignment(g.id, w);
                        return (
                          <td key={w} className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={a ? "font-medium" : "text-muted-foreground"}>
                                {a ? people.get(a.user_id)?.fullName ?? "Member" : "Not assigned"}
                              </span>
                              {a ? <Badge variant="outline">{LEADERSHIP_STATUS_LABEL[a.status]}</Badge> : null}
                              {a?.method === "override" ? <Badge variant="secondary">Override</Badge> : null}
                            </div>
                            {a?.status !== "completed" ? (
                              <div className="mt-1">
                                <OverrideLeaderButton
                                  groupId={g.id}
                                  groupName={g.name}
                                  weekStart={w}
                                  currentUserId={a?.user_id ?? null}
                                  members={members}
                                />
                              </div>
                            ) : null}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <SectionHeading title="Recent activity" description="Latest 30 assignments, responses and overrides" />
        {!history?.length ? (
          <p className="text-sm text-muted-foreground">No assignments yet.</p>
        ) : (
          <ul className="surface divide-y divide-border">
            {history.map((h) => (
              <li key={h.id} className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p>
                    <span className="font-medium">{people.get(h.user_id)?.fullName ?? "Member"}</span>
                    <span className="text-muted-foreground"> · {groupNames.get(h.group_id) ?? "Archived group"} · week of {formatDay(h.week_start, "d MMM")}</span>
                  </p>
                  {h.override_reason ? <p className="text-xs text-muted-foreground">Override reason: {h.override_reason}</p> : null}
                  {h.response_reason ? <p className="text-xs text-muted-foreground">Their note: {h.response_reason}</p> : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant="outline">{LEADERSHIP_STATUS_LABEL[h.status]}</Badge>
                  <span className="text-xs text-muted-foreground">{timeAgo(h.responded_at ?? h.created_at)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
