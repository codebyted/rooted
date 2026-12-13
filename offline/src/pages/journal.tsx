import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, CircleCheck, Lock, NotebookPen, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { JournalEditor } from "@/components/journal/journal-editor";
import { JournalEntryActions } from "@/components/journal/journal-entry-actions";
import { JOURNAL_CATEGORIES, journalCategoryLabel, type JournalCategory } from "@/lib/constants";
import { formatDateTime, formatLongDate, formatShortDate } from "@/lib/dates";
import { truncate } from "@/lib/format";
import { get, getAll } from "@offline/db/idb";
import type { JournalEntry } from "@offline/db/types";
import { useLive } from "@offline/data/live";
import { getViewer } from "@offline/data/profile";
import { buildMatcher } from "@offline/data/content";
import { navigate } from "@offline/shims/navigation";
import { useTitle } from "@offline/ui/title";
import { NotFoundPage } from "@offline/ui/not-found";

export function JournalPage() {
  useTitle("Journal");
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  const categoryParam = params.get("category");
  const category = JOURNAL_CATEGORIES.some((c) => c.value === categoryParam) ? (categoryParam as JournalCategory) : null;
  const [draft, setDraft] = useState(q);
  const all = useLive(async () => (await getAll<JournalEntry>("journal")).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), []);
  if (!all) return <PageSkeleton />;

  const matches = q ? buildMatcher(q) : null;
  const entries = all.filter((e) => (!category || e.category === category) && (!matches || matches(`${e.title} ${e.content}`)));
  const groups = new Map<string, JournalEntry[]>();
  for (const e of entries) {
    const key = format(new Date(e.createdAt), "MMMM yyyy");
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
        description={`${all.length} ${all.length === 1 ? "entry" : "entries"}. A quiet place for your reflections, prayers and gratitude.`}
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
        Your journal is stored only on this phone. Nobody else can read it.
      </p>

      <form
        role="search"
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const p = new URLSearchParams();
          if (draft.trim()) p.set("q", draft.trim());
          if (category) p.set("category", category);
          navigate(`/journal${p.size ? `?${p.toString()}` : ""}`);
        }}
      >
        <label htmlFor="journal-q" className="sr-only">Search your journal</label>
        <Input id="journal-q" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search your entries" enterKeyHint="search" />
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

      {entries.length === 0 ? (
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
                        <span>{formatShortDate(e.createdAt)}</span>
                        {e.scriptureReference ? <span>· {e.scriptureReference}</span> : null}
                        {e.answeredAt ? (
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

export function NewJournalEntryPage() {
  useTitle("New journal entry");
  const params = useSearchParams();
  const categoryParam = params.get("category");
  const category = JOURNAL_CATEGORIES.some((c) => c.value === categoryParam) ? (categoryParam as JournalCategory) : "daily_reflection";
  const scripture = (params.get("ref") ?? "").slice(0, 120);
  const viewer = useLive(getViewer, []);
  if (!viewer) return <PageSkeleton />;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/journal" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Journal
      </Link>
      <header>
        <p className="eyebrow">{formatLongDate(viewer.today)}</p>
        <h1 className="text-[2rem] font-semibold">New entry</h1>
      </header>
      <div className="surface p-5 sm:p-7">
        <JournalEditor initial={{ title: "", content: "", category, scriptureReference: scripture }} />
      </div>
    </div>
  );
}

export function JournalEntryPage({ id }: { id: string }) {
  useTitle("Journal entry");
  const data = useLive(async () => {
    const [viewer, entry] = await Promise.all([getViewer(), get<JournalEntry>("journal", id)]);
    return entry ? { viewer, entry } : null;
  }, [id]);
  if (data === undefined) return <PageSkeleton />;
  if (!data) return <NotFoundPage />;
  const { viewer, entry } = data;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/journal" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Journal
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            Written {formatDateTime(entry.createdAt, viewer.timezone)}
            {entry.updatedAt !== entry.createdAt ? ` · edited ${formatDateTime(entry.updatedAt, viewer.timezone)}` : ""}
          </p>
          <h1 className="text-[2rem] font-semibold">{entry.title}</h1>
        </div>
        <JournalEntryActions id={entry.id} isPrayer={entry.category === "prayer"} answered={Boolean(entry.answeredAt)} />
      </header>
      <div className="surface p-5 sm:p-7">
        <JournalEditor
          key={entry.updatedAt}
          entryId={entry.id}
          initial={{ title: entry.title, content: entry.content, category: entry.category, scriptureReference: entry.scriptureReference ?? "" }}
        />
      </div>
    </div>
  );
}
