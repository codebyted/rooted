import type { Metadata } from "next";
import Link from "next/link";
import { Library } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { plural } from "@/lib/format";

export const metadata: Metadata = { title: "Reading plans" };

const STATUS_LABEL = { active: "In progress", paused: "Paused", completed: "Completed" } as const;

export default async function PlansPage() {
  await requireMember();
  const supabase = await createClient();
  const [{ data: plans }, { data: days }, { data: enrollments }, { data: progress }] = await Promise.all([
    supabase.from("reading_plans").select("id, slug, title, summary, category").eq("status", "published").order("title"),
    supabase.from("reading_plan_days").select("plan_id"),
    supabase.from("user_reading_plans").select("plan_id, status"),
    supabase.from("reading_plan_progress").select("plan_id"),
  ]);
  const dayCount = new Map<string, number>();
  for (const d of days ?? []) dayCount.set(d.plan_id, (dayCount.get(d.plan_id) ?? 0) + 1);
  const doneCount = new Map<string, number>();
  for (const p of progress ?? []) doneCount.set(p.plan_id, (doneCount.get(p.plan_id) ?? 0) + 1);
  const status = new Map((enrollments ?? []).map((e) => [e.plan_id, e.status]));

  return (
    <div>
      <PageHeader title="Reading plans" description="Guided journeys through Scripture. Start one, pause any time, and pick up where you left off." />
      {!plans?.length ? (
        <EmptyState icon={Library} title="No plans published yet" description="Check back soon for guided reading plans." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {plans.map((plan) => {
            const total = dayCount.get(plan.id) ?? 0;
            const done = doneCount.get(plan.id) ?? 0;
            const s = status.get(plan.id);
            return (
              <li key={plan.id}>
                <Link href={`/bible/plans/${plan.slug}`} className="surface flex h-full flex-col p-5 transition-shadow hover:shadow-lift">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      {plan.category ? <p className="eyebrow mb-1">{plan.category}</p> : null}
                      <h2 className="text-lg font-semibold">{plan.title}</h2>
                    </div>
                    {s ? <Badge variant={s === "completed" ? "secondary" : "outline"}>{STATUS_LABEL[s]}</Badge> : null}
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{plan.summary}</p>
                  <div className="mt-auto space-y-2 pt-4">
                    {s ? <Progress value={total ? (done / total) * 100 : 0} aria-label={`${done} of ${total} days complete`} /> : null}
                    <p className="text-xs text-muted-foreground">{s ? `${done} of ${plural(total, "day")}` : plural(total, "day")}</p>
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
