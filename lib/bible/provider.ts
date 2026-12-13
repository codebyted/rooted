import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import { inPassage, type PassageRef } from "@/lib/bible/references";

export interface Translation {
  id: string;
  name: string;
  language: string;
  license: string;
  attribution: string | null;
  sourceUrl: string | null;
  isDefault: boolean;
}

export interface Verse {
  bookId: number;
  chapter: number;
  verse: number;
  text: string;
}

export interface SearchHit extends Verse {
  translationId: string;
}

/**
 * Where Scripture text comes from. Rooted ships with DatabaseBibleProvider, which reads
 * public-domain translations imported into Postgres (see docs/BIBLE_CONTENT.md).
 * A licensed API (e.g. API.Bible) can be added by implementing this interface; never
 * return invented text when a provider cannot answer — return an empty result instead.
 */
export interface BibleProvider {
  listTranslations(): Promise<Translation[]>;
  getChapter(translationId: string, bookId: number, chapter: number): Promise<Verse[]>;
  getPassage(translationId: string, ref: PassageRef): Promise<Verse[]>;
  search(
    translationId: string,
    query: string,
    options?: { limit?: number; offset?: number; testament?: "OT" | "NT" },
  ): Promise<{ hits: SearchHit[]; total: number }>;
}

const MAX_PASSAGE_CHAPTERS = 10;

export class DatabaseBibleProvider implements BibleProvider {
  constructor(private readonly supabase: ServerClient) {}

  async listTranslations(): Promise<Translation[]> {
    const { data, error } = await this.supabase
      .from("bible_translations")
      .select("id, name, language, license, attribution, source_url, is_default")
      .order("is_default", { ascending: false })
      .order("name");
    if (error) throw error;
    return data.map((t) => ({
      id: t.id,
      name: t.name,
      language: t.language,
      license: t.license,
      attribution: t.attribution,
      sourceUrl: t.source_url,
      isDefault: t.is_default,
    }));
  }

  async getChapter(translationId: string, bookId: number, chapter: number): Promise<Verse[]> {
    const { data, error } = await this.supabase
      .from("bible_verses")
      .select("book_id, chapter, verse, text")
      .eq("translation_id", translationId)
      .eq("book_id", bookId)
      .eq("chapter", chapter)
      .order("verse");
    if (error) throw error;
    return data.map(toVerse);
  }

  async getPassage(translationId: string, ref: PassageRef): Promise<Verse[]> {
    const lastChapter = Math.min(ref.chapterEnd ?? ref.chapterStart, ref.chapterStart + MAX_PASSAGE_CHAPTERS - 1);
    const { data, error } = await this.supabase
      .from("bible_verses")
      .select("book_id, chapter, verse, text")
      .eq("translation_id", translationId)
      .eq("book_id", ref.bookId)
      .gte("chapter", ref.chapterStart)
      .lte("chapter", lastChapter)
      .order("chapter")
      .order("verse");
    if (error) throw error;
    return data.map(toVerse).filter((v) => inPassage(v, ref));
  }

  async search(
    translationId: string,
    query: string,
    options: { limit?: number; offset?: number; testament?: "OT" | "NT" } = {},
  ): Promise<{ hits: SearchHit[]; total: number }> {
    const limit = Math.min(Math.max(options.limit ?? 25, 1), 50);
    const offset = Math.max(options.offset ?? 0, 0);
    let request = this.supabase
      .from("bible_verses")
      .select("translation_id, book_id, chapter, verse, text", { count: "exact" })
      .eq("translation_id", translationId)
      .textSearch("search", query, { type: "websearch", config: "english" });
    if (options.testament === "OT") request = request.lte("book_id", 39);
    if (options.testament === "NT") request = request.gte("book_id", 40);
    const { data, error, count } = await request
      .order("book_id")
      .order("chapter")
      .order("verse")
      .range(offset, offset + limit - 1);
    if (error) throw error;
    return {
      hits: data.map((v) => ({ ...toVerse(v), translationId: v.translation_id })),
      total: count ?? data.length,
    };
  }
}

function toVerse(v: { book_id: number; chapter: number; verse: number; text: string }): Verse {
  return { bookId: v.book_id, chapter: v.chapter, verse: v.verse, text: v.text };
}

export function getBibleProvider(supabase: ServerClient): BibleProvider {
  return new DatabaseBibleProvider(supabase);
}
