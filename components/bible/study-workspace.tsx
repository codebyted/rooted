"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CircleCheck, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { completeStudy, saveStudyNotes } from "@/app/actions/bible";

interface Question {
  id: string;
  question: string;
}

export interface StudyNotesValue {
  answers: Record<string, string>;
  reflection: string;
  application: string;
  keyVerse: string;
}

export function StudyWorkspace({
  studyId,
  questions,
  initial,
  completed,
  suggestedKeyVerse,
}: {
  studyId: string;
  questions: Question[];
  initial: StudyNotesValue;
  completed: boolean;
  suggestedKeyVerse: string;
}) {
  const [values, setValues] = useState<StudyNotesValue>(initial);
  const [dirty, setDirty] = useState(false);
  const [saving, startSaving] = useTransition();
  const [completing, startCompleting] = useTransition();
  const [isComplete, setIsComplete] = useState(completed);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const valuesRef = useRef(values);
  useEffect(() => {
    valuesRef.current = values;
  }, [values]);

  const update = (patch: Partial<StudyNotesValue>) => {
    setValues((v) => ({ ...v, ...patch }));
    setDirty(true);
  };

  const save = async (quiet = false) => {
    const result = await saveStudyNotes(studyId, valuesRef.current);
    if (!result.ok) {
      toast.error(result.error);
      return false;
    }
    setDirty(false);
    setSavedAt(new Date());
    if (!quiet) toast.success("Notes saved");
    return true;
  };

  // Gentle autosave a few seconds after typing stops.
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => startSaving(async () => void (await save(true))), 4000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, dirty]);

  // Warn before leaving with unsaved notes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const complete = () =>
    startCompleting(async () => {
      if (dirty && !(await save(true))) return;
      const result = await completeStudy(studyId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setIsComplete(true);
      toast.success(result.message);
    });

  return (
    <div className="space-y-8">
      {questions.length > 0 ? (
        <section aria-labelledby="questions-heading" className="space-y-5">
          <h2 id="questions-heading" className="text-xl font-semibold">Questions for reflection</h2>
          <ol className="space-y-5">
            {questions.map((q, i) => (
              <li key={q.id} className="space-y-2">
                <Label htmlFor={`q-${q.id}`} className="text-[0.95rem] leading-relaxed font-medium">
                  <span className="mr-2 font-heading text-earth">{i + 1}.</span>
                  {q.question}
                </Label>
                <Textarea
                  id={`q-${q.id}`}
                  value={values.answers[q.id] ?? ""}
                  maxLength={5000}
                  placeholder="Write your thoughts…"
                  onChange={(e) => update({ answers: { ...values.answers, [q.id]: e.target.value } })}
                />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="reflection-heading" className="space-y-5">
        <h2 id="reflection-heading" className="text-xl font-semibold">Reflect &amp; apply</h2>
        <div className="space-y-2">
          <Label htmlFor="reflection">What is God showing you through this passage?</Label>
          <Textarea id="reflection" className="min-h-32" maxLength={10000} value={values.reflection} onChange={(e) => update({ reflection: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="application">How will you live this out this week?</Label>
          <Textarea id="application" maxLength={5000} value={values.application} onChange={(e) => update({ application: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="keyVerse">A verse to carry with you</Label>
          <Input id="keyVerse" maxLength={500} placeholder={suggestedKeyVerse} value={values.keyVerse} onChange={(e) => update({ keyVerse: e.target.value })} />
        </div>
      </section>

      <div className="sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+0.75rem)] z-20 flex flex-col gap-3 rounded-2xl border border-border bg-card/95 p-3 shadow-lift backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:bottom-4">
        <p className="px-1 text-xs text-muted-foreground" aria-live="polite">
          {saving ? "Saving…" : dirty ? "Unsaved changes" : savedAt ? `Saved at ${savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Your notes are private to you."}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => startSaving(async () => void (await save()))} disabled={saving || !dirty}>
            <Save className="size-4" aria-hidden="true" />
            Save
          </Button>
          {isComplete ? (
            <span className="inline-flex h-10 items-center gap-2 rounded-xl bg-sage-soft px-4 text-sm font-medium text-forest">
              <CircleCheck className="size-4" aria-hidden="true" /> Completed
            </span>
          ) : (
            <Button onClick={complete} disabled={completing}>
              <CircleCheck className="size-4" aria-hidden="true" />
              {completing ? "Completing…" : "Mark complete"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
