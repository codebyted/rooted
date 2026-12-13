import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SessionForm } from "@/components/community/session-form";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getWeekLeader } from "@/lib/data/group";
import { addDaysISO, formatDay, isISODate, weekStartOf } from "@/lib/dates";
import { formatReference, refFromRow } from "@/lib/bible/references";
import type { SessionType } from "@/lib/constants";
import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

export const metadata: Metadata = { title: "Prepare a session" };

export default async function PrepareSessionPage({ searchParams }: PageProps<"/community/prepare">) {
  const viewer = await requireMember();
  const group = viewer.group!;
  const params = await searchParams;
  const requestedWeek = typeof params.week === "string" && isISODate(params.week) ? weekStartOf(params.week) : weekStartOf(viewer.today);
  const type: SessionType = params.type === "prayer_meeting" ? "prayer_meeting" : "bible_study";
  const supabase = await createClient();

  const [leader, { data: existing }, { data: studies }, { data: groupRow }] = await Promise.all([
    getWeekLeader(supabase, group.id, requestedWeek),
    supabase
      .from("study_sessions")
      .select("session_type, topic, scripture_reference, study_id, questions, discussion_notes, scheduled_at")
      .eq("group_id", group.id)
      .eq("week_start", requestedWeek)
      .eq("session_type", type)
      .maybeSingle(),
    supabase
      .from("bible_studies")
      .select("id, title, book_id, chapter_start, verse_start, chapter_end, verse_end, bible_study_questions(question, position)")
      .eq("status", "published")
      .order("position"),
    supabase.from("groups").select("meeting_day, meeting_time").eq("id", group.id).single(),
  ]);
  const allowed = viewer.isGroupLeader || viewer.isAdmin || leader?.userId === viewer.id;

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        <h1 className="text-2xl font-semibold">Only this week&apos;s leader can prepare the session</h1>
        <p className="text-muted-foreground">{leader ? `${leader.fullName} is leading the week of ${formatDay(requestedWeek, "d MMMM")}.` : "No leader is assigned for this week yet."}</p>
        <Link href="/community/sessions" className="font-medium text-forest underline underline-offset-4">Back to sessions</Link>
      </div>
    );
  }

  // Default the date to the group's usual meeting day and time that week.
  const defaultWhen =
    groupRow?.meeting_day && groupRow.meeting_time ? `${addDaysISO(requestedWeek, groupRow.meeting_day - 1)}T${groupRow.meeting_time.slice(0, 5)}` : "";
  const scheduledLocal = existing?.scheduled_at
    ? format(new TZDate(new Date(existing.scheduled_at).getTime(), viewer.timezone), "yyyy-MM-dd'T'HH:mm")
    : defaultWhen;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/community/sessions" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Sessions
      </Link>
      <header>
        <p className="eyebrow">Week of {formatDay(requestedWeek, "d MMMM yyyy")}</p>
        <h1 className="text-[2rem] font-semibold">{existing ? "Edit session" : "Prepare a session"}</h1>
        <p className="text-muted-foreground">Questions and notes are shared with your group so everyone can come ready.</p>
      </header>
      <div className="surface p-5 sm:p-7">
        <SessionForm
          groupId={group.id}
          weekStart={requestedWeek}
          studies={(studies ?? []).map((s) => ({
            id: s.id,
            title: s.title,
            reference: formatReference(refFromRow(s)),
            questions: [...(s.bible_study_questions ?? [])].sort((a, b) => a.position - b.position).map((q) => q.question),
          }))}
          initial={{
            sessionType: type,
            topic: existing?.topic ?? "",
            scripture: existing?.scripture_reference ?? "",
            studyId: existing?.study_id ?? "",
            questions: existing?.questions?.length ? existing.questions : [""],
            notes: existing?.discussion_notes ?? "",
            scheduledAt: scheduledLocal,
          }}
        />
      </div>
    </div>
  );
}
