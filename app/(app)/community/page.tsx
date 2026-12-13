import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Crown, MapPin, MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { LeadershipInvite } from "@/components/community/leadership-invite";
import { Announcements } from "@/components/community/announcements";
import { PostComposer } from "@/components/community/post-composer";
import { PostCard } from "@/components/community/post-card";
import { GroupDetailsDialog } from "@/components/community/group-details-dialog";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getGroupMembers, getProfilesMap, getWeekLeader } from "@/lib/data/group";
import { getPosts } from "@/lib/data/posts";
import { formatTime, timeAgo, weekStartOf, weekdayName } from "@/lib/dates";
import { LEADERSHIP_STATUS_LABEL, SESSION_TYPE_LABEL } from "@/lib/constants";

export const metadata: Metadata = { title: "Community" };

export default async function CommunityPage() {
  const viewer = await requireMember();
  const group = viewer.group!;
  const supabase = await createClient();
  const weekStart = weekStartOf(viewer.today);

  const [{ data: details }, leader, members, { data: announcements }, posts, { data: sessions }] = await Promise.all([
    supabase.from("groups").select("description, meeting_day, meeting_time, meeting_location, timezone").eq("id", group.id).single(),
    getWeekLeader(supabase, group.id, weekStart),
    getGroupMembers(supabase, group.id),
    supabase
      .from("group_announcements")
      .select("id, title, body, is_pinned, created_at, author_id")
      .eq("group_id", group.id)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
    getPosts(supabase, viewer.id, { groupId: group.id, limit: 20 }),
    supabase.from("study_sessions").select("id, session_type, topic, scripture_reference, status").eq("group_id", group.id).eq("week_start", weekStart),
  ]);
  const authors = await getProfilesMap(supabase, (announcements ?? []).map((a) => a.author_id ?? ""));
  const canManage = viewer.isGroupLeader || viewer.isAdmin;
  const canLead = canManage || leader?.userId === viewer.id;
  const groupLeader = members.find((m) => m.id === group.leaderId);
  const myInvite = leader && leader.userId === viewer.id && (leader.status === "scheduled" || leader.status === "accepted");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Your small group"
        title={group.name}
        description={details?.description || undefined}
        actions={
          viewer.isGroupLeader && details ? (
            <GroupDetailsDialog
              groupId={group.id}
              initial={{ description: details.description, meetingDay: details.meeting_day, meetingTime: formatTime(details.meeting_time), location: details.meeting_location }}
            />
          ) : undefined
        }
      />

      {myInvite ? (
        <LeadershipInvite assignmentId={leader.assignmentId} weekStart={leader.weekStart} status={leader.status as "scheduled" | "accepted"} groupName={group.name} />
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <div className="surface space-y-2 p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><CalendarDays className="size-4" aria-hidden="true" />Meets</p>
          {details?.meeting_day ? (
            <>
              <p className="font-heading text-lg font-semibold">
                {weekdayName(details.meeting_day)}s{details.meeting_time ? ` · ${formatTime(details.meeting_time)}` : ""}
              </p>
              {details.meeting_location ? <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="size-3.5" aria-hidden="true" />{details.meeting_location}</p> : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Your leader will share a meeting time soon.</p>
          )}
        </div>
        <div className="surface space-y-2 p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Crown className="size-4" aria-hidden="true" />Leading this week</p>
          {leader ? (
            <div className="flex items-center gap-3">
              <UserAvatar name={leader.fullName} src={leader.avatarUrl} />
              <div>
                <p className="font-medium">{leader.userId === viewer.id ? "You" : leader.fullName}</p>
                <p className="text-xs text-muted-foreground">{LEADERSHIP_STATUS_LABEL[leader.status]}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No one is assigned yet this week.</p>
          )}
          {groupLeader ? <p className="pt-1 text-xs text-muted-foreground">Group leader: {groupLeader.id === viewer.id ? "You" : groupLeader.fullName}</p> : null}
        </div>
        <div className="surface space-y-2 p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><MessagesSquare className="size-4" aria-hidden="true" />This week&apos;s sessions</p>
          {sessions?.length ? (
            <ul className="space-y-1.5">
              {sessions.map((s) => (
                <li key={s.id}>
                  <Link href={`/community/sessions/${s.id}`} className="flex items-center justify-between gap-2 text-sm hover:text-forest">
                    <span className="truncate"><span className="font-medium">{SESSION_TYPE_LABEL[s.session_type]}</span>{s.topic ? ` · ${s.topic}` : ""}</span>
                    {s.status === "completed" ? <Badge variant="secondary">Done</Badge> : <ArrowRight className="size-4 shrink-0" aria-hidden="true" />}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Not prepared yet.</p>
          )}
          {canLead ? (
            <Button asChild size="sm" variant="outline" className="mt-1">
              <Link href={`/community/prepare?week=${weekStart}`}>Prepare a session</Link>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_17rem]">
        <div className="space-y-8">
          <Announcements
            groupId={group.id}
            canManage={canManage}
            items={(announcements ?? []).map((a) => ({
              id: a.id,
              title: a.title,
              body: a.body,
              isPinned: a.is_pinned,
              when: timeAgo(a.created_at),
              authorName: (a.author_id && authors.get(a.author_id)?.fullName) || "Group leader",
            }))}
          />
          <section aria-labelledby="discussion-heading" className="space-y-4">
            <h2 id="discussion-heading" className="text-lg font-semibold">Discussion</h2>
            <PostComposer groupId={group.id} user={{ name: viewer.fullName, avatarUrl: viewer.avatarUrl }} />
            {posts.length === 0 ? (
              <EmptyState icon={MessagesSquare} title="Start the conversation" description="Share what you're learning or how the group can encourage you." />
            ) : (
              <div className="space-y-4">
                {posts.map((p) => <PostCard key={p.id} post={p} viewerId={viewer.id} canModerate={canManage} />)}
              </div>
            )}
          </section>
        </div>
        <aside aria-labelledby="members-heading" className="space-y-3">
          <h2 id="members-heading" className="text-lg font-semibold">{members.length} members</h2>
          <ul className="surface divide-y divide-border">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-4 py-2.5">
                <UserAvatar name={m.fullName} src={m.avatarUrl} className="size-8" />
                <span className="min-w-0 flex-1 truncate text-sm">{m.id === viewer.id ? `${m.fullName} (you)` : m.fullName}</span>
                {m.id === group.leaderId ? <Crown className="size-3.5 text-earth" aria-label="Group leader" /> : null}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
