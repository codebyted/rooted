import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { PlanDaysManager, PlanDetailsForm, type PlanValues } from "@/components/admin/plan-editor";
import { createClient } from "@/lib/supabase/server";
import { refFromRow } from "@/lib/bible/references";

export const metadata: Metadata = { title: "Edit reading plan" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminPlanPage({ params }: PageProps<"/admin/content/plans/[id]">) {
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !UUID.test(id)) notFound();

  const back = (
    <Link href="/admin/content?tab=plans" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" aria-hidden="true" /> All reading plans
    </Link>
  );

  if (isNew) {
    const initial: PlanValues = { title: "", slug: "", summary: "", description: "", category: "", status: "draft" };
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="New reading plan" description="Create the plan as a draft, add its days, then publish it." />
        <PlanDetailsForm planId={null} initial={initial} />
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: plan }, { data: days }] = await Promise.all([
    supabase.from("reading_plans").select("id, title, slug, summary, description, category, status").eq("id", id).maybeSingle(),
    supabase
      .from("reading_plan_days")
      .select("id, day_number, title, book_id, chapter_start, verse_start, chapter_end, verse_end, reflection_prompt")
      .eq("plan_id", id)
      .order("day_number"),
  ]);
  if (!plan) notFound();

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={plan.title}
        actions={
          plan.status === "published" ? (
            <Link href={`/bible/plans/${plan.slug}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline">
              View as a member <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null
        }
      />
      <PlanDetailsForm
        planId={plan.id}
        initial={{ title: plan.title, slug: plan.slug, summary: plan.summary, description: plan.description, category: plan.category, status: plan.status }}
      />
      <PlanDaysManager
        planId={plan.id}
        isDraft={plan.status === "draft"}
        days={(days ?? []).map((d) => ({
          id: d.id,
          dayNumber: d.day_number,
          title: d.title,
          passage: refFromRow(d),
          reflectionPrompt: d.reflection_prompt,
        }))}
      />
    </div>
  );
}
