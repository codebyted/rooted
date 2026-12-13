import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, Lock, NotebookPen, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { JOURNAL_CATEGORIES, journalCategoryLabel, type JournalCategory } from "@/lib/constants";
import { formatShortDate } from "@/lib/dates";
import { truncate } from "@/lib/format";
import { format } from "date-fns";

export const metadata: Metadata = { title: "Journal" };

export default async function JournalPage({ searchParams }: PageProps<"/journal">) {
  await requireMember();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const category = JOURNAL_CATEGORIES.some((c) => c.value === params.category) ? (params.category as JournalCategory) : null;
  const supabase = await createClient();

  let query = supabase
    .from("journal_entries")
    .select("id, title, content, category, scripture_reference, answered_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (category) query = query.eq("category", category);
  if (q) query = query.textSearch("search", q, { type: "websearch", config: "english" });
  const [{ data: entries }, { count: total }] = await Promise.all([
    query,
    supabase.from("journal_entries").select("id", { count: "exact", head: true }),
  ]);

  const groups = new Map<string, NonNullable<typeof entries>>();
  for (const e of entries ?? []) {
    const key = format(new Date(e.created_at), "MMMM yyyy");
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const link = (c: string | null) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (c) p.set("category", c);
    const s = p.toString();
    return `/journal${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Private"
        title="Journal"
        description={`${total ?? 0} ${total === 1 ? "entry" : "entries"}. A quiet place for your reflections, prayers and gratitude.`}
        actions={
          <Button asChild>
            <Link href="/journal/new">
              <Plus className="size-4" aria-hidden="true" /> New entry
            </Link>
          </Button>
        }
      />
      <p className="flex items-center gap-2 rounded-xl bg-earth-soft px-4 py-3 text-sm text-charcoal">
        <Lock className="size-4 shrink-0 text-earth" aria-hidden="true" />
        Only you can read your journal. It is protected in the database itself, not just hidden in the app.
      </p>

      <form action="/journal" role="search" className="flex gap-2">
        {category ? <input type="hidden" name="category" value={category} /> : null}
        <label htmlFor="journal-q" className="sr-only">Search your journal</label>
        <Input id="journal-q" name="q" defaultValue={q} placeholder="Search your entries" />
        <Button type="submit" variant="outline" className="h-11" aria-label="Search">
          <Search className="size-4" aria-hidden="true" />
        </Button>
      </form>

      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2" role="group" aria-label="Filter by category">
          <Link href={link(null)} aria-current={!category ? "true" : undefined} className={`rounded-full border px-3.5 py-1.5 text-sm ${!category ? "border-forest bg-forest text-ivory" : "border-input bg-card hover:bg-muted"}`}>
            All
          </Link>
          {JOURNAL_CATEGORIES.map((c) => (
            <Link key={c.value} href={link(c.value)} aria-current={category === c.value ? "true" : undefined} className={`rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap ${category === c.value ? "border-forest bg-forest text-ivory" : "border-input bg-card hover:bg-muted"}`}>
              {c.label}
            </Link>
          ))}
        </div>
      </div>

      {!entries?.length ? (
        <EmptyState
          icon={NotebookPen}
          title={q || category ? "No matching entries" : "Your journal is waiting"}
          description={q || category ? "Try a different search or category." : "Write a few lines about what God is teaching you today."}
          action={!q && !category ? <Button asChild><Link href="/journal/new">Write your first entry</Link></Button> : undefined}
        />
      ) : (
        <div className="space-y-8">
          {[...groups.entries()].map(([month, list]) => (
            <section key={month} aria-labelledby={`m-${month}`}>
              <h2 id={`m-${month}`} className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">{month}</h2>
              <ul className="space-y-3">
                {list.map((e) => (
                  <li key={e.id}>
                    <Link href={`/journal/${e.id}`} className="surface block p-5 transition-shadow hover:shadow-lift">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="secondary">{journalCategoryLabel(e.category)}</Badge>
                        <span>{formatShortDate(e.created_at)}</span>
                        {e.scripture_reference ? <span>· {e.scripture_reference}</span> : null}
                        {e.answered_at ? (
                          <span className="inline-flex items-center gap-1 text-success"><CircleCheck className="size-3.5" aria-hidden="true" />Answered</span>
                        ) : null}
                      </div>
                      <h3 className="mt-2 font-heading text-lg font-semibold">{e.title}</h3>
                      {e.content ? <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{truncate(e.content, 220)}</p> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
