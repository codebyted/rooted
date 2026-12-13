import type { Metadata } from "next";
import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { GroupTools } from "@/components/admin/group-tools";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import { getProfilesMap } from "@/lib/data/group";
import { getSetting } from "@/lib/data/progress";
import { formatShortDate, formatTime, weekdayName } from "@/lib/dates";
import { plural } from "@/lib/format";

export const metadata: Metadata = { title: "Groups" };

export default async function AdminGroupsPage() {
  const supabase = await createClient();
  const [{ data: groups }, { data: memberships }, { data: unplaced }, autoAllocation] = await Promise.all([
    supabase
      .from("groups")
      .select("id, name, status, leader_id, capacity, meeting_day, meeting_time, timezone, archived_at, created_at")
      .order("name"),
    supabase.from("group_memberships").select("group_id").is("left_at", null),
    supabase.rpc("admin_list_users", { p_unassigned: true, p_status: "active", p_limit: 100 }),
    getSetting(supabase, "auto_allocation_enabled", true),
  ]);

  const counts = new Map<string, number>();
  for (const m of memberships ?? []) counts.set(m.group_id, (counts.get(m.group_id) ?? 0) + 1);
  const active = (groups ?? []).filter((g) => g.status === "active");
  const archived = (groups ?? []).filter((g) => g.status === "archived");
  const leaders = await getProfilesMap(supabase, active.map((g) => g.leader_id ?? "").filter(Boolean));
  // People still onboarding have no group yet either; only onboarded members can be placed.
  const unassigned = (unplaced ?? []).filter((u) => u.onboarding_completed).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Groups"
        description={
          <>
            Small groups of members who study and pray together.{" "}
            {autoAllocation ? "New members are placed automatically." : "Automatic placement is off: place new members yourself."}{" "}
            <Link href="/admin/settings" className="font-medium text-forest hover:underline">Change</Link>
          </>
        }
        actions={<GroupTools unassigned={unassigned} />}
      />

      {active.length === 0 ? (
        <EmptyState icon={LayoutDashboard} title="No groups yet" description="Create the first group. Members who have finished onboarding can then be placed." />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full min-w-2xl text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="px-4 py-3 font-medium">Group</th>
                <th scope="col" className="px-4 py-3 font-medium">Leader</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Members</th>
                <th scope="col" className="px-4 py-3 font-medium">Meets</th>
              </tr>
            </thead>
            <tbody>
              {active.map((g) => {
                const count = counts.get(g.id) ?? 0;
                const full = g.capacity !== null && count >= g.capacity;
                return (
                  <tr key={g.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <Link href={`/admin/groups/${g.id}`} className="font-medium hover:underline">{g.name}</Link>
                    </td>
                    <td className="px-4 py-3">
                      {g.leader_id ? leaders.get(g.leader_id)?.fullName ?? "—" : <Badge variant="outline">No leader</Badge>}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {count}
                      {g.capacity ? <span className="text-muted-foreground"> / {g.capacity}</span> : null}
                      {full ? <Badge variant="secondary" className="ml-2">Full</Badge> : null}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {g.meeting_day ? `${weekdayName(g.meeting_day)}${g.meeting_time ? ` · ${formatTime(g.meeting_time)}` : ""}` : "Not set"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {archived.length > 0 ? (
        <details className="surface p-4">
          <summary className="cursor-pointer text-sm font-medium">{plural(archived.length, "archived group")}</summary>
          <ul className="mt-3 space-y-2 text-sm">
            {archived.map((g) => (
              <li key={g.id} className="flex justify-between gap-3">
                <Link href={`/admin/groups/${g.id}`} className="hover:underline">{g.name}</Link>
                <span className="text-muted-foreground">Archived {g.archived_at ? formatShortDate(g.archived_at) : ""}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
