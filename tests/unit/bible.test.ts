import { describe, expect, it } from "vitest";
import { BIBLE_BOOKS, findBook, getBook, getBookBySlug, normaliseBookName } from "@/lib/bible/books";
import { formatReference, inPassage, parseReference, readerHref } from "@/lib/bible/references";

describe("books", () => {
  it("has the 66 books in canonical order with 1,189 chapters", () => {
    expect(BIBLE_BOOKS).toHaveLength(66);
    expect(BIBLE_BOOKS.map((b) => b.id)).toEqual(Array.from({ length: 66 }, (_, i) => i + 1));
    expect(BIBLE_BOOKS.reduce((n, b) => n + b.chapters, 0)).toBe(1189);
    expect(BIBLE_BOOKS.filter((b) => b.testament === "OT")).toHaveLength(39);
  });

  it("finds books by name, abbreviation and common spellings", () => {
    expect(findBook("John")?.id).toBe(43);
    expect(findBook("jn")?.id).toBe(43);
    expect(findBook("1 Cor")?.id).toBe(46);
    expect(findBook("First Corinthians")?.id).toBe(46);
    expect(findBook("I John")?.id).toBe(62);
    expect(findBook("1john")?.id).toBe(62);
    expect(findBook("Psalm")?.id).toBe(19);
    expect(findBook("Song of Songs")?.id).toBe(22);
    expect(findBook("Revelations")?.id).toBe(66);
    expect(findBook("Hezekiah")).toBeUndefined();
  });

  it("normalises names", () => {
    expect(normaliseBookName("  II  Kings. ")).toBe("2 kings");
    expect(getBookBySlug("1-JOHN")?.id).toBe(62);
    expect(getBook(67)).toBeUndefined();
  });
});

describe("parseReference", () => {
  it("parses single verses and verse ranges", () => {
    expect(parseReference("John 3:16")).toEqual({ bookId: 43, chapterStart: 3, verseStart: 16, chapterEnd: null, verseEnd: null });
    expect(parseReference("1 Cor 13:4-7")).toEqual({ bookId: 46, chapterStart: 13, verseStart: 4, chapterEnd: null, verseEnd: 7 });
    expect(parseReference("Rom. 8:28–30")).toEqual({ bookId: 45, chapterStart: 8, verseStart: 28, chapterEnd: null, verseEnd: 30 });
  });

  it("parses chapters, chapter ranges and cross-chapter passages", () => {
    expect(parseReference("Psalm 23")).toEqual({ bookId: 19, chapterStart: 23, verseStart: null, chapterEnd: null, verseEnd: null });
    expect(parseReference("Genesis 1-2")).toEqual({ bookId: 1, chapterStart: 1, verseStart: null, chapterEnd: 2, verseEnd: null });
    expect(parseReference("John 3:16-4:2")).toEqual({ bookId: 43, chapterStart: 3, verseStart: 16, chapterEnd: 4, verseEnd: 2 });
  });

  it("treats a number after a one-chapter book as a verse", () => {
    expect(parseReference("Jude 3")).toEqual({ bookId: 65, chapterStart: 1, verseStart: 3, chapterEnd: null, verseEnd: null });
  });

  it("rejects text that is not a valid reference", () => {
    expect(parseReference("love one another")).toBeNull();
    expect(parseReference("John 22:1")).toBeNull(); // John has 21 chapters
    expect(parseReference("John 3:16-10")).toBeNull(); // ends before it starts
    expect(parseReference("")).toBeNull();
  });
});

describe("formatReference", () => {
  it("uses en dashes and natural book names", () => {
    expect(formatReference({ bookId: 43, chapterStart: 15, verseStart: 1, chapterEnd: null, verseEnd: 11 })).toBe("John 15:1–11");
    expect(formatReference({ bookId: 1, chapterStart: 1, verseStart: null, chapterEnd: 2, verseEnd: null })).toBe("Genesis 1–2");
    expect(formatReference({ bookId: 43, chapterStart: 3, verseStart: 16, chapterEnd: 4, verseEnd: 2 })).toBe("John 3:16–4:2");
  });

  it("says Psalm for one psalm and Psalms for several", () => {
    expect(formatReference({ bookId: 19, chapterStart: 23, verseStart: null, chapterEnd: null, verseEnd: null })).toBe("Psalm 23");
    expect(formatReference({ bookId: 19, chapterStart: 103, verseStart: 2, chapterEnd: null, verseEnd: 4 })).toBe("Psalm 103:2–4");
    expect(formatReference({ bookId: 19, chapterStart: 120, verseStart: null, chapterEnd: 134, verseEnd: null })).toBe("Psalms 120–134");
  });

  it("round-trips through the parser", () => {
    for (const text of ["John 15:1–11", "Psalm 23", "Genesis 1–2", "Romans 8:28", "Jude 3"]) {
      const ref = parseReference(text);
      expect(ref).not.toBeNull();
      expect(formatReference(ref!)).toBe(text);
    }
  });
});

describe("reader helpers", () => {
  it("links to the first chapter with highlighted verses", () => {
    expect(readerHref({ bookId: 43, chapterStart: 15, verseStart: 1, chapterEnd: null, verseEnd: 11 }, "KJV")).toBe("/bible/read/john/15?v=1-11&t=KJV");
    expect(readerHref({ bookId: 19, chapterStart: 23, verseStart: null, chapterEnd: null, verseEnd: null })).toBe("/bible/read/psalms/23");
  });

  it("knows which verses are inside a passage", () => {
    const ref = { bookId: 43, chapterStart: 3, verseStart: 16, chapterEnd: 4, verseEnd: 2 };
    expect(inPassage({ chapter: 3, verse: 16 }, ref)).toBe(true);
    expect(inPassage({ chapter: 3, verse: 15 }, ref)).toBe(false);
    expect(inPassage({ chapter: 4, verse: 2 }, ref)).toBe(true);
    expect(inPassage({ chapter: 4, verse: 3 }, ref)).toBe(false);
  });
});
