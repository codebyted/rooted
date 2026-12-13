"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveSession } from "@/app/actions/community";
import type { SessionType } from "@/lib/constants";

export interface SessionFormValues {
  sessionType: SessionType;
  topic: string;
  scripture: string;
  studyId: string;
  questions: string[];
  notes: string;
  scheduledAt: string;
}

export function SessionForm({
  groupId,
  weekStart,
  initial,
  studies,
}: {
  groupId: string;
  weekStart: string;
  initial: SessionFormValues;
  studies: { id: string; title: string; reference: string; questions: string[] }[];
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [pending, startTransition] = useTransition();
  const set = (patch: Partial<SessionFormValues>) => setValues((v) => ({ ...v, ...patch }));

  const applyStudy = (id: string) => {
    const study = studies.find((s) => s.id === id);
    if (!study) return set({ studyId: "" });
    set({
      studyId: id,
      topic: values.topic || study.title,
      scripture: values.scripture || study.reference,
      questions: values.questions.some((q) => q.trim()) ? values.questions : study.questions,
    });
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          // datetime-local has no zone: convert in the browser, which knows the member's local time.
          const scheduledAt = values.scheduledAt ? new Date(values.scheduledAt).toISOString() : "";
          const result = await saveSession(groupId, weekStart, { ...values, scheduledAt });
          if (!result.ok) return void toast.error(result.error);
          toast.success(result.message);
          router.push(`/community/sessions/${result.data.id}`);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="s-type">Session type</Label>
          <Select value={values.sessionType} onValueChange={(v) => set({ sessionType: v as SessionType })}>
            <SelectTrigger id="s-type" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="bible_study">Bible study</SelectItem>
              <SelectItem value="prayer_meeting">Prayer meeting</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="s-when">Date and time</Label>
          <Input id="s-when" type="datetime-local" value={values.scheduledAt} onChange={(e) => set({ scheduledAt: e.target.value })} />
        </div>
      </div>
      {values.sessionType === "bible_study" && studies.length > 0 ? (
        <div className="space-y-2">
          <Label htmlFor="s-study">Base it on a published study (optional)</Label>
          <Select value={values.studyId || "none"} onValueChange={(v) => applyStudy(v === "none" ? "" : v)}>
            <SelectTrigger id="s-study" className="w-full"><SelectValue placeholder="Choose a study" /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="none">No linked study</SelectItem>
              {studies.map((s) => <SelectItem key={s.id} value={s.id}>{s.title} · {s.reference}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="s-topic">Topic</Label>
          <Input id="s-topic" maxLength={160} value={values.topic} onChange={(e) => set({ topic: e.target.value })} placeholder="e.g. Abiding in Christ" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="s-scripture">Scripture</Label>
          <Input id="s-scripture" maxLength={200} value={values.scripture} onChange={(e) => set({ scripture: e.target.value })} placeholder="e.g. John 15:1–11" />
        </div>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Discussion questions</legend>
        <ol className="space-y-2">
          {values.questions.map((q, i) => (
            <li key={i} className="flex gap-2">
              <Label htmlFor={`s-q-${i}`} className="sr-only">Question {i + 1}</Label>
              <Input id={`s-q-${i}`} maxLength={500} value={q} onChange={(e) => set({ questions: values.questions.map((x, j) => (j === i ? e.target.value : x)) })} />
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove question ${i + 1}`} onClick={() => set({ questions: values.questions.filter((_, j) => j !== i) })}>
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ol>
        {values.questions.length < 20 ? (
          <Button type="button" variant="outline" size="sm" onClick={() => set({ questions: [...values.questions, ""] })}>
            <Plus className="size-4" aria-hidden="true" />Add question
          </Button>
        ) : null}
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="s-notes">Leader&apos;s notes</Label>
        <Textarea id="s-notes" className="min-h-28" maxLength={10000} value={values.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Opening prayer, key points, how you'll close…" />
        <p className="text-xs text-muted-foreground">Visible to your group, so everyone can prepare.</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save session"}</Button>
      </div>
    </form>
  );
}
