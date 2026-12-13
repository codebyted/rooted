import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PlanActions } from "@/components/bible/plan-actions";
import { PlanDays } from "@/components/bible/plan-days";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatReference, readerHref, refFromRow } from "@/lib/bible/references";
import { formatShortDate } from "@/lib/dates";

export async function generateMetadata({ params }: PageProps<"/bible/plans/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("reading_plans").select("title").eq("slug", slug).maybeSingle();
  return { title: data?.title ?? "Reading plan" };
}

export default async function PlanPage({ params }: PageProps<"/bible/plans/[slug]">) {
  const viewer = await requireMember();
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) notFound();
  const supabase = await createClient();
  const { data: plan } = await supabase
    .from("reading_plans")
    .select("id, title, summary, description, category, status")
    .eq("slug", slug)
    .maybeSingle();
  if (!plan) notFound();

  const [{ data: days }, { data: enrollment }, { data: progress }] = await Promise.all([
    supabase
      .from("reading_plan_days")
      .select("id, day_number, title, book_id, chapter_start, verse_start, chapter_end, verse_end, reflection_prompt")
      .eq("plan_id", plan.id)
      .order("day_number"),
    supabase.from("user_reading_plans").select("status, started_at, completed_at").eq("plan_id", plan.id).maybeSingle(),
    supabase.from("reading_plan_progress").select("plan_day_id").eq("plan_id", plan.id),
  ]);
  const done = new Set((progress ?? []).map((p) => p.plan_day_id));
  const total = days?.length ?? 0;
  const status = enrollment?.status ?? null;
  const views = (days ?? []).map((d) => {
    const ref = refFromRow(d);
    return {
      id: d.id,
      dayNumber: d.day_number,
      title: d.title,
      reference: formatReference(ref),
      href: readerHref(ref, viewer.preferredTranslation),
      prompt: d.reflection_prompt,
      done: done.has(d.id),
    };
  });
  const next = views.find((d) => !d.done)?.id ?? null;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Link href="/bible/plans" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> All plans
      </Link>
      <header className="space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {plan.category ? <Badge variant="secondary">{plan.category}</Badge> : null}
            {plan.status !== "published" ? <Badge variant="destructive">{plan.status}</Badge> : null}
          </div>
          <h1 className="text-[2rem] leading-tight font-semibold">{plan.title}</h1>
          <p className="text-muted-foreground">{plan.summary}</p>
        </div>
        {plan.description ? (
          <div className="space-y-3 leading-relaxed text-foreground/90">
            {plan.description.split(/\n{2,}/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        ) : null}
        {status ? (
          <div className="surface space-y-2 p-4">
            <div className="flex justify-between text-sm">
              <span className="font-medium">
                {status === "completed" ? "Completed" : status === "paused" ? "Paused" : "In progress"}
              </span>
              <span className="text-muted-foreground">
                {done.size} of {total} days
              </span>
            </div>
            <Progress value={total ? (done.size / total) * 100 : 0} aria-label="Plan progress" />
            <p className="text-xs text-muted-foreground">
              Started {formatShortDate(enrollment!.started_at)}
              {enrollment?.completed_at ? ` · finished ${formatShortDate(enrollment.completed_at)}` : ""}
            </p>
          </div>
        ) : null}
        <PlanActions planId={plan.id} status={status} />
      </header>

      <section aria-labelledby="days-heading" className="space-y-3">
        <h2 id="days-heading" className="text-xl font-semibold">Daily readings</h2>
        {status === "paused" ? <p className="text-sm text-muted-foreground">Resume the plan to keep marking readings.</p> : null}
        {!status ? <p className="text-sm text-muted-foreground">Start the plan to track your readings. You can read any day now.</p> : null}
        <PlanDays days={views} canTrack={status === "active" || status === "completed"} nextDayId={status ? next : null} />
      </section>
    </div>
  );
}
