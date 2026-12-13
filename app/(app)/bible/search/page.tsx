import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getBibleProvider } from "@/lib/bible/provider";
import { parseReference, readerHref } from "@/lib/bible/references";
import { getBook } from "@/lib/bible/books";

export const metadata: Metadata = { title: "Search Scripture" };

const PAGE_SIZE = 25;

function highlight(text: string, query: string) {
  const words = query
    .toLowerCase()
    .replace(/["']/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["and", "the", "or", "not"].includes(w))
    .map((w) => w.replace(/[^a-z]/g, ""))
    .filter(Boolean);
  if (words.length === 0) return text;
  const pattern = new RegExp(`\\b(${words.map((w) => `${w}\\w*`).join("|")})`, "gi");
  const parts = text.split(pattern);
  return parts.map((part, i) => (i % 2 === 1 ? <mark key={i} className="rounded bg-earth-soft px-0.5 text-foreground">{part}</mark> : part));
}

export default async function SearchPage({ searchParams }: PageProps<"/bible/search">) {
  const viewer = await requireMember();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const testament = params.testament === "OT" || params.testament === "NT" ? params.testament : undefined;
  const page = Math.max(1, Math.min(Number(params.page) || 1, 200));
  const supabase = await createClient();
  const provider = getBibleProvider(supabase);
  const translations = await provider.listTranslations();
  const translation = translations.find((t) => t.id === params.t)?.id ?? viewer.preferredTranslation;

  // A reference like "John 3:16" goes straight to the reader.
  const ref = q ? parseReference(q) : null;
  if (ref) redirect(readerHref(ref, translation));

  let results: Awaited<ReturnType<typeof provider.search>> | null = null;
  let failed = false;
  if (q.length >= 2) {
    try {
      results = await provider.search(translation, q, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, testament });
    } catch {
      failed = true;
    }
  }
  const qs = (overrides: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q, t: translation, testament, page, ...overrides };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && !(k === "page" && v === 1)) p.set(k, String(v));
    return `/bible/search?${p.toString()}`;
  };
  const totalPages = results ? Math.ceil(results.total / PAGE_SIZE) : 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Search Scripture" description="Search by keyword, or jump to a reference such as John 15:5 or Psalm 23." />
      <form action="/bible/search" className="surface grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto_auto]" role="search">
        <label htmlFor="q" className="sr-only">Search words or reference</label>
        <Input id="q" name="q" defaultValue={q} placeholder="e.g. peace, “living water”, Romans 8:28" autoComplete="off" />
        <select name="testament" defaultValue={testament ?? ""} aria-label="Testament" className="h-11 rounded-xl border border-input bg-card px-3 text-sm">
          <option value="">Whole Bible</option>
          <option value="OT">Old Testament</option>
          <option value="NT">New Testament</option>
        </select>
        <select name="t" defaultValue={translation} aria-label="Translation" className="h-11 rounded-xl border border-input bg-card px-3 text-sm">
          {translations.map((t) => (
            <option key={t.id} value={t.id}>{t.id}</option>
          ))}
        </select>
        <Button type="submit" className="h-11">
          <Search className="size-4" aria-hidden="true" /> Search
        </Button>
      </form>

      {failed ? (
        <p role="alert" className="text-sm text-destructive">Search isn&apos;t available right now. Please try a simpler phrase.</p>
      ) : null}

      {results ? (
        results.hits.length === 0 ? (
          <EmptyState icon={Search} title="No verses found" description="Try fewer or different words. Quotes search for an exact phrase." />
        ) : (
          <section aria-labelledby="results-heading" className="space-y-3">
            <h2 id="results-heading" className="text-sm text-muted-foreground" aria-live="polite">
              {results.total.toLocaleString()} {results.total === 1 ? "verse" : "verses"} for “{q.replace(/["“”]/g, "")}” in {translation}
            </h2>
            <ul className="surface divide-y divide-border">
              {results.hits.map((hit) => {
                const book = getBook(hit.bookId);
                return (
                  <li key={`${hit.bookId}-${hit.chapter}-${hit.verse}`}>
                    <Link href={`/bible/read/${book?.slug}/${hit.chapter}?v=${hit.verse}&t=${translation}`} className="block p-4 hover:bg-muted/40">
                      <p className="text-sm font-semibold text-forest">
                        {book?.name} {hit.chapter}:{hit.verse}
                      </p>
                      <p className="mt-1 font-serif leading-relaxed">{highlight(hit.text, q)}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {totalPages > 1 ? (
              <nav aria-label="Search results pages" className="flex items-center justify-between">
                {page > 1 ? <Button asChild variant="outline"><Link href={qs({ page: page - 1 })}>Previous</Link></Button> : <span />}
                <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
                {page < totalPages ? <Button asChild variant="outline"><Link href={qs({ page: page + 1 })}>Next</Link></Button> : <span />}
              </nav>
            ) : null}
          </section>
        )
      ) : !q ? (
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="text-muted-foreground">Try:</span>
          {["peace", "\"fear not\"", "grace", "Psalm 23", "John 15:5", "shepherd"].map((s) => (
            <Link key={s} href={`/bible/search?q=${encodeURIComponent(s)}`} className="rounded-full border border-input bg-card px-3 py-1 hover:bg-muted">
              {s}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
