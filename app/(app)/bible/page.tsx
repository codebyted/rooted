import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookMarked, BookOpen, CircleCheck, Library, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getTodaysStudy, getVerseOfTheDay } from "@/lib/data/bible";
import { formatReference, readerHref, refFromRow } from "@/lib/bible/references";
import { formatShortDate } from "@/lib/dates";
import { quoteVerse } from "@/lib/bible/quote";

export const metadata: Metadata = { title: "Bible" };

export default async function BibleHomePage() {
  const viewer = await requireMember();
  const supabase = await createClient();
  const [study, verse, { data: history }, { data: enrollments }] = await Promise.all([
    getTodaysStudy(supabase, viewer.today),
    getVerseOfTheDay(supabase, viewer.today, viewer.preferredTranslation),
    supabase
      .from("bible_study_completions")
      .select("completed_at, bible_studies(id, title, book_id, chapter_start, verse_start, chapter_end, verse_end)")
      .order("completed_at", { ascending: false })
      .limit(5),
    supabase
      .from("user_reading_plans")
      .select("status, reading_plans(slug, title, summary)")
      .in("status", ["active", "paused"])
      .order("started_at", { ascending: false }),
  ]);
  const studyDone = study ? (history ?? []).some((h) => h.bible_studies?.id === study.id) : false;

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="The Word" title="Bible" description="Study, read and treasure Scripture, one day at a time." />

      {study ? (
        <section className="surface grid gap-6 overflow-hidden p-6 sm:p-8 md:grid-cols-[1fr_auto] md:items-end" aria-labelledby="study-today">
          <div className="space-y-2">
            <p className="eyebrow">Today&apos;s study{study.theme ? ` · ${study.theme}` : ""}</p>
            <h2 id="study-today" className="text-2xl font-semibold">{study.title}</h2>
            <p className="font-medium text-sage">{formatReference(refFromRow(study))}</p>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{study.introduction.split("\n")[0]}</p>
          </div>
          <Button asChild size="lg">
            <Link href={`/bible/study/${study.id}`}>
              {studyDone ? "Review study" : "Begin today's study"}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { href: "/bible/read", icon: BookOpen, label: "Read", text: "Every book and chapter" },
          { href: "/bible/plans", icon: Library, label: "Reading plans", text: "Guided journeys" },
          { href: "/bible/search", icon: Search, label: "Search", text: "Find any verse" },
          { href: "/bible/saved", icon: BookMarked, label: "Saved verses", text: "Your bookmarks" },
        ].map(({ href, icon: Icon, label, text }) => (
          <Link key={href} href={href} className="surface group p-4 transition-shadow hover:shadow-lift">
            <Icon className="size-5 text-sage" aria-hidden="true" />
            <p className="mt-3 font-medium group-hover:text-forest">{label}</p>
            <p className="text-xs text-muted-foreground">{text}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="plans-heading">
          <SectionHeading title="Your reading plans" action={<Link href="/bible/plans" className="text-sm font-medium text-forest hover:underline">Browse</Link>} />
          <span id="plans-heading" className="sr-only">Your reading plans</span>
          {enrollments && enrollments.length > 0 ? (
            <ul className="space-y-2">
              {enrollments.map((e) =>
                e.reading_plans ? (
                  <li key={e.reading_plans.slug}>
                    <Link href={`/bible/plans/${e.reading_plans.slug}`} className="surface flex items-center justify-between gap-3 p-4 hover:shadow-lift">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{e.reading_plans.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{e.status === "paused" ? "Paused" : e.reading_plans.summary}</span>
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                ) : null,
              )}
            </ul>
          ) : (
            <p className="surface p-5 text-sm text-muted-foreground">You haven&apos;t started a plan yet. A plan offers a gentle daily path through Scripture.</p>
          )}
        </section>

        <section aria-labelledby="history-heading">
          <SectionHeading title="Recently completed" action={<Link href="/bible/studies?view=history" className="text-sm font-medium text-forest hover:underline">History</Link>} />
          <span id="history-heading" className="sr-only">Recently completed studies</span>
          {history && history.length > 0 ? (
            <ul className="surface divide-y divide-border">
              {history.map((h) =>
                h.bible_studies ? (
                  <li key={h.bible_studies.id}>
                    <Link href={`/bible/study/${h.bible_studies.id}`} className="flex items-center gap-3 p-4 hover:bg-muted/40">
                      <CircleCheck className="size-4 shrink-0 text-success" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{h.bible_studies.title}</span>
                        <span className="block text-xs text-muted-foreground">{formatReference(refFromRow(h.bible_studies))}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">{formatShortDate(h.completed_at)}</span>
                    </Link>
                  </li>
                ) : null,
              )}
            </ul>
          ) : (
            <p className="surface p-5 text-sm text-muted-foreground">Studies you complete will appear here.</p>
          )}
        </section>
      </div>

      {verse ? (
        <section className="rounded-2xl border border-border bg-sage-soft/60 p-6">
          <p className="eyebrow">Verse of the day</p>
          <blockquote className="mt-2 font-heading text-xl leading-relaxed">{quoteVerse(verse.text)}</blockquote>
          <Link href={readerHref(verse.ref, verse.translationId)} className="mt-3 inline-block text-sm font-medium text-forest hover:underline">
            {verse.reference} · {verse.translationId}
          </Link>
        </section>
      ) : null}
    </div>
  );
}
