"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/shared/field";
import { JOURNAL_CATEGORIES, type JournalCategory } from "@/lib/constants";
import { journalSchema, type JournalInput } from "@/lib/validation";
import { createJournalEntry, updateJournalEntry } from "@/app/actions/journal";
import { cn } from "@/lib/utils";

export function JournalEditor({ entryId, initial }: { entryId?: string; initial?: JournalInput }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(journalSchema),
    defaultValues: initial ?? { title: "", content: "", category: "daily_reflection" as JournalCategory, scriptureReference: "" },
  });
  const { errors, isDirty } = form.formState;
  const category = useWatch({ control: form.control, name: "category" });
  const prompt = JOURNAL_CATEGORIES.find((c) => c.value === category)?.prompt;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      setFormError(null);
      if (entryId) {
        const result = await updateJournalEntry(entryId, values);
        if (!result.ok) return setFormError(result.error);
        toast.success(result.message);
        form.reset(values);
        router.refresh();
      } else {
        const result = await createJournalEntry(values);
        if (!result.ok) return setFormError(result.error);
        toast.success(result.message);
        router.replace(`/journal/${result.data.id}`);
      }
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Category</legend>
        <div className="flex flex-wrap gap-2">
          {JOURNAL_CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={category === c.value}
              onClick={() => form.setValue("category", c.value, { shouldDirty: true })}
              className={cn(
                "min-h-9 rounded-full border px-3.5 text-sm transition-colors",
                category === c.value ? "border-forest bg-forest text-ivory" : "border-input bg-card hover:bg-sage-soft/60",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
      </fieldset>
      <Field id="title" label="Title" error={errors.title?.message}>
        <Input maxLength={200} placeholder="Give this entry a title" {...fieldAria("title", errors.title?.message)} {...form.register("title")} />
      </Field>
      <Field id="content" label="Entry" error={errors.content?.message}>
        <Textarea
          className="min-h-72 font-serif text-[1.02rem] leading-[1.8]"
          maxLength={50000}
          placeholder={prompt}
          {...fieldAria("content", errors.content?.message)}
          {...form.register("content")}
        />
      </Field>
      <Field id="scriptureReference" label="Scripture reference" optional error={errors.scriptureReference?.message}>
        <Input maxLength={120} placeholder="e.g. Philippians 4:6–7" {...fieldAria("scriptureReference", errors.scriptureReference?.message)} {...form.register("scriptureReference")} />
      </Field>
      {formError ? (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">{formError}</p>
      ) : null}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Lock className="size-3.5" aria-hidden="true" /> Private to you. Not visible to your group, leaders or administrators.
        </p>
        <Button type="submit" disabled={pending || (Boolean(entryId) && !isDirty)}>
          {pending ? "Saving…" : entryId ? "Save changes" : "Save entry"}
        </Button>
      </div>
    </form>
  );
}
