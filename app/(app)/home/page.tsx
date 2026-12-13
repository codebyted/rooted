import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, CircleCheck, Flame, HandHeart, Megaphone, Sparkles, Star, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SectionHeading } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { UserAvatar } from "@/components/shared/user-avatar";
import { HabitTodayList } from "@/components/habits/habit-today-list";
import { LeadershipInvite } from "@/components/community/leadership-invite";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getTodaysStudy, getVerseOfTheDay } from "@/lib/data/bible";
import { getHabits } from "@/lib/data/habits";
import { getWeekLeader } from "@/lib/data/group";
import { getMyProgress } from "@/lib/data/progress";
import { addDaysISO, formatLongDate, formatTime, greetingFor, hourIn, weekStartOf, weekdayName } from "@/lib/dates";
import { currentStreak, streakMessage } from "@/lib/streaks";
import { formatReference, readerHref, refFromRow } from "@/lib/bible/references";
import { firstName } from "@/lib/format";
import { InstallAppCard } from "@/components/pwa/install-app-card";
import { APP_NAME } from "@/lib/env";
import { quoteVerse } from "@/lib/bible/quote";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const viewer = await requireMember();
  const supabase = await createClient();
  const today = viewer.today;
  const weekStart = weekStartOf(today);

  const [verse, study, habits, progress, planRes, prayerCountRes, groupRes, announcementRes, leader] = await Promise.all([
    getVerseOfTheDay(supabase, today, viewer.preferredTranslation),
    getTodaysStudy(supabase, today),
    getHabits(supabase, viewer.id, addDaysISO(today, -60), today),
    getMyProgress(supabase),
    supabase
      .from("user_reading_plans")
      .select("plan_id, reading_plans(id, slug, title)")
      .eq("user_id", viewer.id)
      .eq("status", "active")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("prayer_requests").select("id", { count: "exact", head: true }).eq("user_id", viewer.id).eq("status", "active"),
    viewer.group
      ? supabase.from("groups").select("meeting_day, meeting_time, meeting_location").eq("id", viewer.group.id).maybeSingle()
      : Promise.resolve({ data: null }),
    viewer.group
      ? supabase
          .from("group_announcements")
          .select("id, title, body, created_at")
          .eq("group_id", viewer.group.id)
          .order("is_pinned", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    viewer.group ? getWeekLeader(supabase, viewer.group.id, weekStart) : Promise.resolve(null),
  ]);

  const studyDone = study
    ? Boolean(
        (await supabase.from("bible_study_completions").select("study_id").eq("study_id", study.id).maybeSingle()).data,
      )
    : false;

  // Active reading plan progress
  let plan: { slug: string; title: string; done: number; total: number; nextTitle: string | null } | null = null;
  const enrolled = planRes.data?.reading_plans;
  if (enrolled) {
    const [{ data: days }, { data: progressRows }] = await Promise.all([
      supabase.from("reading_plan_days").select("id, day_number, title").eq("plan_id", enrolled.id).order("day_number"),
      supabase.from("reading_plan_progress").select("plan_day_id").eq("plan_id", enrolled.id),
    ]);
    const done = new Set((progressRows ?? []).map((p) => p.plan_day_id));
    const next = (days ?? []).find((d) => !done.has(d.id));
    plan = { slug: enrolled.slug, title: enrolled.title, done: done.size, total: days?.length ?? 0, nextTitle: next ? `Day ${next.day_number}: ${next.title}` : null };
  }

  const todayHabits = habits.map((h) => {
    const activeDates = Object.entries(h.counts).filter(([, c]) => c >= h.dailyTarget).map(([d]) => d);
    return { id: h.id, name: h.name, icon: h.icon, dailyTarget: h.dailyTarget, count: h.counts[today] ?? 0, streak: currentStreak(activeDates, today) };
  });
  const habitsDone = todayHabits.filter((h) => h.count >= h.dailyTarget).length;
  const group = groupRes.data;
  const announcement = announcementRes.data;
  const greeting = greetingFor(hourIn(viewer.timezone));
  const isMyWeek = leader && leader.userId === viewer.id && (leader.status === "scheduled" || leader.status === "accepted");

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="eyebrow">{formatLongDate(today)}</p>
        <h1 className="text-[1.9rem] leading-tight font-semibold sm:text-[2.2rem]">
          {greeting}, {firstName(viewer.fullName)}
        </h1>
        <p className="text-muted-foreground">{streakMessage(progress.streak)}</p>
      </header>

      {isMyWeek && viewer.group ? (
        <LeadershipInvite
          assignmentId={leader.assignmentId}
          weekStart={leader.weekStart}
          status={leader.status as "scheduled" | "accepted"}
          groupName={viewer.group.name}
        />
      ) : null}

      {verse ? (
        <section aria-labelledby="votd" className="relative overflow-hidden rounded-3xl bg-forest p-6 text-ivory sm:p-8">
          <div aria-hidden="true" className="absolute -top-20 -right-16 size-64 rounded-full bg-sage/25" />
          <p id="votd" className="relative text-[0.7rem] font-semibold tracking-[0.14em] text-ivory/70 uppercase">
            Verse of the day · {verse.theme}
          </p>
          <blockquote className="relative mt-3 font-heading text-[1.35rem] leading-relaxed sm:text-[1.55rem]">{quoteVerse(verse.text)}</blockquote>
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ivory/80">
              {verse.reference} · {verse.translationId}
            </p>
            <Button asChild size="sm" variant="secondary" className="bg-ivory/15 text-ivory hover:bg-ivory/25">
              <Link href={readerHref(verse.ref, verse.translationId)}>Read in context</Link>
            </Button>
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Streak" value={`${progress.streak}`} hint={progress.streak === 1 ? "day" : "days"} icon={Flame} />
        <StatCard label="This week" value={progress.points_week} hint="participation points" icon={Star} />
        <StatCard label="Habits today" value={`${habitsDone}/${todayHabits.length}`} hint="completed" icon={CircleCheck} />
        <StatCard label="Milestones" value={progress.achievements} hint="reached" icon={Sparkles} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <section aria-labelledby="today-study">
          <SectionHeading title="Today's study" action={<Link href="/bible/studies" className="text-sm font-medium text-forest hover:underline">All studies</Link>} />
          {study ? (
            <div id="today-study" className="surface flex h-[calc(100%-2.25rem)] flex-col p-5 sm:p-6">
              <p className="eyebrow">{study.theme || "Bible study"}</p>
              <h3 className="mt-1.5 text-xl font-semibold">{study.title}</h3>
              <p className="mt-1 text-sm font-medium text-sage">{formatReference(refFromRow(study))}</p>
              <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{study.introduction}</p>
              <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                {studyDone ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
                    <CircleCheck className="size-4" aria-hidden="true" /> Completed
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground">About 15 minutes</span>
                )}
                <Button asChild>
                  <Link href={`/bible/study/${study.id}`}>
                    {studyDone ? "Review" : "Begin study"}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="surface p-6 text-sm text-muted-foreground">No study is published yet. Explore reading plans in the meantime.</div>
          )}
        </section>

        <section aria-labelledby="today-habits">
          <SectionHeading title="Today's rhythms" action={<Link href="/habits" className="text-sm font-medium text-forest hover:underline">Manage</Link>} />
          <div id="today-habits">
            <HabitTodayList habits={todayHabits.slice(0, 5)} date={today} compact />
          </div>
        </section>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="surface p-5 sm:p-6" aria-labelledby="plan-heading">
          <div className="flex items-center gap-2 text-forest">
            <BookOpen className="size-4" aria-hidden="true" />
            <h2 id="plan-heading" className="text-base font-semibold">Reading plan</h2>
          </div>
          {plan ? (
            <div className="mt-3 space-y-3">
              <p className="font-heading text-lg font-semibold">{plan.title}</p>
              <Progress value={plan.total ? (plan.done / plan.total) * 100 : 0} aria-label={`${plan.done} of ${plan.total} readings complete`} />
              <p className="text-sm text-muted-foreground">
                {plan.done} of {plan.total} readings{plan.nextTitle ? ` · Next: ${plan.nextTitle}` : " · Complete"}
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href={`/bible/plans/${plan.slug}`}>Continue</Link>
              </Button>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-muted-foreground">A reading plan gives you a gentle path through Scripture, one day at a time.</p>
              <Button asChild variant="outline" size="sm">
                <Link href="/bible/plans">Browse plans</Link>
              </Button>
            </div>
          )}
        </section>

        <section className="surface p-5 sm:p-6" aria-labelledby="group-heading">
          <div className="flex items-center gap-2 text-forest">
            <Users className="size-4" aria-hidden="true" />
            <h2 id="group-heading" className="text-base font-semibold">Your group</h2>
          </div>
          {viewer.group ? (
            <div className="mt-3 space-y-3">
              <p className="font-heading text-lg font-semibold">{viewer.group.name}</p>
              {group?.meeting_day ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  {weekdayName(group.meeting_day)}s{group.meeting_time ? ` at ${formatTime(group.meeting_time)}` : ""}
                  {group.meeting_location ? ` · ${group.meeting_location}` : ""}
                </p>
              ) : null}
              {leader ? (
                <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
                  <UserAvatar name={leader.fullName} src={leader.avatarUrl} className="size-8" />
                  <p className="text-sm">
                    <span className="text-muted-foreground">Leading this week: </span>
                    <span className="font-medium">{leader.userId === viewer.id ? "You" : leader.fullName}</span>
                  </p>
                </div>
              ) : null}
              {announcement ? (
                <p className="flex gap-2 text-sm">
                  <Megaphone className="mt-0.5 size-4 shrink-0 text-earth" aria-hidden="true" />
                  <span className="line-clamp-2">
                    <span className="font-medium">{announcement.title}</span>{" "}
                    <span className="text-muted-foreground">{announcement.body}</span>
                  </span>
                </p>
              ) : null}
              <Button asChild variant="outline" size="sm">
                <Link href="/community">Open community</Link>
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              You&apos;ll be placed in a small group soon. Visit{" "}
              <Link href="/community" className="font-medium text-forest underline underline-offset-4">Community</Link> for details.
            </p>
          )}
        </section>
      </div>

      <section className="surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-earth-soft text-earth">
          <HandHeart className="size-5" aria-hidden="true" />
        </span>
        <div className="flex-1">
          <h2 className="text-base font-semibold">Prayer</h2>
          <p className="text-sm text-muted-foreground">
            {prayerCountRes.count
              ? `You're holding ${prayerCountRes.count} active ${prayerCountRes.count === 1 ? "request" : "requests"} in prayer.`
              : "Bring what's on your heart to God, privately or with your group."}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/prayer">Open prayer</Link>
        </Button>
      </section>

      <InstallAppCard appName={APP_NAME} dismissible />
    </div>
  );
}
