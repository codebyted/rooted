import { findBook, getBook, type BibleBook } from "@/lib/bible/books";

/** A contiguous passage. Verse fields are null when whole chapters are meant. */
export interface PassageRef {
  bookId: number;
  chapterStart: number;
  verseStart: number | null;
  chapterEnd: number | null;
  verseEnd: number | null;
}


/**
 * Parse references such as "John 3:16", "1 Cor 13:4-7", "Psalm 23", "Genesis 1-2",
 * "John 3:16-4:2" or "Rom. 8:28–30". Returns null when the text is not a reference
 * or points outside the book's chapters.
 */
export function parseReference(input: string): PassageRef | null {
  const text = input.trim().replace(/\s+/g, " ");
  const match = /^((?:[123]|i{1,3}|first|second|third)?\s?[a-z][a-z .]*?)\s*(\d+)(?:\s*[:.]\s*(\d+))?(?:\s*[-–—]\s*(\d+)(?:\s*[:.]\s*(\d+))?)?$/i.exec(
    text,
  );
  if (!match) {
    const bookOnly = findBook(text);
    return bookOnly ? { bookId: bookOnly.id, chapterStart: 1, verseStart: null, chapterEnd: null, verseEnd: null } : null;
  }
  const [, bookText, c1, v1, x2, y2] = match;
  const book = findBook(bookText);
  if (!book) return null;

  const chapterStart = Number(c1);
  let verseStart: number | null = v1 ? Number(v1) : null;
  let chapterEnd: number | null = null;
  let verseEnd: number | null = null;

  if (x2 !== undefined) {
    if (y2 !== undefined) {
      // c1:v1-x2:y2 (or c1-x2:y2, treated as starting at verse 1)
      chapterEnd = Number(x2);
      verseEnd = Number(y2);
      verseStart = verseStart ?? 1;
    } else if (verseStart !== null) {
      // c1:v1-x2 -> verses within one chapter
      verseEnd = Number(x2);
    } else {
      // c1-x2 -> chapter range
      chapterEnd = Number(x2);
    }
  }

  // Single-chapter books: "Jude 3" means verse 3.
  if (book.chapters === 1 && verseStart === null && chapterEnd === null && chapterStart > 1) {
    return { bookId: book.id, chapterStart: 1, verseStart: chapterStart, chapterEnd: null, verseEnd: null };
  }

  const ref: PassageRef = { bookId: book.id, chapterStart, verseStart, chapterEnd, verseEnd };
  return isValidRef(ref, book) ? normaliseRef(ref) : null;
}

function isValidRef(ref: PassageRef, book: BibleBook): boolean {
  const endChapter = ref.chapterEnd ?? ref.chapterStart;
  if (ref.chapterStart < 1 || ref.chapterStart > book.chapters) return false;
  if (endChapter < ref.chapterStart || endChapter > book.chapters) return false;
  if (ref.verseStart !== null && ref.verseStart < 1) return false;
  if (ref.verseEnd !== null) {
    if (ref.verseEnd < 1) return false;
    if (endChapter === ref.chapterStart && ref.verseStart !== null && ref.verseEnd < ref.verseStart) return false;
  }
  return true;
}

function normaliseRef(ref: PassageRef): PassageRef {
  if (ref.chapterEnd === ref.chapterStart) {
    return { ...ref, chapterEnd: null };
  }
  if (ref.verseEnd !== null && ref.verseEnd === ref.verseStart && ref.chapterEnd === null) {
    return { ...ref, verseEnd: null };
  }
  return ref;
}

/** "John 3:16–18", "Psalms 23", "Genesis 1–2", "John 3:16–4:2". */
export function formatReference(ref: PassageRef, options: { abbreviate?: boolean } = {}): string {
  const book = getBook(ref.bookId);
  if (!book) return "";
  const { chapterStart: c1, verseStart: v1, chapterEnd: c2, verseEnd: v2 } = ref;
  // A single psalm reads "Psalm 23", several read "Psalms 120–134".
  const singlePsalm = book.id === 19 && (c2 === null || c2 === c1);
  const name = options.abbreviate ? book.abbreviation : singlePsalm ? "Psalm" : book.name;

  if (book.chapters === 1 && v1 !== null && c2 === null) {
    return v2 !== null ? `${name} ${v1}–${v2}` : `${name} ${v1}`;
  }
  if (v1 === null) {
    return c2 !== null && c2 !== c1 ? `${name} ${c1}–${c2}` : `${name} ${c1}`;
  }
  if (c2 !== null && c2 !== c1) {
    return `${name} ${c1}:${v1}–${c2}:${v2 ?? ""}`.replace(/:$/, "");
  }
  return v2 !== null && v2 !== v1 ? `${name} ${c1}:${v1}–${v2}` : `${name} ${c1}:${v1}`;
}

/** Convenience for DB rows that store passages as book_id/chapter_start/... columns. */
export function refFromRow(row: {
  book_id: number;
  chapter_start: number;
  verse_start: number | null;
  chapter_end: number | null;
  verse_end: number | null;
}): PassageRef {
  return {
    bookId: row.book_id,
    chapterStart: row.chapter_start,
    verseStart: row.verse_start,
    chapterEnd: row.chapter_end,
    verseEnd: row.verse_end,
  };
}

/** Route to the reader for the first chapter of a passage, highlighting its verses. */
export function readerHref(ref: PassageRef, translation?: string): string {
  const book = getBook(ref.bookId);
  if (!book) return "/bible/read";
  const params = new URLSearchParams();
  if (ref.verseStart !== null) {
    const end = ref.chapterEnd === null || ref.chapterEnd === ref.chapterStart ? (ref.verseEnd ?? ref.verseStart) : 999;
    params.set("v", `${ref.verseStart}-${end}`);
  }
  if (translation) params.set("t", translation);
  const query = params.toString();
  return `/bible/read/${book.slug}/${ref.chapterStart}${query ? `?${query}` : ""}`;
}


/** Whether a verse falls inside a passage. */
export function inPassage(v: { chapter: number; verse: number }, ref: PassageRef): boolean {
  const endChapter = ref.chapterEnd ?? ref.chapterStart;
  if (v.chapter < ref.chapterStart || v.chapter > endChapter) return false;
  if (ref.verseStart !== null && v.chapter === ref.chapterStart && v.verse < ref.verseStart) return false;
  if (ref.verseEnd !== null && v.chapter === endChapter && v.verse > ref.verseEnd) return false;
  if (ref.verseStart !== null && ref.verseEnd === null && ref.chapterEnd === null) return v.verse === ref.verseStart;
  return true;
}
