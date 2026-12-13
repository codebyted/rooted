"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Field, fieldAria } from "@/components/shared/field";
import { NativeSelect } from "@/components/admin/native-select";
import { PassageField } from "@/components/admin/passage-field";
import { ActionDialog } from "@/components/admin/action-dialog";
import { deletePlanDay, savePlan, savePlanDay } from "@/app/actions/admin";
import { formatReference, type PassageRef } from "@/lib/bible/references";
import type { ContentStatus } from "@/lib/constants";

export interface PlanValues {
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: string;
  status: ContentStatus;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function PlanDetailsForm({ planId, initial }: { planId: string | null; initial: PlanValues }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(planId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof PlanValues>(key: K, value: PlanValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await savePlan(planId, values);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
        return;
      }
      setErrors({});
      toast.success(result.message);
      if (!planId) router.replace(`/admin/content/plans/${result.data.id}`);
      else router.refresh();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="surface space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="plan-title" label="Title" error={errors.title}>
          <Input
            {...fieldAria("plan-title", errors.title)}
            value={values.title}
            maxLength={120}
            onChange={(e) => {
              set("title", e.target.value);
              if (!slugTouched) set("slug", slugify(e.target.value));
            }}
          />
        </Field>
        <Field id="plan-slug" label="Web address" hint={`/bible/plans/${values.slug || "…"}`} error={errors.slug}>
          <Input
            {...fieldAria("plan-slug", errors.slug, true)}
            value={values.slug}
            maxLength={80}
            onChange={(e) => {
              setSlugTouched(true);
              set("slug", e.target.value.toLowerCase());
            }}
          />
        </Field>
      </div>
      <Field id="plan-summary" label="Summary" optional hint="One line shown on the plan card" error={errors.summary}>
        <Input {...fieldAria("plan-summary", errors.summary, true)} value={values.summary} maxLength={300} onChange={(e) => set("summary", e.target.value)} />
      </Field>
      <Field id="plan-description" label="Description" optional error={errors.description}>
        <Textarea {...fieldAria("plan-description", errors.description)} className="min-h-28" value={values.description} maxLength={4000} onChange={(e) => set("description", e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="plan-category" label="Category" optional error={errors.category}>
          <Input {...fieldAria("plan-category", errors.category)} value={values.category} maxLength={60} onChange={(e) => set("category", e.target.value)} placeholder="e.g. Gospels" />
        </Field>
        <Field id="plan-status" label="Status" error={errors.status} hint={planId ? "Members only see published plans" : "New plans start as drafts"}>
          <NativeSelect id="plan-status" className="w-full" value={values.status} disabled={!planId} onChange={(e) => set("status", e.target.value as ContentStatus)}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </NativeSelect>
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : planId ? "Save plan" : "Create plan"}</Button>
      </div>
    </form>
  );
}

export interface PlanDay {
  id: string;
  dayNumber: number;
  title: string;
  passage: PassageRef;
  reflectionPrompt: string;
}

export function PlanDaysManager({ planId, days, isDraft }: { planId: string; days: PlanDay[]; isDraft: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<PlanDay | "new" | null>(null);

  return (
    <section className="surface space-y-4 p-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Days</h2>
          <p className="text-sm text-muted-foreground">
            {isDraft ? "Days can be removed while the plan is a draft." : "Members may be part-way through this plan, so days can be edited but not removed."}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden="true" />
          Add day
        </Button>
      </div>
      {days.length === 0 ? (
        <p className="text-sm text-muted-foreground">No days yet. Add the first reading.</p>
      ) : (
        <ol className="divide-y divide-border">
          {days.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sage-soft text-sm font-semibold text-forest tabular-nums">{d.dayNumber}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{d.title}</p>
                <p className="truncate text-xs text-muted-foreground">{formatReference(d.passage)}</p>
              </div>
              <Button variant="ghost" size="icon-sm" aria-label={`Edit day ${d.dayNumber}`} onClick={() => setEditing(d)}>
                <Pencil className="size-4" aria-hidden="true" />
              </Button>
              {isDraft ? (
                <ActionDialog
                  trigger={
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove day ${d.dayNumber}`}>
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  }
                  title={`Remove day ${d.dayNumber}?`}
                  description="Later days move up to close the gap."
                  confirmLabel="Remove"
                  destructive
                  onConfirm={() => deletePlanDay(planId, d.id)}
                  onDone={() => router.refresh()}
                />
              ) : null}
            </li>
          ))}
        </ol>
      )}
      {editing !== null ? (
        <DayDialog
          key={editing === "new" ? "new" : editing.id}
          planId={planId}
          day={editing === "new" ? null : editing}
          nextNumber={(days.at(-1)?.dayNumber ?? 0) + 1}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </section>
  );
}

function DayDialog({ planId, day, nextNumber, onClose }: { planId: string; day: PlanDay | null; nextNumber: number; onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState(day?.title ?? "");
  const [passage, setPassage] = useState<PassageRef | null>(day?.passage ?? null);
  const [prompt, setPrompt] = useState(day?.reflectionPrompt ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const save = () => {
    if (!passage) {
      setErrors({ bookId: "Enter the reading for this day." });
      return;
    }
    startTransition(async () => {
      const result = await savePlanDay(planId, day?.id ?? null, { title, ...passage, reflectionPrompt: prompt });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      onClose();
      router.refresh();
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{day ? `Edit day ${day.dayNumber}` : `Add day ${nextNumber}`}</DialogTitle>
          <DialogDescription>Each day is one reading with an optional reflection prompt.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field id="day-title" label="Title" error={errors.title}>
            <Input {...fieldAria("day-title", errors.title)} value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. The Word became flesh" />
          </Field>
          <PassageField label="Reading" initial={passage} onChange={setPassage} error={errors.bookId ?? errors.chapterStart} />
          <Field id="day-prompt" label="Reflection prompt" optional error={errors.reflectionPrompt}>
            <Textarea {...fieldAria("day-prompt", errors.reflectionPrompt)} value={prompt} maxLength={1000} onChange={(e) => setPrompt(e.target.value)} />
          </Field>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={save} disabled={pending}>{pending ? "Saving…" : "Save day"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
