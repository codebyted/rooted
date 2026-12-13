import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import { dailyIndex } from "@/lib/dates";
import { formatReference, type PassageRef } from "@/lib/bible/references";
import { getBibleProvider } from "@/lib/bible/provider";

export interface VerseOfTheDay {
  ref: PassageRef;
  reference: string;
  text: string;
  theme: string;
  translationId: string;
}

export async function getVerseOfTheDay(
  supabase: ServerClient,
  today: string,
  translationId: string,
): Promise<VerseOfTheDay | null> {
  const { data: verses } = await supabase
    .from("daily_verses")
    .select("book_id, chapter, verse_start, verse_end, theme")
    .order("id");
  if (!verses || verses.length === 0) return null;
  const pick = verses[dailyIndex(today, verses.length)];
  const ref: PassageRef = {
    bookId: pick.book_id,
    chapterStart: pick.chapter,
    verseStart: pick.verse_start,
    chapterEnd: null,
    verseEnd: pick.verse_end !== pick.verse_start ? pick.verse_end : null,
  };
  const passage = await getBibleProvider(supabase).getPassage(translationId, ref);
  if (passage.length === 0) return null;
  return {
    ref,
    reference: formatReference(ref),
    text: passage.map((v) => v.text).join(" "),
    theme: pick.theme,
    translationId,
  };
}

export type StudySummary = {
  id: string;
  title: string;
  theme: string;
  topic: string;
  book_id: number;
  chapter_start: number;
  verse_start: number | null;
  chapter_end: number | null;
  verse_end: number | null;
  key_verse: string;
  introduction: string;
};

const STUDY_FIELDS = "id, title, theme, topic, book_id, chapter_start, verse_start, chapter_end, verse_end, key_verse, introduction";

/**
 * Today's study: one scheduled for this date if an administrator set one, otherwise
 * the published, undated studies rotate in order, one per day.
 */
export async function getTodaysStudy(supabase: ServerClient, today: string): Promise<StudySummary | null> {
  const { data: scheduled } = await supabase
    .from("bible_studies")
    .select(STUDY_FIELDS)
    .eq("status", "published")
    .eq("study_date", today)
    .maybeSingle();
  if (scheduled) return scheduled;

  const { data: rotation } = await supabase
    .from("bible_studies")
    .select(STUDY_FIELDS)
    .eq("status", "published")
    .is("study_date", null)
    .order("position")
    .order("created_at");
  if (!rotation || rotation.length === 0) return null;
  return rotation[dailyIndex(today, rotation.length)];
}
