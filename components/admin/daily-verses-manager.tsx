"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PassageField } from "@/components/admin/passage-field";
import { addDailyVerse, deleteDailyVerse } from "@/app/actions/admin";
import type { PassageRef } from "@/lib/bible/references";

export function DailyVerseForm() {
  const router = useRouter();
  const [passage, setPassage] = useState<PassageRef | null>(null);
  const [theme, setTheme] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [error, setError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  const add = () => {
    if (!passage || passage.verseStart === null || (passage.chapterEnd !== null && passage.chapterEnd !== passage.chapterStart)) {
      setError("Use verses within one chapter, e.g. Psalm 46:10 or Romans 8:28-30.");
      return;
    }
    startTransition(async () => {
      const result = await addDailyVerse({
        bookId: passage.bookId,
        chapter: passage.chapterStart,
        verseStart: passage.verseStart ?? 1,
        verseEnd: passage.verseEnd ?? passage.verseStart ?? 1,
        theme,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(result.message);
      setError(undefined);
      setPassage(null);
      setTheme("");
      setFormKey((k) => k + 1);
      router.refresh();
    });
  };

  return (
    <div key={formKey} className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-start">
      <PassageField label="Verse" initial={null} onChange={(ref) => { setPassage(ref); setError(undefined); }} error={error} />
      <div className="space-y-2">
        <Label htmlFor="verse-theme">Theme <span className="font-normal text-muted-foreground">(optional)</span></Label>
        <Input id="verse-theme" value={theme} maxLength={60} onChange={(e) => setTheme(e.target.value)} placeholder="e.g. Peace" />
      </div>
      <Button className="sm:mt-7" onClick={add} disabled={pending}>
        <Plus className="size-4" aria-hidden="true" />
        Add
      </Button>
    </div>
  );
}

export function DeleteVerseButton({ id, label }: { id: number; label: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Remove ${label}`}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await deleteDailyVerse(id);
          if (result.ok) {
            toast.success(result.message);
            router.refresh();
          } else toast.error(result.error);
        })
      }
    >
      <Trash2 className="size-4" aria-hidden="true" />
    </Button>
  );
}
