import type { Metadata } from "next";
import Link from "next/link";
import { BookMarked } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { SavedVerseCard } from "@/components/bible/saved-verse-card";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatReference, readerHref } from "@/lib/bible/references";
import { formatShortDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Saved verses" };

export default async function SavedVersesPage() {
  await requireMember();
  const supabase = await createClient();
  const { data: saved } = await supabase
    .from("saved_verses")
    .select("id, translation_id, book_id, chapter, verse_start, verse_end, text_snapshot, note, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <div>
      <PageHeader title="Saved verses" description="Verses you've treasured, with your notes. Only you can see these." />
      {!saved?.length ? (
        <EmptyState
          icon={BookMarked}
          title="No saved verses yet"
          description="While reading, tap a verse and choose Save to keep it here."
          action={<Button asChild><Link href="/bible/read">Open the Bible</Link></Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {saved.map((s) => {
            const ref = { bookId: s.book_id, chapterStart: s.chapter, verseStart: s.verse_start, chapterEnd: null, verseEnd: s.verse_end !== s.verse_start ? s.verse_end : null };
            return (
              <SavedVerseCard
                key={s.id}
                id={s.id}
                reference={formatReference(ref)}
                href={readerHref(ref, s.translation_id)}
                text={s.text_snapshot}
                translationId={s.translation_id}
                note={s.note}
                savedOn={formatShortDate(s.created_at)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
