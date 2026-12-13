import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, CalendarDays, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AttendanceForm } from "@/components/community/attendance-form";
import { CompleteSession } from "@/components/community/complete-session";
import { PostComposer } from "@/components/community/post-composer";
import { PostCard } from "@/components/community/post-card";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getGroupMembers, getWeekLeader } from "@/lib/data/group";
import { getPosts } from "@/lib/data/posts";
import { formatDateTime, formatDay } from "@/lib/dates";
import { SESSION_TYPE_LABEL, type AttendanceStatus } from "@/lib/constants";

export const metadata: Metadata = { title: "Session" };

export default async function SessionPage({ params }: PageProps<"/community/sessions/[id]">) {
  const viewer = await requireMember();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: session } = await supabase
    .from("study_sessions")
    .select("id, group_id, week_start, session_type, topic, scripture_reference, study_id, questions, discussion_notes, summary, scheduled_at, status")
    .eq("id", id)
    .maybeSingle();
  if (!session || session.group_id !== viewer.group?.id) notFound();

  const [leader, members, { data: attendance }, posts, { data: study }] = await Promise.all([
    getWeekLeader(supabase, session.group_id, session.week_start),
    getGroupMembers(supabase, session.group_id),
    supabase.from("group_attendance").select("user_id, status").eq("session_id", id),
    getPosts(supabase, viewer.id, { groupId: session.group_id, sessionId: id, limit: 30 }),
    session.study_id ? supabase.from("bible_studies").select("id, title").eq("id", session.study_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const canManage = viewer.isGroupLeader || viewer.isAdmin;
  const canLead = canManage || leader?.userId === viewer.id;
  const myAttendance = (attendance ?? []).find((a) => a.user_id === viewer.id)?.status;
  const initialAttendance = Object.fromEntries((attendance ?? []).map((a) => [a.user_id, a.status])) as Record<string, AttendanceStatus>;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Link href="/community/sessions" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Sessions
      </Link>
      <header className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{SESSION_TYPE_LABEL[session.session_type]}</Badge>
          <Badge variant={session.status === "completed" ? "secondary" : "outline"}>{session.status === "completed" ? "Completed" : session.status === "planned" ? "Planned" : "Cancelled"}</Badge>
        </div>
        <h1 className="text-[2rem] leading-tight font-semibold">{session.topic || SESSION_TYPE_LABEL[session.session_type]}</h1>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden="true" />{session.scheduled_at ? formatDateTime(session.scheduled_at, viewer.timezone) : `Week of ${formatDay(session.week_start, "d MMMM")}`}</span>
          {session.scripture_reference ? <span className="flex items-center gap-1.5"><BookOpen className="size-4" aria-hidden="true" />{session.scripture_reference}</span> : null}
          {leader ? <span>Led by {leader.userId === viewer.id ? "you" : leader.fullName}</span> : null}
        </div>
        {canLead ? (
          <Button asChild variant="outline" size="sm">
            <Link href={`/community/prepare?week=${session.week_start}&type=${session.session_type}`}><Pencil className="size-4" aria-hidden="true" />Edit session</Link>
          </Button>
        ) : null}
      </header>

      {study ? (
        <p className="rounded-xl bg-sage-soft px-4 py-3 text-sm">
          Based on the study <Link href={`/bible/study/${study.id}`} className="font-medium text-forest underline underline-offset-4">{study.title}</Link>. Prepare by working through it beforehand.
        </p>
      ) : null}

      {session.questions.length > 0 ? (
        <section aria-labelledby="q-heading" className="surface space-y-3 p-5 sm:p-6">
          <h2 id="q-heading" className="text-lg font-semibold">Discussion questions</h2>
          <ol className="list-decimal space-y-2 pl-5 marker:font-heading marker:text-earth">
            {session.questions.map((q, i) => <li key={i} className="leading-relaxed">{q}</li>)}
          </ol>
        </section>
      ) : null}

      {session.discussion_notes ? (
        <section aria-labelledby="notes-heading" className="space-y-2">
          <h2 id="notes-heading" className="text-lg font-semibold">Leader&apos;s notes</h2>
          <p className="leading-relaxed whitespace-pre-line text-foreground/90">{session.discussion_notes}</p>
        </section>
      ) : null}

      {session.summary && !canLead ? (
        <section aria-labelledby="summary-heading" className="space-y-2">
          <h2 id="summary-heading" className="text-lg font-semibold">Summary</h2>
          <p className="leading-relaxed whitespace-pre-line">{session.summary}</p>
        </section>
      ) : null}

      {myAttendance ? <p className="text-sm text-muted-foreground">Your attendance: <span className="font-medium text-foreground capitalize">{myAttendance}</span></p> : null}

      {canLead ? (
        <>
          <section aria-labelledby="att-heading" className="space-y-3">
            <h2 id="att-heading" className="text-lg font-semibold">Attendance</h2>
            <p className="text-sm text-muted-foreground">Members marked present receive participation points for this session.</p>
            <AttendanceForm sessionId={session.id} members={members} initial={initialAttendance} />
          </section>
          <section aria-labelledby="complete-heading" className="surface space-y-3 p-5">
            <h2 id="complete-heading" className="text-lg font-semibold">Wrap up</h2>
            <CompleteSession sessionId={session.id} initialSummary={session.summary} completed={session.status === "completed"} />
          </section>
        </>
      ) : null}

      <section aria-labelledby="sd-heading" className="space-y-4">
        <h2 id="sd-heading" className="text-lg font-semibold">Session discussion</h2>
        <PostComposer groupId={session.group_id} sessionId={session.id} user={{ name: viewer.fullName, avatarUrl: viewer.avatarUrl }} placeholder="Share a reflection or question about this session…" />
        {posts.map((p) => <PostCard key={p.id} post={p} viewerId={viewer.id} canModerate={canManage} />)}
      </section>
    </div>
  );
}
