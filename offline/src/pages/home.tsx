import Link from "next/link";
import { ArrowRight, BookOpen, CircleCheck, Flame, HandHeart, Sparkles, Star, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SectionHeading } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { HabitTodayList } from "@/components/habits/habit-today-list";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { addDaysISO, formatLongDate, greetingFor, hourIn } from "@/lib/dates";
import { currentStreak, streakMessage } from "@/lib/streaks";
import { formatReference, readerHref, refFromRow } from "@/lib/bible/references";
import { firstName } from "@/lib/format";
import { getAll } from "@offline/db/idb";
import type { Prayer } from "@offline/db/types";
import { useLive } from "@offline/data/live";
import { getViewer } from "@offline/data/profile";
import { getTodaysStudy, getVerseOfTheDay } from "@offline/data/content";
import { getMyProgress } from "@offline/data/rules";
import { getHabits, getPlanSummaries, getStudyCompletions } from "@offline/data/queries";
import { useTitle } from "@offline/ui/title";
import { quoteVerse } from "@/lib/bible/quote";

async function load() {
  const viewer = await getViewer();
  const today = viewer.today;
  const [verse, study, habits, progress, plans, prayers, completions] = await Promise.all([
    getVerseOfTheDay(today, viewer.preferredTranslation),
    getTodaysStudy(today),
    getHabits(addDaysISO(today, -60), today),
    getMyProgress(),
    getPlanSummaries(),
    getAll<Prayer>("prayers"),
    getStudyCompletions(),
  ]);
  const plan = plans.filter((p) => p.status === "active").sort((a, b) => (b.startedAt ?? "").localeCompare(a.startedAt ?? ""))[0] ?? null;
  return {
    viewer,
    verse,
    study,
    studyDone: study ? completions.has(study.id) : false,
    habits,
    progress,
    plan,
    activePrayers: prayers.filter((p) => p.status === "active").length,
  };
}

export default function HomePage() {
  useTitle("Home");
  const data = useLive(load, []);
  if (!data) return <PageSkeleton />;
  const { viewer, verse, study, studyDone, habits, progress, plan, activePrayers } = data;
  const today = viewer.today;

  const todayHabits = habits.map((h) => {
    const activeDates = Object.entries(h.counts).filter(([, c]) => c >= h.dailyTarget).map(([d]) => d);
    return { id: h.id, name: h.name, icon: h.icon, dailyTarget: h.dailyTarget, count: h.counts[today] ?? 0, streak: currentStreak(activeDates, today) };
  });
  const habitsDone = todayHabits.filter((h) => h.count >= h.dailyTarget).length;

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="eyebrow">{formatLongDate(today)}</p>
        <h1 className="text-[1.9rem] leading-tight font-semibold sm:text-[2.2rem]">
          {greetingFor(hourIn(viewer.timezone))}, {firstName(viewer.fullName)}
        </h1>
        <p className="text-muted-foreground">{streakMessage(progress.streak)}</p>
      </header>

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
            <div className="surface p-6 text-sm text-muted-foreground">No study is available. Explore reading plans in the meantime.</div>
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

        <section className="surface flex flex-col p-5 sm:p-6" aria-labelledby="prayer-heading">
          <div className="flex items-center gap-2 text-forest">
            <HandHeart className="size-4" aria-hidden="true" />
            <h2 id="prayer-heading" className="text-base font-semibold">Prayer</h2>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {activePrayers
              ? `You're holding ${activePrayers} active ${activePrayers === 1 ? "request" : "requests"} in prayer.`
              : "Bring what's on your heart to God. Your requests stay on this phone."}
          </p>
          <div className="mt-auto pt-3">
            <Button asChild variant="outline" size="sm">
              <Link href="/prayer">Open prayer</Link>
            </Button>
          </div>
        </section>
      </div>

      <section className="surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sage-soft text-forest">
          <Users className="size-5" aria-hidden="true" />
        </span>
        <div className="flex-1">
          <h2 className="text-base font-semibold">Groups and community</h2>
          <p className="text-sm text-muted-foreground">
            Everything you do here is saved on this phone and works without internet. Sharing with a group arrives with sync.
          </p>
        </div>
      </section>
    </div>
  );
}
