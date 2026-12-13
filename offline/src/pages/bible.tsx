import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, BookMarked, BookOpen, ChevronLeft, ChevronRight, CircleCheck, Library, List, Quote, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { PageHeader, SectionHeading } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { SubNav } from "@/components/shared/sub-nav";
import { TranslationSwitcher } from "@/components/bible/translation-switcher";
import { ChapterReader } from "@/components/bible/chapter-reader";
import { PassageText } from "@/components/bible/passage-text";
import { SavedVerseCard } from "@/components/bible/saved-verse-card";
import { StudyWorkspace } from "@/components/bible/study-workspace";
import { PlanActions } from "@/components/bible/plan-actions";
import { PlanDays } from "@/components/bible/plan-days";
import { BIBLE_BOOKS, getBook, getBookBySlug } from "@/lib/bible/books";
import { formatReference, parseReference, readerHref, refFromRow } from "@/lib/bible/references";
import { formatShortDate } from "@/lib/dates";
import { plural } from "@/lib/format";
import { get, getAll } from "@offline/db/idb";
import type { PlanEnrollment, PlanProgress, SavedVerse, StudyNote } from "@offline/db/types";
import { useLive } from "@offline/data/live";
import { getViewer } from "@offline/data/profile";
import {
  getChapter,
  getPassage,
  getPlans,
  getStudies,
  getTodaysStudy,
  getTranslations,
  getVerseOfTheDay,
  resolveTranslation,
  searchVerses,
} from "@offline/data/content";
import { getPlanSummaries, getStudyCompletions } from "@offline/data/queries";
import { navigate } from "@offline/shims/navigation";
import { useTitle } from "@offline/ui/title";
import { NotFoundPage } from "@offline/ui/not-found";
import { quoteVerse } from "@/lib/bible/quote";

const SECTIONS = [
  { href: "/bible", label: "Today", exact: true },
  { href: "/bible/studies", label: "Studies" },
  { href: "/bible/plans", label: "Reading plans" },
  { href: "/bible/read", label: "Read" },
  { href: "/bible/search", label: "Search" },
  { href: "/bible/saved", label: "Saved" },
];

export function BibleLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SubNav items={SECTIONS} label="Bible sections" />
      {children}
    </>
  );
}

// ---------------------------------------------------------------- /bible

export function BibleHomePage() {
  useTitle("Bible");
  const data = useLive(async () => {
    const viewer = await getViewer();
    const [study, verse, completions, studies, plans] = await Promise.all([
      getTodaysStudy(viewer.today),
      getVerseOfTheDay(viewer.today, viewer.preferredTranslation),
      getStudyCompletions(),
      getStudies(),
      getPlanSummaries(),
    ]);
    const history = [...completions.entries()]
      .sort((a, b) => b[1].localeCompare(a[1]))
      .slice(0, 5)
      .map(([id, completedAt]) => ({ study: studies.find((s) => s.id === id), completedAt }))
      .filter((h) => h.study);
    const enrolled = plans.filter((p) => p.status === "active" || p.status === "paused").sort((a, b) => (b.startedAt ?? "").localeCompare(a.startedAt ?? ""));
    return { study, verse, studyDone: study ? completions.has(study.id) : false, history, enrolled };
  }, []);
  if (!data) return <PageSkeleton />;
  const { study, verse, studyDone, history, enrolled } = data;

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
          {enrolled.length > 0 ? (
            <ul className="space-y-2">
              {enrolled.map((p) => (
                <li key={p.slug}>
                  <Link href={`/bible/plans/${p.slug}`} className="surface flex items-center justify-between gap-3 p-4 hover:shadow-lift">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{p.status === "paused" ? "Paused" : p.summary}</span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="surface p-5 text-sm text-muted-foreground">You haven&apos;t started a plan yet. A plan offers a gentle daily path through Scripture.</p>
          )}
        </section>

        <section aria-labelledby="history-heading">
          <SectionHeading title="Recently completed" action={<Link href="/bible/studies?view=history" className="text-sm font-medium text-forest hover:underline">History</Link>} />
          <span id="history-heading" className="sr-only">Recently completed studies</span>
          {history.length > 0 ? (
            <ul className="surface divide-y divide-border">
              {history.map(({ study: s, completedAt }) =>
                s ? (
                  <li key={s.id}>
                    <Link href={`/bible/study/${s.id}`} className="flex items-center gap-3 p-4 hover:bg-muted/40">
                      <CircleCheck className="size-4 shrink-0 text-success" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{s.title}</span>
                        <span className="block text-xs text-muted-foreground">{formatReference(refFromRow(s))}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">{formatShortDate(completedAt)}</span>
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

// ---------------------------------------------------------------- /bible/read

export function ReadIndexPage() {
  useTitle("Read the Bible");
  const params = useSearchParams();
  const t = params.get("t");
  const suffix = t && /^[A-Za-z0-9]{2,16}$/.test(t) ? `?t=${t}` : "";
  const groups = [
    { label: "Old Testament", books: BIBLE_BOOKS.filter((b) => b.testament === "OT") },
    { label: "New Testament", books: BIBLE_BOOKS.filter((b) => b.testament === "NT") },
  ];
  return (
    <div className="space-y-8">
      <PageHeader title="Read" description="Choose a book to begin. Your place is a tap away." />
      {groups.map((group) => (
        <section key={group.label} aria-labelledby={group.label}>
          <h2 id={group.label} className="mb-3 text-lg font-semibold">{group.label}</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {group.books.map((book) => (
              <li key={book.id}>
                <Link href={`/bible/read/${book.slug}/1${suffix}`} className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-3 text-sm transition-colors hover:border-sage hover:bg-sage-soft/50">
                  <span className="font-medium">{book.name}</span>
                  <span className="text-xs text-muted-foreground">{book.chapters}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function parseHighlight(value: string | null): [number, number] | null {
  if (!value) return null;
  const m = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(value);
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  return b >= a ? [a, b] : null;
}

export function ChapterPage({ slug, chapterParam }: { slug: string; chapterParam: string }) {
  const params = useSearchParams();
  const requested = params.get("t");
  const book = getBookBySlug(slug);
  const chapter = Number(chapterParam);
  const valid = Boolean(book) && Number.isInteger(chapter) && chapter >= 1 && chapter <= (book?.chapters ?? 0);
  useTitle(book ? `${book.id === 19 ? "Psalm" : book.name} ${chapter}` : "Read");

  const data = useLive(async () => {
    if (!book || !valid) return null;
    const viewer = await getViewer();
    const [translations, translation] = await Promise.all([getTranslations(), resolveTranslation(requested, viewer.preferredTranslation)]);
    const verses = await getChapter(translation.id, book.id, chapter);
    return { viewer, translations, translation, verses };
  }, [slug, chapter, requested]);

  if (!valid || !book) return <NotFoundPage />;
  if (data === undefined) return <PageSkeleton />;
  if (!data) return <NotFoundPage />;
  const { viewer, translations, translation, verses } = data;

  const tq = translation.id !== viewer.preferredTranslation ? `?t=${translation.id}` : "";
  const prevBook = getBook(book.id - 1);
  const nextBook = getBook(book.id + 1);
  const prev = chapter > 1 ? { slug: book.slug, chapter: chapter - 1, name: book.name } : prevBook ? { slug: prevBook.slug, chapter: prevBook.chapters, name: prevBook.name } : null;
  const next = chapter < book.chapters ? { slug: book.slug, chapter: chapter + 1, name: book.name } : nextBook ? { slug: nextBook.slug, chapter: 1, name: nextBook.name } : null;

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{book.testament === "OT" ? "Old Testament" : "New Testament"}</p>
          <h1 className="text-[2rem] font-semibold">
            {book.id === 19 ? "Psalm" : book.name} {chapter}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/bible/read${tq}`}>
              <List className="size-4" aria-hidden="true" /> Books
            </Link>
          </Button>
          <TranslationSwitcher translations={translations} value={translation.id} />
        </div>
      </header>

      <nav aria-label="Chapters" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ol className="flex w-max gap-1">
          {Array.from({ length: book.chapters }, (_, i) => i + 1).map((c) => (
            <li key={c}>
              <Link
                href={`/bible/read/${book.slug}/${c}${tq}`}
                aria-current={c === chapter ? "page" : undefined}
                className={`grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm tabular-nums ${c === chapter ? "bg-forest text-ivory" : "text-muted-foreground hover:bg-muted"}`}
              >
                {c}
              </Link>
            </li>
          ))}
        </ol>
      </nav>

      <section className="surface p-5 sm:p-8">
        <p className="mb-4 text-xs text-muted-foreground">Tap a verse to select it; tap another to select a range.</p>
        <ChapterReader
          key={`${book.id}-${chapter}-${translation.id}`}
          verses={verses.map((v) => ({ verse: v.verse, text: v.text }))}
          bookId={book.id}
          bookName={book.id === 19 ? "Psalm" : book.name}
          chapter={chapter}
          translationId={translation.id}
          highlight={parseHighlight(params.get("v"))}
        />
      </section>

      <footer className="flex items-center justify-between gap-3">
        {prev ? (
          <Button asChild variant="outline">
            <Link href={`/bible/read/${prev.slug}/${prev.chapter}${tq}`}>
              <ChevronLeft className="size-4" aria-hidden="true" /> {prev.name} {prev.chapter}
            </Link>
          </Button>
        ) : <span />}
        {next ? (
          <Button asChild variant="outline">
            <Link href={`/bible/read/${next.slug}/${next.chapter}${tq}`}>
              {next.name} {next.chapter} <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        ) : <span />}
      </footer>
      <p className="text-center text-xs text-muted-foreground">
        {translation.name}. {translation.attribution ?? translation.license}
      </p>
    </article>
  );
}

// ---------------------------------------------------------------- /bible/search

const PAGE_SIZE = 25;

function highlight(text: string, query: string) {
  const words = query
    .toLowerCase()
    .replace(/["'“”]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["and", "the", "or", "not"].includes(w))
    .map((w) => w.replace(/[^a-z]/g, ""))
    .filter(Boolean);
  if (words.length === 0) return text;
  const pattern = new RegExp(`\\b(${words.map((w) => `${w}\\w*`).join("|")})`, "gi");
  return text.split(pattern).map((part, i) => (i % 2 === 1 ? <mark key={i} className="rounded bg-earth-soft px-0.5 text-foreground">{part}</mark> : part));
}

export function SearchPage() {
  useTitle("Search Scripture");
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim().slice(0, 120);
  const testamentParam = params.get("testament");
  const testament = testamentParam === "OT" || testamentParam === "NT" ? testamentParam : undefined;
  const page = Math.max(1, Math.min(Number(params.get("page")) || 1, 200));
  const requested = params.get("t");

  const data = useLive(async () => {
    const viewer = await getViewer();
    const translations = await getTranslations();
    const translation = translations.find((t) => t.id === requested)?.id ?? viewer.preferredTranslation;
    const ref = q ? parseReference(q) : null;
    if (ref) {
      navigate(readerHref(ref, translation), { replace: true });
      return null;
    }
    const results = q.length >= 2 ? await searchVerses(translation, q, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, testament }) : null;
    return { translations, translation, results };
  }, [q, testament, page, requested]);

  const [draft, setDraft] = useState({ q, testament: testament ?? "", t: requested ?? "" });
  if (!data) return <PageSkeleton />;
  const { translations, translation, results } = data;

  const qs = (overrides: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q, t: translation, testament, page, ...overrides };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && !(k === "page" && v === 1)) p.set(k, String(v));
    return `/bible/search?${p.toString()}`;
  };
  const totalPages = results ? Math.ceil(results.total / PAGE_SIZE) : 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Search Scripture" description="Search by keyword, or jump to a reference such as John 15:5 or Psalm 23." />
      <form
        className="surface grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto_auto]"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const p = new URLSearchParams();
          if (draft.q.trim()) p.set("q", draft.q.trim());
          if (draft.testament) p.set("testament", draft.testament);
          p.set("t", draft.t || translation);
          navigate(`/bible/search?${p.toString()}`);
        }}
      >
        <label htmlFor="q" className="sr-only">Search words or reference</label>
        <Input id="q" name="q" value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} placeholder="e.g. peace, “living water”, Romans 8:28" autoComplete="off" enterKeyHint="search" />
        <select name="testament" value={draft.testament} onChange={(e) => setDraft({ ...draft, testament: e.target.value })} aria-label="Testament" className="h-11 rounded-xl border border-input bg-card px-3 text-sm">
          <option value="">Whole Bible</option>
          <option value="OT">Old Testament</option>
          <option value="NT">New Testament</option>
        </select>
        <select name="t" value={draft.t || translation} onChange={(e) => setDraft({ ...draft, t: e.target.value })} aria-label="Translation" className="h-11 rounded-xl border border-input bg-card px-3 text-sm">
          {translations.map((t) => (
            <option key={t.id} value={t.id}>{t.id}</option>
          ))}
        </select>
        <Button type="submit" className="h-11">
          <Search className="size-4" aria-hidden="true" /> Search
        </Button>
      </form>

      {results ? (
        results.hits.length === 0 ? (
          <EmptyState icon={Search} title="No verses found" description="Try fewer or different words. Quotes search for an exact phrase." />
        ) : (
          <section aria-labelledby="results-heading" className="space-y-3">
            <h2 id="results-heading" className="text-sm text-muted-foreground" aria-live="polite">
              {results.total.toLocaleString()} {results.total === 1 ? "verse" : "verses"} for “{q.replace(/["“”]/g, "")}” in {translation}
            </h2>
            <ul className="surface divide-y divide-border">
              {results.hits.map((hit) => {
                const book = getBook(hit.bookId);
                return (
                  <li key={`${hit.bookId}-${hit.chapter}-${hit.verse}`}>
                    <Link href={`/bible/read/${book?.slug}/${hit.chapter}?v=${hit.verse}&t=${translation}`} className="block p-4 hover:bg-muted/40">
                      <p className="text-sm font-semibold text-forest">
                        {book?.name} {hit.chapter}:{hit.verse}
                      </p>
                      <p className="mt-1 font-serif leading-relaxed">{highlight(hit.text, q)}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {totalPages > 1 ? (
              <nav aria-label="Search results pages" className="flex items-center justify-between">
                {page > 1 ? <Button asChild variant="outline"><Link href={qs({ page: page - 1 })}>Previous</Link></Button> : <span />}
                <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
                {page < totalPages ? <Button asChild variant="outline"><Link href={qs({ page: page + 1 })}>Next</Link></Button> : <span />}
              </nav>
            ) : null}
          </section>
        )
      ) : !q ? (
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="text-muted-foreground">Try:</span>
          {["peace", "\"fear not\"", "grace", "Psalm 23", "John 15:5", "shepherd"].map((s) => (
            <Link
              key={s}
              href={`/bible/search?q=${encodeURIComponent(s)}`}
              onClick={() => setDraft({ ...draft, q: s })}
              className="rounded-full border border-input bg-card px-3 py-1 hover:bg-muted"
            >
              {s}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- /bible/saved

export function SavedVersesPage() {
  useTitle("Saved verses");
  const saved = useLive(async () => (await getAll<SavedVerse>("savedVerses")).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), []);
  if (!saved) return <PageSkeleton />;
  return (
    <div>
      <PageHeader title="Saved verses" description="Verses you've treasured, with your notes. They stay on this phone." />
      {saved.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="No saved verses yet"
          description="While reading, tap a verse and choose Save to keep it here."
          action={<Button asChild><Link href="/bible/read">Open the Bible</Link></Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {saved.map((s) => {
            const ref = { bookId: s.bookId, chapterStart: s.chapter, verseStart: s.verseStart, chapterEnd: null, verseEnd: s.verseEnd !== s.verseStart ? s.verseEnd : null };
            return (
              <SavedVerseCard
                key={s.id}
                id={s.id}
                reference={formatReference(ref)}
                href={readerHref(ref, s.translationId)}
                text={s.text}
                translationId={s.translationId}
                note={s.note}
                savedOn={formatShortDate(s.createdAt)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- /bible/studies

export function StudiesPage() {
  useTitle("Bible studies");
  const params = useSearchParams();
  const view = params.get("view") === "history" ? "history" : "all";
  const theme = params.get("theme") ?? "";
  const data = useLive(async () => ({ studies: await getStudies(), completedAt: await getStudyCompletions() }), []);
  if (!data) return <PageSkeleton />;
  const { studies, completedAt } = data;
  const themes = [...new Set(studies.map((s) => s.theme).filter(Boolean))].sort();
  let list = studies;
  if (view === "history") list = list.filter((s) => completedAt.has(s.id)).sort((a, b) => (completedAt.get(b.id) ?? "").localeCompare(completedAt.get(a.id) ?? ""));
  if (theme) list = list.filter((s) => s.theme === theme);

  return (
    <div>
      <PageHeader title="Bible studies" description={`${completedAt.size} of ${studies.length} studies completed. Each takes about fifteen minutes.`} />
      <SubNav
        label="Study views"
        items={[
          { href: "/bible/studies", label: "All studies", active: view === "all" },
          { href: "/bible/studies?view=history", label: "My history", active: view === "history" },
        ]}
      />
      {themes.length > 1 && view === "all" ? (
        <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter by theme">
          <Link href="/bible/studies" className={`rounded-full border px-3.5 py-1.5 text-sm ${!theme ? "border-forest bg-forest text-ivory" : "border-input bg-card hover:bg-muted"}`}>
            All themes
          </Link>
          {themes.map((t) => (
            <Link key={t} href={`/bible/studies?theme=${encodeURIComponent(t)}`} className={`rounded-full border px-3.5 py-1.5 text-sm ${theme === t ? "border-forest bg-forest text-ivory" : "border-input bg-card hover:bg-muted"}`}>
              {t}
            </Link>
          ))}
        </div>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          icon={Library}
          title={view === "history" ? "No completed studies yet" : "No studies here yet"}
          description={view === "history" ? "When you complete a study, it will be kept here with your notes." : "Try another theme."}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((s) => {
            const done = completedAt.get(s.id);
            return (
              <li key={s.id}>
                <Link href={`/bible/study/${s.id}`} className="surface flex h-full flex-col p-5 transition-shadow hover:shadow-lift">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {s.theme ? <p className="eyebrow mb-1">{s.theme}</p> : null}
                      <h2 className="text-lg leading-snug font-semibold">{s.title}</h2>
                    </div>
                    {done ? <CircleCheck className="size-5 shrink-0 text-success" aria-label="Completed" /> : null}
                  </div>
                  <p className="mt-1 text-sm font-medium text-sage">{formatReference(refFromRow(s))}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{s.introduction}</p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-3">
                    {s.topic ? <Badge variant="outline">{s.topic}</Badge> : null}
                    {done ? <Badge variant="secondary">Completed {formatShortDate(done)}</Badge> : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- /bible/study/:id

export function StudyPage({ id }: { id: string }) {
  const params = useSearchParams();
  const requested = params.get("t");
  const data = useLive(async () => {
    const study = (await getStudies()).find((s) => s.id === id);
    if (!study) return null;
    const viewer = await getViewer();
    const [translations, translation, notes, completion] = await Promise.all([
      getTranslations(),
      resolveTranslation(requested, viewer.preferredTranslation),
      get<StudyNote>("studyNotes", id),
      getStudyCompletions(),
    ]);
    const verses = await getPassage(translation.id, refFromRow(study));
    return { study, translations, translation, notes, completed: completion.has(id), verses };
  }, [id, requested]);
  useTitle(data?.study.title ?? "Study");
  if (data === undefined) return <PageSkeleton />;
  if (!data) return <NotFoundPage />;
  const { study, translations, translation, notes, completed, verses } = data;
  const ref = refFromRow(study);

  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <Link href="/bible/studies" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> All studies
      </Link>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {study.theme ? <Badge variant="secondary">{study.theme}</Badge> : null}
          {study.topic ? <Badge variant="outline">{study.topic}</Badge> : null}
        </div>
        <h1 className="text-[2rem] leading-tight font-semibold">{study.title}</h1>
        <p className="font-medium text-sage">{formatReference(ref)}</p>
      </header>

      {study.introduction ? (
        <section aria-label="Introduction" className="space-y-3 text-[1.02rem] leading-relaxed text-foreground/90">
          {study.introduction.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </section>
      ) : null}

      <section aria-labelledby="passage-heading" className="surface space-y-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="passage-heading" className="flex items-center gap-2 text-lg font-semibold">
            <BookOpen className="size-5 text-sage" aria-hidden="true" />
            {formatReference(ref)}
          </h2>
          <TranslationSwitcher translations={translations} value={translation.id} />
        </div>
        <PassageText verses={verses} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>{translation.name}</span>
          <Link href={readerHref(ref, translation.id)} className="font-medium text-forest hover:underline">
            Read the full chapter
          </Link>
        </div>
      </section>

      {study.key_verse ? (
        <aside className="flex gap-3 rounded-2xl bg-earth-soft p-5">
          <Quote className="mt-0.5 size-5 shrink-0 text-earth" aria-hidden="true" />
          <div>
            <p className="eyebrow mb-1">Key verse</p>
            <p className="font-heading text-lg">{study.key_verse}</p>
          </div>
        </aside>
      ) : null}

      <StudyWorkspace
        key={study.id}
        studyId={study.id}
        questions={study.questions}
        completed={completed}
        suggestedKeyVerse={study.key_verse || "e.g. John 15:5"}
        initial={{
          answers: notes?.answers ?? {},
          reflection: notes?.reflection ?? "",
          application: notes?.application ?? "",
          keyVerse: notes?.keyVerse ?? "",
        }}
      />
    </article>
  );
}

// ---------------------------------------------------------------- /bible/plans

const STATUS_LABEL = { active: "In progress", paused: "Paused", completed: "Completed" } as const;

export function PlansPage() {
  useTitle("Reading plans");
  const plans = useLive(async () => (await getPlanSummaries()).sort((a, b) => a.title.localeCompare(b.title)), []);
  if (!plans) return <PageSkeleton />;
  return (
    <div>
      <PageHeader title="Reading plans" description="Guided journeys through Scripture. Start one, pause any time, and pick up where you left off." />
      {plans.length === 0 ? (
        <EmptyState icon={Library} title="No plans yet" description="Reading plans come with app updates." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {plans.map((plan) => (
            <li key={plan.id}>
              <Link href={`/bible/plans/${plan.slug}`} className="surface flex h-full flex-col p-5 transition-shadow hover:shadow-lift">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {plan.category ? <p className="eyebrow mb-1">{plan.category}</p> : null}
                    <h2 className="text-lg font-semibold">{plan.title}</h2>
                  </div>
                  {plan.status ? <Badge variant={plan.status === "completed" ? "secondary" : "outline"}>{STATUS_LABEL[plan.status]}</Badge> : null}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{plan.summary}</p>
                <div className="mt-auto space-y-2 pt-4">
                  {plan.status ? <Progress value={plan.total ? (plan.done / plan.total) * 100 : 0} aria-label={`${plan.done} of ${plan.total} days complete`} /> : null}
                  <p className="text-xs text-muted-foreground">{plan.status ? `${plan.done} of ${plural(plan.total, "day")}` : plural(plan.total, "day")}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PlanPage({ slug }: { slug: string }) {
  const data = useLive(async () => {
    const plan = (await getPlans()).find((p) => p.slug === slug);
    if (!plan) return null;
    const [viewer, enrollment, progress] = await Promise.all([getViewer(), get<PlanEnrollment>("planEnrollments", plan.id), getAll<PlanProgress>("planProgress")]);
    return { plan, viewer, enrollment: enrollment ?? null, done: new Set(progress.filter((p) => p.planId === plan.id).map((p) => p.id)) };
  }, [slug]);
  useTitle(data?.plan.title ?? "Reading plan");
  if (data === undefined) return <PageSkeleton />;
  if (!data) return <NotFoundPage />;
  const { plan, viewer, enrollment, done } = data;
  const total = plan.days.length;
  const status = enrollment?.status ?? null;
  const views = plan.days.map((d) => {
    const ref = refFromRow(d);
    return {
      id: d.id,
      dayNumber: d.day_number,
      title: d.title,
      reference: formatReference(ref),
      href: readerHref(ref, viewer.preferredTranslation),
      prompt: d.reflection_prompt,
      done: done.has(d.id),
    };
  });
  const next = views.find((d) => !d.done)?.id ?? null;
  const doneCount = views.filter((d) => d.done).length;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Link href="/bible/plans" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> All plans
      </Link>
      <header className="space-y-4">
        <div className="space-y-2">
          {plan.category ? <Badge variant="secondary">{plan.category}</Badge> : null}
          <h1 className="text-[2rem] leading-tight font-semibold">{plan.title}</h1>
          <p className="text-muted-foreground">{plan.summary}</p>
        </div>
        {plan.description ? (
          <div className="space-y-3 leading-relaxed text-foreground/90">
            {plan.description.split(/\n{2,}/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        ) : null}
        {status && enrollment ? (
          <div className="surface space-y-2 p-4">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{status === "completed" ? "Completed" : status === "paused" ? "Paused" : "In progress"}</span>
              <span className="text-muted-foreground">
                {doneCount} of {total} days
              </span>
            </div>
            <Progress value={total ? (doneCount / total) * 100 : 0} aria-label="Plan progress" />
            <p className="text-xs text-muted-foreground">
              Started {formatShortDate(enrollment.startedAt)}
              {enrollment.completedAt ? ` · finished ${formatShortDate(enrollment.completedAt)}` : ""}
            </p>
          </div>
        ) : null}
        <PlanActions planId={plan.id} status={status} />
      </header>

      <section aria-labelledby="days-heading" className="space-y-3">
        <h2 id="days-heading" className="text-xl font-semibold">Daily readings</h2>
        {status === "paused" ? <p className="text-sm text-muted-foreground">Resume the plan to keep marking readings.</p> : null}
        {!status ? <p className="text-sm text-muted-foreground">Start the plan to track your readings. You can read any day now.</p> : null}
        <PlanDays days={views} canTrack={status === "active" || status === "completed"} nextDayId={status ? next : null} />
      </section>
    </div>
  );
}
