import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CalendarDays, Plus, Quote } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SubNav } from "@/components/shared/sub-nav";
import { EmptyState } from "@/components/shared/empty-state";
import { DailyVerseForm, DeleteVerseButton } from "@/components/admin/daily-verses-manager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatReference, refFromRow } from "@/lib/bible/references";
import { dailyIndex, formatDay } from "@/lib/dates";
import type { ContentStatus } from "@/lib/constants";

export const metadata: Metadata = { title: "Content" };

const STATUS_VARIANT: Record<ContentStatus, "default" | "secondary" | "outline"> = {
  published: "default",
  draft: "outline",
  archived: "secondary",
};

export default async function AdminContentPage({ searchParams }: PageProps<"/admin/content">) {
  const viewer = await requireAdmin();
  const params = await searchParams;
  const tab = params.tab === "plans" ? "plans" : params.tab === "verses" ? "verses" : "studies";
  const supabase = await createClient();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Content"
        description="Bible studies, reading plans and the verse of the day. Scripture text comes from the translations stored in the database."
        actions={
          tab === "studies" ? (
            <Button asChild><Link href="/admin/content/studies/new"><Plus className="size-4" aria-hidden="true" />New study</Link></Button>
          ) : tab === "plans" ? (
            <Button asChild><Link href="/admin/content/plans/new"><Plus className="size-4" aria-hidden="true" />New plan</Link></Button>
          ) : null
        }
      />
      <SubNav
        label="Content types"
        items={[
          { href: "/admin/content", label: "Bible studies", active: tab === "studies" },
          { href: "/admin/content?tab=plans", label: "Reading plans", active: tab === "plans" },
          { href: "/admin/content?tab=verses", label: "Verse of the day", active: tab === "verses" },
        ]}
      />
      {tab === "studies" ? <StudiesList supabase={supabase} /> : null}
      {tab === "plans" ? <PlansList supabase={supabase} /> : null}
      {tab === "verses" ? <VersesList supabase={supabase} today={viewer.today} /> : null}
    </div>
  );
}

type Client = Awaited<ReturnType<typeof createClient>>;

async function StudiesList({ supabase }: { supabase: Client }) {
  const { data: studies } = await supabase
    .from("bible_studies")
    .select("id, title, theme, status, study_date, position, book_id, chapter_start, verse_start, chapter_end, verse_end, updated_at")
    .order("study_date", { ascending: false, nullsFirst: false })
    .order("position");
  if (!studies?.length) {
    return <EmptyState icon={BookOpen} title="No studies yet" description="Create the first Bible study for your community." />;
  }
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full min-w-2xl text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-medium">Study</th>
            <th scope="col" className="px-4 py-3 font-medium">Passage</th>
            <th scope="col" className="px-4 py-3 font-medium">Schedule</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {studies.map((s) => (
            <tr key={s.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
              <td className="px-4 py-3">
                <Link href={`/admin/content/studies/${s.id}`} className="font-medium hover:underline">{s.title}</Link>
                {s.theme ? <p className="text-xs text-muted-foreground">{s.theme}</p> : null}
              </td>
              <td className="px-4 py-3 text-muted-foreground">{formatReference(refFromRow(s))}</td>
              <td className="px-4 py-3 text-muted-foreground">{s.study_date ? formatDay(s.study_date, "d MMM yyyy") : `Rotation #${s.position}`}</td>
              <td className="px-4 py-3"><Badge variant={STATUS_VARIANT[s.status]} className="capitalize">{s.status}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function PlansList({ supabase }: { supabase: Client }) {
  const [{ data: plans }, { data: days }] = await Promise.all([
    supabase.from("reading_plans").select("id, title, slug, category, status").order("title"),
    supabase.from("reading_plan_days").select("plan_id"),
  ]);
  if (!plans?.length) {
    return <EmptyState icon={CalendarDays} title="No reading plans yet" description="Create a plan, then add one reading per day." />;
  }
  const counts = new Map<string, number>();
  for (const d of days ?? []) counts.set(d.plan_id, (counts.get(d.plan_id) ?? 0) + 1);
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full min-w-xl text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-medium">Plan</th>
            <th scope="col" className="px-4 py-3 font-medium">Category</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Days</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {plans.map((p) => (
            <tr key={p.id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
              <td className="px-4 py-3"><Link href={`/admin/content/plans/${p.id}`} className="font-medium hover:underline">{p.title}</Link></td>
              <td className="px-4 py-3 text-muted-foreground">{p.category || "—"}</td>
              <td className="px-4 py-3 text-right tabular-nums">{counts.get(p.id) ?? 0}</td>
              <td className="px-4 py-3"><Badge variant={STATUS_VARIANT[p.status]} className="capitalize">{p.status}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function VersesList({ supabase, today }: { supabase: Client; today: string }) {
  const { data: verses } = await supabase.from("daily_verses").select("id, book_id, chapter, verse_start, verse_end, theme").order("id");
  const list = verses ?? [];
  const todayIndex = list.length ? dailyIndex(today, list.length) : -1;
  return (
    <div className="space-y-4">
      <section className="surface space-y-3 p-5">
        <h2 className="text-lg font-semibold">Add a verse</h2>
        <p className="text-sm text-muted-foreground">Verses rotate one per day in the order below. Adding or removing a verse shifts the rotation.</p>
        <DailyVerseForm />
      </section>
      {list.length === 0 ? (
        <EmptyState icon={Quote} title="No verses yet" description="Add a verse to start the daily rotation." />
      ) : (
        <ol className="surface divide-y divide-border">
          {list.map((v, i) => {
            const label = formatReference({ bookId: v.book_id, chapterStart: v.chapter, verseStart: v.verse_start, chapterEnd: null, verseEnd: v.verse_end });
            return (
              <li key={v.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="w-8 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="flex-1 font-medium">{label}</span>
                {v.theme ? <span className="text-muted-foreground">{v.theme}</span> : null}
                {i === todayIndex ? <Badge>Today</Badge> : null}
                <DeleteVerseButton id={v.id} label={label} />
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
