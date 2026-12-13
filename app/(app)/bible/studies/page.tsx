import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, Library } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { SubNav } from "@/components/shared/sub-nav";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatReference, refFromRow } from "@/lib/bible/references";
import { formatShortDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Bible studies" };

export default async function StudiesPage({ searchParams }: PageProps<"/bible/studies">) {
  await requireMember();
  const params = await searchParams;
  const view = params.view === "history" ? "history" : "all";
  const theme = typeof params.theme === "string" ? params.theme : "";
  const supabase = await createClient();

  const [{ data: studies }, { data: completions }] = await Promise.all([
    supabase
      .from("bible_studies")
      .select("id, title, theme, topic, book_id, chapter_start, verse_start, chapter_end, verse_end, introduction, study_date")
      .eq("status", "published")
      .order("position")
      .order("created_at"),
    supabase.from("bible_study_completions").select("study_id, completed_at").order("completed_at", { ascending: false }),
  ]);
  const completedAt = new Map((completions ?? []).map((c) => [c.study_id, c.completed_at]));
  const themes = [...new Set((studies ?? []).map((s) => s.theme).filter(Boolean))].sort();

  let list = studies ?? [];
  if (view === "history") {
    list = list.filter((s) => completedAt.has(s.id)).sort((a, b) => (completedAt.get(b.id) ?? "").localeCompare(completedAt.get(a.id) ?? ""));
  }
  if (theme) list = list.filter((s) => s.theme === theme);

  return (
    <div>
      <PageHeader
        title="Bible studies"
        description={`${completedAt.size} of ${studies?.length ?? 0} studies completed. Each takes about fifteen minutes.`}
      />
      <SubNav
        label="Study views"
        items={[
          { href: "/bible/studies", label: "All studies", active: view === "all" },
          { href: "/bible/studies?view=history", label: "My history", active: view === "history" },
        ]}
      />
      {themes.length > 1 && view === "all" ? (
        <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter by theme">
          <Link href="/bible/studies" className={`rounded-full border px-3.5 py-1.5 text-sm ${!theme ? "border-forest bg-forest text-ivory" : "border-input bg-card hover:bg-muted"}`}>
            All themes
          </Link>
          {themes.map((t) => (
            <Link key={t} href={`/bible/studies?theme=${encodeURIComponent(t)}`} className={`rounded-full border px-3.5 py-1.5 text-sm ${theme === t ? "border-forest bg-forest text-ivory" : "border-input bg-card hover:bg-muted"}`}>
              {t}
            </Link>
          ))}
        </div>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          icon={Library}
          title={view === "history" ? "No completed studies yet" : "No studies here yet"}
          description={view === "history" ? "When you complete a study, it will be kept here with your notes." : "New studies will appear when they're published."}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((s) => {
            const done = completedAt.get(s.id);
            return (
              <li key={s.id}>
                <Link href={`/bible/study/${s.id}`} className="surface flex h-full flex-col p-5 transition-shadow hover:shadow-lift">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {s.theme ? <p className="eyebrow mb-1">{s.theme}</p> : null}
                      <h2 className="text-lg leading-snug font-semibold">{s.title}</h2>
                    </div>
                    {done ? <CircleCheck className="size-5 shrink-0 text-success" aria-label="Completed" /> : null}
                  </div>
                  <p className="mt-1 text-sm font-medium text-sage">{formatReference(refFromRow(s))}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{s.introduction}</p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-3">
                    {s.topic ? <Badge variant="outline">{s.topic}</Badge> : null}
                    {done ? <Badge variant="secondary">Completed {formatShortDate(done)}</Badge> : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
