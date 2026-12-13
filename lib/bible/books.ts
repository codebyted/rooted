/**
 * The 66 books of the Protestant canon. Mirrors public.bible_books (seeded in
 * supabase/migrations/20261212000600_reference_data.sql); ids are canonical order.
 */
export type Testament = "OT" | "NT";

export interface BibleBook {
  id: number;
  name: string;
  slug: string;
  abbreviation: string;
  testament: Testament;
  chapters: number;
}

type Row = [number, string, string, string, Testament, number];

const ROWS: Row[] = [
  [1, "Genesis", "genesis", "Gen", "OT", 50],
  [2, "Exodus", "exodus", "Exod", "OT", 40],
  [3, "Leviticus", "leviticus", "Lev", "OT", 27],
  [4, "Numbers", "numbers", "Num", "OT", 36],
  [5, "Deuteronomy", "deuteronomy", "Deut", "OT", 34],
  [6, "Joshua", "joshua", "Josh", "OT", 24],
  [7, "Judges", "judges", "Judg", "OT", 21],
  [8, "Ruth", "ruth", "Ruth", "OT", 4],
  [9, "1 Samuel", "1-samuel", "1 Sam", "OT", 31],
  [10, "2 Samuel", "2-samuel", "2 Sam", "OT", 24],
  [11, "1 Kings", "1-kings", "1 Kgs", "OT", 22],
  [12, "2 Kings", "2-kings", "2 Kgs", "OT", 25],
  [13, "1 Chronicles", "1-chronicles", "1 Chr", "OT", 29],
  [14, "2 Chronicles", "2-chronicles", "2 Chr", "OT", 36],
  [15, "Ezra", "ezra", "Ezra", "OT", 10],
  [16, "Nehemiah", "nehemiah", "Neh", "OT", 13],
  [17, "Esther", "esther", "Esth", "OT", 10],
  [18, "Job", "job", "Job", "OT", 42],
  [19, "Psalms", "psalms", "Ps", "OT", 150],
  [20, "Proverbs", "proverbs", "Prov", "OT", 31],
  [21, "Ecclesiastes", "ecclesiastes", "Eccl", "OT", 12],
  [22, "Song of Songs", "song-of-songs", "Song", "OT", 8],
  [23, "Isaiah", "isaiah", "Isa", "OT", 66],
  [24, "Jeremiah", "jeremiah", "Jer", "OT", 52],
  [25, "Lamentations", "lamentations", "Lam", "OT", 5],
  [26, "Ezekiel", "ezekiel", "Ezek", "OT", 48],
  [27, "Daniel", "daniel", "Dan", "OT", 12],
  [28, "Hosea", "hosea", "Hos", "OT", 14],
  [29, "Joel", "joel", "Joel", "OT", 3],
  [30, "Amos", "amos", "Amos", "OT", 9],
  [31, "Obadiah", "obadiah", "Obad", "OT", 1],
  [32, "Jonah", "jonah", "Jonah", "OT", 4],
  [33, "Micah", "micah", "Mic", "OT", 7],
  [34, "Nahum", "nahum", "Nah", "OT", 3],
  [35, "Habakkuk", "habakkuk", "Hab", "OT", 3],
  [36, "Zephaniah", "zephaniah", "Zeph", "OT", 3],
  [37, "Haggai", "haggai", "Hag", "OT", 2],
  [38, "Zechariah", "zechariah", "Zech", "OT", 14],
  [39, "Malachi", "malachi", "Mal", "OT", 4],
  [40, "Matthew", "matthew", "Matt", "NT", 28],
  [41, "Mark", "mark", "Mark", "NT", 16],
  [42, "Luke", "luke", "Luke", "NT", 24],
  [43, "John", "john", "John", "NT", 21],
  [44, "Acts", "acts", "Acts", "NT", 28],
  [45, "Romans", "romans", "Rom", "NT", 16],
  [46, "1 Corinthians", "1-corinthians", "1 Cor", "NT", 16],
  [47, "2 Corinthians", "2-corinthians", "2 Cor", "NT", 13],
  [48, "Galatians", "galatians", "Gal", "NT", 6],
  [49, "Ephesians", "ephesians", "Eph", "NT", 6],
  [50, "Philippians", "philippians", "Phil", "NT", 4],
  [51, "Colossians", "colossians", "Col", "NT", 4],
  [52, "1 Thessalonians", "1-thessalonians", "1 Thess", "NT", 5],
  [53, "2 Thessalonians", "2-thessalonians", "2 Thess", "NT", 3],
  [54, "1 Timothy", "1-timothy", "1 Tim", "NT", 6],
  [55, "2 Timothy", "2-timothy", "2 Tim", "NT", 4],
  [56, "Titus", "titus", "Titus", "NT", 3],
  [57, "Philemon", "philemon", "Phlm", "NT", 1],
  [58, "Hebrews", "hebrews", "Heb", "NT", 13],
  [59, "James", "james", "Jas", "NT", 5],
  [60, "1 Peter", "1-peter", "1 Pet", "NT", 5],
  [61, "2 Peter", "2-peter", "2 Pet", "NT", 3],
  [62, "1 John", "1-john", "1 John", "NT", 5],
  [63, "2 John", "2-john", "2 John", "NT", 1],
  [64, "3 John", "3-john", "3 John", "NT", 1],
  [65, "Jude", "jude", "Jude", "NT", 1],
  [66, "Revelation", "revelation", "Rev", "NT", 22],
];

export const BIBLE_BOOKS: readonly BibleBook[] = ROWS.map(
  ([id, name, slug, abbreviation, testament, chapters]) => ({ id, name, slug, abbreviation, testament, chapters }),
);

const byId = new Map(BIBLE_BOOKS.map((b) => [b.id, b]));
const bySlug = new Map(BIBLE_BOOKS.map((b) => [b.slug, b]));

export function getBook(id: number): BibleBook | undefined {
  return byId.get(id);
}

export function getBookBySlug(slug: string): BibleBook | undefined {
  return bySlug.get(slug.toLowerCase());
}

/** Extra spellings people commonly type. Keys are normalised (see normaliseBookName). */
const EXTRA_ALIASES: Record<string, number> = {
  ge: 1, gn: 1, ex: 2, exo: 2, le: 3, lv: 3, nu: 4, nm: 4, dt: 5, deu: 5, jos: 6, jdg: 7, jg: 7, ru: 8, rth: 8,
  "1 sa": 9, "1 sm": 9, "2 sa": 10, "2 sm": 10, "1 ki": 11, "1 kin": 11, "2 ki": 12, "2 kin": 12,
  "1 ch": 13, "1 chron": 13, "2 ch": 14, "2 chron": 14, ezr: 15, ne: 16, est: 17, jb: 18,
  psalm: 19, psa: 19, pss: 19, psm: 19, pr: 20, prv: 20, pro: 20, ec: 21, ecc: 21, qoh: 21,
  "song of solomon": 22, "songs of solomon": 22, "song of songs": 22, songs: 22, sos: 22, canticles: 22, sng: 22,
  is: 23, jr: 24, la: 25, eze: 26, ezk: 26, dn: 27, ho: 28, jl: 29, am: 30, ob: 31, jnh: 32, mi: 33, na: 34,
  hb: 35, zep: 36, hg: 37, zec: 38, ml: 39,
  mt: 40, mat: 40, mk: 41, mr: 41, mrk: 41, lk: 42, luk: 42, jn: 43, jhn: 43, joh: 43, ac: 44, act: 44,
  ro: 45, rm: 45, "1 co": 46, "2 co": 47, ga: 48, ep: 49, php: 50, pp: 50, co: 51,
  "1 th": 52, "1 thes": 52, "2 th": 53, "2 thes": 53, "1 ti": 54, "2 ti": 55, tit: 56, ti: 56,
  philem: 57, phm: 57, he: 58, jm: 59, ja: 59, "1 pe": 60, "1 pt": 60, "2 pe": 61, "2 pt": 61,
  "1 jn": 62, "1 jo": 62, "1 jhn": 62, "2 jn": 63, "2 jo": 63, "3 jn": 64, "3 jo": 64, jud: 65, jd: 65,
  re: 66, rv: 66, revelations: 66, apocalypse: 66,
};

/** Lower-case, strip dots, collapse whitespace, turn "I"/"First" prefixes into digits. */
export function normaliseBookName(input: string): string {
  let s = input.toLowerCase().replace(/\./g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/^(iii|third|3rd)\s+/, "3 ").replace(/^(ii|second|2nd)\s+/, "2 ").replace(/^(i|first|1st)\s+/, "1 ");
  s = s.replace(/^([123])(?=[a-z])/, "$1 ");
  return s;
}

const ALIASES: Map<string, number> = (() => {
  const map = new Map<string, number>();
  for (const book of BIBLE_BOOKS) {
    map.set(normaliseBookName(book.name), book.id);
    map.set(normaliseBookName(book.slug.replace(/-/g, " ")), book.id);
    map.set(normaliseBookName(book.abbreviation), book.id);
  }
  for (const [alias, id] of Object.entries(EXTRA_ALIASES)) map.set(alias, id);
  return map;
})();

export function findBook(input: string): BibleBook | undefined {
  const id = ALIASES.get(normaliseBookName(input));
  return id ? byId.get(id) : undefined;
}
