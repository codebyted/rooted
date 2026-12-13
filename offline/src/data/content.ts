// Content shipped inside the app (offline/public/content, made by `npm run offline:content`):
// public-domain Scripture, Bible studies, reading plans and the verse-of-the-day list.
// Nothing here is generated: if a passage is missing, callers get an empty list.
import type { SearchHit, Translation, Verse } from "@/lib/bible/provider";
import { inPassage, formatReference, type PassageRef } from "@/lib/bible/references";
import { BIBLE_BOOKS } from "@/lib/bible/books";
import { dailyIndex } from "@/lib/dates";

export interface StudyContent {
  id: string;
  title: string;
  theme: string;
  topic: string;
  book_id: number;
  chapter_start: number;
  verse_start: number | null;
  chapter_end: number | null;
  verse_end: number | null;
  introduction: string;
  key_verse: string;
  study_date: string | null;
  position: number;
  questions: { id: string; question: string }[];
}

export interface PlanDayContent {
  id: string;
  day_number: number;
  title: string;
  book_id: number;
  chapter_start: number;
  verse_start: number | null;
  chapter_end: number | null;
  verse_end: number | null;
  reflection_prompt: string;
}

export interface PlanContent {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  days: PlanDayContent[];
}

export interface DailyVerse {
  bookId: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  theme: string;
}

export interface Reference {
  pointRules: { key: string; label: string; description: string; points: number; is_active: boolean }[];
  achievements: { key: string; name: string; description: string; icon: string; criteria: string; threshold: number; position: number }[];
  habitDefinitions: { key: string; name: string; description: string; icon: string; point_rule_key: string | null; default_position: number }[];
}

type BookFile = Record<string, [number, string][]>;

const cache = new Map<string, Promise<unknown>>();

function load<T>(path: string): Promise<T> {
  let pending = cache.get(path);
  if (!pending) {
    pending = fetch(`/content/${path}`).then((response) => {
      if (!response.ok) throw new Error(`Missing content: ${path}`);
      return response.json();
    });
    pending.catch(() => cache.delete(path));
    cache.set(path, pending);
  }
  return pending as Promise<T>;
}

export const getTranslations = () => load<Translation[]>("translations.json");
export const getStudies = () => load<StudyContent[]>("studies.json");
export const getPlans = () => load<PlanContent[]>("plans.json");
export const getDailyVerses = () => load<DailyVerse[]>("daily-verses.json");
export const getReference = () => load<Reference>("reference.json");

/** The translation to use: the requested one if it exists, else the preferred one, else the default. */
export async function resolveTranslation(requested: string | null | undefined, preferred: string): Promise<Translation> {
  const translations = await getTranslations();
  return (
    translations.find((t) => t.id === requested) ??
    translations.find((t) => t.id === preferred) ??
    translations.find((t) => t.isDefault) ??
    translations[0]
  );
}

async function getBookFile(translationId: string, bookId: number): Promise<BookFile> {
  if (!/^[A-Z0-9]{2,10}$/.test(translationId) || !Number.isInteger(bookId) || bookId < 1 || bookId > 66) return {};
  try {
    return await load<BookFile>(`bible/${translationId}/${bookId}.json`);
  } catch {
    return {};
  }
}

export async function getChapter(translationId: string, bookId: number, chapter: number): Promise<Verse[]> {
  const file = await getBookFile(translationId, bookId);
  return (file[chapter] ?? []).map(([verse, text]) => ({ bookId, chapter, verse, text }));
}

const MAX_PASSAGE_CHAPTERS = 10;

export async function getPassage(translationId: string, ref: PassageRef): Promise<Verse[]> {
  const file = await getBookFile(translationId, ref.bookId);
  const last = Math.min(ref.chapterEnd ?? ref.chapterStart, ref.chapterStart + MAX_PASSAGE_CHAPTERS - 1);
  const verses: Verse[] = [];
  for (let chapter = ref.chapterStart; chapter <= last; chapter++) {
    for (const [verse, text] of file[chapter] ?? []) verses.push({ bookId: ref.bookId, chapter, verse, text });
  }
  return verses.filter((v) => inPassage(v, ref));
}

// ---------------------------------------------------------------- search

const STOP_WORDS = new Set(["and", "the", "or", "not", "of", "to", "a", "an", "in", "is", "it"]);

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Turns a query into tests every verse must pass. Quoted text must appear as a phrase;
 * each other word must start a word in the verse ("love" also finds "loved", "loveth").
 * Short and very common words are ignored, as the website's search does.
 */
export function buildMatcher(query: string): ((text: string) => boolean) | null {
  const tests: RegExp[] = [];
  const phrases = [...query.matchAll(/"([^"]+)"|“([^”]+)”/g)].map((m) => (m[1] ?? m[2]).trim()).filter(Boolean);
  for (const phrase of phrases) {
    const words = phrase.split(/\s+/).map(escape);
    tests.push(new RegExp(`\\b${words.join("[\\s,;:.!?'’-]+")}\\b`, "i"));
  }
  const rest = query.replace(/"[^"]*"|“[^”]*”/g, " ");
  for (const raw of rest.split(/\s+/)) {
    const word = raw.toLowerCase().replace(/[^a-z0-9’']/g, "");
    if (word.length < 2 || STOP_WORDS.has(word)) continue;
    tests.push(new RegExp(`\\b${escape(word)}`, "i"));
  }
  if (tests.length === 0) return null;
  return (text) => tests.every((test) => test.test(text));
}

export async function searchVerses(
  translationId: string,
  query: string,
  options: { limit?: number; offset?: number; testament?: "OT" | "NT" } = {},
): Promise<{ hits: SearchHit[]; total: number }> {
  const matches = buildMatcher(query);
  if (!matches) return { hits: [], total: 0 };
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 50);
  const offset = Math.max(options.offset ?? 0, 0);
  const books = BIBLE_BOOKS.filter((b) => !options.testament || b.testament === options.testament);
  const files = await Promise.all(books.map((b) => getBookFile(translationId, b.id)));

  const hits: SearchHit[] = [];
  let total = 0;
  books.forEach((book, i) => {
    const file = files[i];
    const chapters = Object.keys(file).map(Number).sort((a, b) => a - b);
    for (const chapter of chapters) {
      for (const [verse, text] of file[chapter]) {
        if (!matches(text)) continue;
        if (total >= offset && hits.length < limit) hits.push({ bookId: book.id, chapter, verse, text, translationId });
        total++;
      }
    }
  });
  return { hits, total };
}

// ---------------------------------------------------------------- daily content

export interface VerseOfTheDay {
  ref: PassageRef;
  reference: string;
  text: string;
  theme: string;
  translationId: string;
}

export async function getVerseOfTheDay(today: string, translationId: string): Promise<VerseOfTheDay | null> {
  const verses = await getDailyVerses();
  if (verses.length === 0) return null;
  const pick = verses[dailyIndex(today, verses.length)];
  const ref: PassageRef = {
    bookId: pick.bookId,
    chapterStart: pick.chapter,
    verseStart: pick.verseStart,
    chapterEnd: null,
    verseEnd: pick.verseEnd !== pick.verseStart ? pick.verseEnd : null,
  };
  const passage = await getPassage(translationId, ref);
  if (passage.length === 0) return null;
  return { ref, reference: formatReference(ref), text: passage.map((v) => v.text).join(" "), theme: pick.theme, translationId };
}

/** A study scheduled for today if there is one, otherwise the undated studies in turn, one a day. */
export async function getTodaysStudy(today: string): Promise<StudyContent | null> {
  const studies = await getStudies();
  const scheduled = studies.find((s) => s.study_date === today);
  if (scheduled) return scheduled;
  const rotation = studies.filter((s) => !s.study_date);
  return rotation.length ? rotation[dailyIndex(today, rotation.length)] : null;
}
