import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TranslationSwitcher } from "@/components/bible/translation-switcher";
import { ChapterReader } from "@/components/bible/chapter-reader";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getBibleProvider } from "@/lib/bible/provider";
import { getBook, getBookBySlug } from "@/lib/bible/books";

export async function generateMetadata({ params }: PageProps<"/bible/read/[book]/[chapter]">): Promise<Metadata> {
  const { book, chapter } = await params;
  const b = getBookBySlug(book);
  return { title: b ? `${b.id === 19 ? "Psalm" : b.name} ${chapter}` : "Read" };
}

function parseHighlight(value: unknown): [number, number] | null {
  if (typeof value !== "string") return null;
  const m = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(value);
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  return b >= a ? [a, b] : null;
}

export default async function ChapterPage({ params, searchParams }: PageProps<"/bible/read/[book]/[chapter]">) {
  const viewer = await requireMember();
  const { book: slug, chapter: chapterParam } = await params;
  const query = await searchParams;
  const book = getBookBySlug(slug);
  const chapter = Number(chapterParam);
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) notFound();

  const supabase = await createClient();
  const provider = getBibleProvider(supabase);
  const translations = await provider.listTranslations();
  const requested = typeof query.t === "string" ? query.t : undefined;
  const translation = translations.find((t) => t.id === requested) ?? translations.find((t) => t.id === viewer.preferredTranslation) ?? translations[0];
  if (!translation) notFound();
  const verses = await provider.getChapter(translation.id, book.id, chapter);

  const tq = translation.id !== viewer.preferredTranslation ? `?t=${translation.id}` : "";
  const prev = chapter > 1 ? { slug: book.slug, chapter: chapter - 1, name: book.name } : (() => {
    const b = getBook(book.id - 1);
    return b ? { slug: b.slug, chapter: b.chapters, name: b.name } : null;
  })();
  const next = chapter < book.chapters ? { slug: book.slug, chapter: chapter + 1, name: book.name } : (() => {
    const b = getBook(book.id + 1);
    return b ? { slug: b.slug, chapter: 1, name: b.name } : null;
  })();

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
          verses={verses.map((v) => ({ verse: v.verse, text: v.text }))}
          bookId={book.id}
          bookName={book.id === 19 ? "Psalm" : book.name}
          chapter={chapter}
          translationId={translation.id}
          highlight={parseHighlight(query.v)}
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
