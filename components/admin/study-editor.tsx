"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/shared/field";
import { NativeSelect } from "@/components/admin/native-select";
import { PassageField } from "@/components/admin/passage-field";
import { saveStudy } from "@/app/actions/admin";
import type { PassageRef } from "@/lib/bible/references";
import type { ContentStatus } from "@/lib/constants";

export interface StudyEditorValues {
  title: string;
  theme: string;
  topic: string;
  passage: PassageRef | null;
  introduction: string;
  keyVerse: string;
  studyDate: string;
  position: number;
  status: ContentStatus;
  questions: string[];
}

export function StudyEditor({ studyId, initial }: { studyId: string | null; initial: StudyEditorValues }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof StudyEditorValues>(key: K, value: StudyEditorValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  const setQuestion = (index: number, text: string) =>
    setValues((v) => ({ ...v, questions: v.questions.map((q, i) => (i === index ? text : q)) }));
  const moveQuestion = (index: number, delta: number) =>
    setValues((v) => {
      const next = [...v.questions];
      const target = index + delta;
      if (target < 0 || target >= next.length) return v;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...v, questions: next };
    });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!values.passage) {
      setErrors({ bookId: "Enter the passage for this study." });
      toast.error("Enter the passage for this study.");
      return;
    }
    startTransition(async () => {
      const { passage, ...rest } = values;
      const result = await saveStudy(studyId, {
        ...rest,
        ...passage,
        questions: values.questions.map((q) => q.trim()).filter(Boolean),
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
        return;
      }
      setErrors({});
      toast.success(result.message);
      if (!studyId) router.replace(`/admin/content/studies/${result.data.id}`);
      else router.refresh();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <section className="surface space-y-4 p-5">
        <Field id="study-title" label="Title" error={errors.title}>
          <Input {...fieldAria("study-title", errors.title)} value={values.title} maxLength={160} onChange={(e) => set("title", e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="study-theme" label="Theme" optional hint="Used to group and filter studies" error={errors.theme}>
            <Input {...fieldAria("study-theme", errors.theme, true)} value={values.theme} maxLength={120} onChange={(e) => set("theme", e.target.value)} placeholder="e.g. Abiding" />
          </Field>
          <Field id="study-topic" label="Topic" optional error={errors.topic}>
            <Input {...fieldAria("study-topic", errors.topic)} value={values.topic} maxLength={120} onChange={(e) => set("topic", e.target.value)} placeholder="e.g. Fruitfulness" />
          </Field>
        </div>
        <PassageField initial={values.passage} onChange={(ref) => set("passage", ref)} error={errors.bookId ?? errors.chapterStart} />
        <Field id="study-intro" label="Introduction" optional hint="A short orientation members read before the passage" error={errors.introduction}>
          <Textarea {...fieldAria("study-intro", errors.introduction, true)} className="min-h-32" value={values.introduction} maxLength={6000} onChange={(e) => set("introduction", e.target.value)} />
        </Field>
        <Field id="study-key-verse" label="Suggested key verse" optional hint="A reference, e.g. John 15:5" error={errors.keyVerse}>
          <Input {...fieldAria("study-key-verse", errors.keyVerse, true)} value={values.keyVerse} maxLength={300} onChange={(e) => set("keyVerse", e.target.value)} />
        </Field>
      </section>

      <section className="surface space-y-4 p-5">
        <div>
          <h2 className="text-lg font-semibold">Reflection questions</h2>
          <p className="text-sm text-muted-foreground">Members answer these privately. Up to 20.</p>
        </div>
        {values.questions.length === 0 ? <p className="text-sm text-muted-foreground">No questions yet.</p> : null}
        <ol className="space-y-3">
          {values.questions.map((q, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-3 w-5 shrink-0 text-right text-sm text-muted-foreground tabular-nums">{i + 1}.</span>
              <Textarea
                aria-label={`Question ${i + 1}`}
                className="min-h-16 flex-1"
                value={q}
                maxLength={500}
                onChange={(e) => setQuestion(i, e.target.value)}
              />
              <div className="flex flex-col gap-1">
                <Button type="button" variant="ghost" size="icon-xs" aria-label={`Move question ${i + 1} up`} disabled={i === 0} onClick={() => moveQuestion(i, -1)}>
                  <ArrowUp className="size-4" aria-hidden="true" />
                </Button>
                <Button type="button" variant="ghost" size="icon-xs" aria-label={`Move question ${i + 1} down`} disabled={i === values.questions.length - 1} onClick={() => moveQuestion(i, 1)}>
                  <ArrowDown className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove question ${i + 1}`}
                  onClick={() => set("questions", values.questions.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
        <Button type="button" variant="outline" size="sm" disabled={values.questions.length >= 20} onClick={() => set("questions", [...values.questions, ""])}>
          <Plus className="size-4" aria-hidden="true" />
          Add question
        </Button>
      </section>

      <section className="surface grid gap-4 p-5 sm:grid-cols-3">
        <Field id="study-status" label="Status" error={errors.status} hint="Publishing notifies members once">
          <NativeSelect id="study-status" className="w-full" value={values.status} onChange={(e) => set("status", e.target.value as ContentStatus)}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </NativeSelect>
        </Field>
        <Field id="study-date" label="Scheduled date" optional hint="Shown as the study of the day on this date" error={errors.studyDate}>
          <Input {...fieldAria("study-date", errors.studyDate, true)} type="date" value={values.studyDate} onChange={(e) => set("studyDate", e.target.value)} />
        </Field>
        <Field id="study-position" label="Order" hint="Undated studies rotate daily in this order" error={errors.position}>
          <Input
            {...fieldAria("study-position", errors.position, true)}
            type="number"
            inputMode="numeric"
            min={0}
            value={values.position}
            onChange={(e) => set("position", Number(e.target.value) || 0)}
          />
        </Field>
      </section>

      <div className="sticky bottom-4 z-10 flex justify-end gap-2 rounded-2xl border border-border bg-ivory/95 p-3 shadow-lift backdrop-blur">
        <Button type="button" variant="outline" onClick={() => router.push("/admin/content")} disabled={pending}>
          Back
        </Button>
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : studyId ? "Save study" : "Create study"}</Button>
      </div>
    </form>
  );
}
