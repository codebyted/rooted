import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Crown, Users } from "lucide-react";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { GroupMembersAdmin } from "@/components/admin/group-members-admin";
import { ClearLeaderButton, GroupHeaderActions } from "@/components/admin/group-header-actions";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getGroupMembers, getProfilesMap, getWeekLeader } from "@/lib/data/group";
import { getActiveGroups } from "@/lib/data/admin";
import { LEADERSHIP_STATUS_LABEL, SESSION_TYPE_LABEL, type SessionType } from "@/lib/constants";
import { addDaysISO, formatDay, formatShortDate, formatTime, weekStartOf, weekdayName } from "@/lib/dates";
import { plural } from "@/lib/format";

export const metadata: Metadata = { title: "Group" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface GroupAnalytics {
  members: number;
  sessions: { week_start: string; session_type: SessionType; status: string; present: number; recorded: number }[];
  weekly_active_members: { week_start: string; active: number }[];
  leadership_completed: number;
}

export default async function AdminGroupPage({ params }: PageProps<"/admin/groups/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireAdmin();
  const supabase = await createClient();
  const { data: group } = await supabase
    .from("groups")
    .select("id, name, description, status, leader_id, capacity, meeting_day, meeting_time, timezone, meeting_location, created_at, archived_at")
    .eq("id", id)
    .maybeSingle();
  if (!group) notFound();

  const week = weekStartOf(viewer.today);
  const isActive = group.status === "active";
  const [members, groups, thisWeek, nextWeek, analyticsResult, { data: pastMemberships }] = await Promise.all([
    getGroupMembers(supabase, id),
    getActiveGroups(supabase),
    getWeekLeader(supabase, id, week),
    getWeekLeader(supabase, id, addDaysISO(week, 7)),
    supabase.rpc("get_group_analytics", { p_group: id }),
    isActive
      ? Promise.resolve({ data: [] as { user_id: string; left_at: string | null }[] })
      : supabase.from("group_memberships").select("user_id, left_at").eq("group_id", id).order("left_at", { ascending: false }).limit(50),
  ]);
  const analytics = (analyticsResult.data ?? null) as GroupAnalytics | null;
  const leader = members.find((m) => m.id === group.leader_id) ?? null;
  const pastNames = isActive ? new Map() : await getProfilesMap(supabase, (pastMemberships ?? []).map((m) => m.user_id));
  const recentSessions = (analytics?.sessions ?? []).filter((s) => s.status === "completed").reverse().slice(0, 6);
  const activeThisWeek = analytics?.weekly_active_members?.find((w) => w.week_start === week)?.active ?? 0;

  return (
    <div className="space-y-6">
      <Link href="/admin/groups" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> All groups
      </Link>

      <PageHeader
        title={group.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {isActive ? (
              <>
                <span>{plural(members.length, "member")}{group.capacity ? ` of ${group.capacity}` : ""}</span>
                <span aria-hidden="true">·</span>
                <span>{group.meeting_day ? `${weekdayName(group.meeting_day)}${group.meeting_time ? ` at ${formatTime(group.meeting_time)}` : ""}` : "Meeting time not set"}</span>
              </>
            ) : (
              <Badge variant="outline">Archived {group.archived_at ? formatShortDate(group.archived_at) : ""}</Badge>
            )}
          </span>
        }
        actions={
          isActive ? (
            <GroupHeaderActions
              groupId={group.id}
              name={group.name}
              memberCount={members.length}
              initial={{
                name: group.name,
                description: group.description,
                meetingDay: group.meeting_day,
                meetingTime: group.meeting_time ?? "",
                timezone: group.timezone,
                location: group.meeting_location,
                capacity: group.capacity,
              }}
            />
          ) : null
        }
      />

      {group.description ? <p className="max-w-3xl text-[0.95rem]">{group.description}</p> : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="surface p-5">
          <SectionHeading title={isActive ? "Members" : "Former members"} />
          {isActive ? (
            members.length === 0 ? (
              <EmptyState icon={Users} title="No members yet" description="Place members from the groups page or a member's profile." />
            ) : (
              <GroupMembersAdmin
                groupId={group.id}
                leaderId={group.leader_id}
                members={members.map((m) => ({ id: m.id, fullName: m.fullName, avatarUrl: m.avatarUrl, joinedAt: m.joinedAt }))}
                otherGroups={groups.filter((g) => g.id !== group.id).map((g) => ({ id: g.id, name: g.name }))}
                editable
              />
            )
          ) : (
            <ul className="divide-y divide-border text-sm">
              {(pastMemberships ?? []).map((m) => (
                <li key={`${m.user_id}-${m.left_at}`} className="flex justify-between py-2.5">
                  <Link href={`/admin/users/${m.user_id}`} className="hover:underline">{pastNames.get(m.user_id)?.fullName ?? "Member"}</Link>
                  <span className="text-muted-foreground">{m.left_at ? `Left ${formatShortDate(m.left_at)}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-4">
          <section className="surface space-y-3 p-5">
            <SectionHeading title="Group leader" action={isActive && leader ? <ClearLeaderButton groupId={group.id} /> : undefined} className="mb-0" />
            {leader ? (
              <div className="flex items-center gap-3">
                <UserAvatar name={leader.fullName} src={leader.avatarUrl} />
                <div>
                  <p className="font-medium">{leader.fullName}</p>
                  <p className="text-xs text-muted-foreground">Ongoing care, announcements and moderation</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {isActive ? "No leader yet. Choose one from the member list with “Make group leader”." : "None."}
              </p>
            )}
          </section>

          {isActive ? (
            <section className="surface space-y-3 p-5">
              <SectionHeading
                title="Weekly study leaders"
                action={<Link href="/admin/leadership" className="text-sm font-medium text-forest hover:underline">Manage</Link>}
                className="mb-0"
              />
              {[
                { label: "This week", value: thisWeek, weekStart: week },
                { label: "Next week", value: nextWeek, weekStart: addDaysISO(week, 7) },
              ].map((w) => (
                <div key={w.label} className="flex items-center gap-3 rounded-xl border border-border p-3">
                  <Crown className="size-4 shrink-0 text-earth" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">{w.label} · {formatDay(w.weekStart, "d MMM")}</p>
                    <p className="truncate text-sm font-medium">{w.value?.fullName ?? "Not assigned yet"}</p>
                  </div>
                  {w.value ? <Badge variant="outline">{LEADERSHIP_STATUS_LABEL[w.value.status]}</Badge> : null}
                </div>
              ))}
            </section>
          ) : null}

          {analytics ? (
            <section className="surface space-y-3 p-5">
              <SectionHeading title="Participation" className="mb-0" />
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-muted-foreground">Active this week</dt><dd className="font-medium tabular-nums">{activeThisWeek} of {analytics.members}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Weeks led by members</dt><dd className="font-medium tabular-nums">{analytics.leadership_completed}</dd></div>
              </dl>
              {recentSessions.length ? (
                <ul className="space-y-1.5 border-t border-border pt-3 text-sm">
                  {recentSessions.map((s) => (
                    <li key={`${s.week_start}-${s.session_type}`} className="flex justify-between gap-2">
                      <span>{SESSION_TYPE_LABEL[s.session_type]} · {formatDay(s.week_start, "d MMM")}</span>
                      <span className="text-muted-foreground tabular-nums">{s.present}/{s.recorded} present</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No completed sessions yet.</p>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
