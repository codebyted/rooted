import type { Verse } from "@/lib/bible/provider";
import { getBook } from "@/lib/bible/books";

/** Renders verses as flowing text with superscript numbers, headed by chapter when a passage spans several. */
export function PassageText({ verses, highlight }: { verses: Verse[]; highlight?: Set<number> }) {
  if (verses.length === 0) {
    return <p className="text-sm text-muted-foreground">This passage isn&apos;t available in the selected translation.</p>;
  }
  const chapters = new Map<number, Verse[]>();
  for (const v of verses) chapters.set(v.chapter, [...(chapters.get(v.chapter) ?? []), v]);
  const multi = chapters.size > 1;
  const bookName = getBook(verses[0].bookId)?.name ?? "";

  return (
    <div className="scripture space-y-4">
      {[...chapters.entries()].map(([chapter, list]) => (
        <section key={chapter} aria-label={`${bookName} chapter ${chapter}`}>
          {multi ? <h3 className="mb-2 font-sans text-xs font-semibold tracking-[0.12em] text-earth uppercase">Chapter {chapter}</h3> : null}
          <p>
            {list.map((v) => (
              <span key={v.verse} className={highlight?.has(v.verse) ? "rounded bg-sage-soft px-0.5" : undefined}>
                <sup>{v.verse}</sup>
                {v.text}{" "}
              </span>
            ))}
          </p>
        </section>
      ))}
    </div>
  );
}
