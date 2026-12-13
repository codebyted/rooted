"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Bookmark, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveVerse } from "@/app/actions/bible";
import { cn } from "@/lib/utils";

interface ReaderVerse {
  verse: number;
  text: string;
}

/** Tap verses to select a range, then save it to your bookmarks. */
export function ChapterReader({
  verses,
  bookId,
  bookName,
  chapter,
  translationId,
  highlight,
}: {
  verses: ReaderVerse[];
  bookId: number;
  bookName: string;
  chapter: number;
  translationId: string;
  highlight: [number, number] | null;
}) {
  const [selection, setSelection] = useState<[number, number] | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!highlight) return;
    document.getElementById(`v${highlight[0]}`)?.scrollIntoView({ block: "center" });
  }, [highlight]);

  const select = (verse: number) => {
    setSelection((current) => {
      if (!current) return [verse, verse];
      const [a, b] = current;
      if (a === b && a === verse) return null;
      if (verse < a) return [verse, b];
      if (verse > b) return [a, verse];
      return [verse, verse];
    });
  };

  const label = useMemo(() => {
    if (!selection) return "";
    const [a, b] = selection;
    return `${bookName} ${chapter}:${a}${b !== a ? `–${b}` : ""}`;
  }, [selection, bookName, chapter]);

  const save = () =>
    startTransition(async () => {
      if (!selection) return;
      const result = await saveVerse({ translationId, bookId, chapter, verseStart: selection[0], verseEnd: selection[1] });
      if (result.ok) {
        toast.success(result.message);
        setSelection(null);
      } else toast.error(result.error);
    });

  if (verses.length === 0) {
    return <p className="text-sm text-muted-foreground">This chapter isn&apos;t available in the selected translation.</p>;
  }

  return (
    <>
      <div className="scripture">
        <p>
          {verses.map((v) => {
            const selected = selection && v.verse >= selection[0] && v.verse <= selection[1];
            const highlighted = highlight && v.verse >= highlight[0] && v.verse <= highlight[1];
            return (
              <span
                key={v.verse}
                id={`v${v.verse}`}
                role="button"
                tabIndex={0}
                aria-pressed={Boolean(selected)}
                aria-label={`Verse ${v.verse}`}
                onClick={() => select(v.verse)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    select(v.verse);
                  }
                }}
                className={cn(
                  "cursor-pointer rounded-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  highlighted && "bg-earth-soft",
                  selected && "bg-sage-soft underline decoration-sage decoration-2 underline-offset-4",
                )}
              >
                <sup>{v.verse}</sup>
                {v.text}{" "}
              </span>
            );
          })}
        </p>
      </div>

      {selection ? (
        <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+0.75rem)] z-40 px-4 lg:bottom-6 lg:left-[16.5rem]">
          <div className="mx-auto flex max-w-md items-center gap-2 rounded-2xl border border-border bg-ivory p-2 pl-4 shadow-lift">
            <p className="min-w-0 flex-1 truncate text-sm font-medium" aria-live="polite">{label}</p>
            <Button size="sm" onClick={save} disabled={pending}>
              <Bookmark className="size-4" aria-hidden="true" />
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label="Clear selection" onClick={() => setSelection(null)}>
              <X className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
