"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { deleteSavedVerse, updateSavedVerseNote } from "@/app/actions/bible";

export function SavedVerseCard({
  id,
  reference,
  href,
  text,
  translationId,
  note,
  savedOn,
}: {
  id: string;
  reference: string;
  href: string;
  text: string;
  translationId: string;
  note: string;
  savedOn: string;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(note);
  const [pending, startTransition] = useTransition();

  return (
    <article className="surface space-y-3 p-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <Link href={href} className="font-semibold text-forest hover:underline">{reference}</Link>
          <p className="text-xs text-muted-foreground">{translationId} · saved {savedOn}</p>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={`Edit note for ${reference}`} onClick={() => setEditing((e) => !e)}>
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${reference}`}
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await deleteSavedVerse(id);
                if (result.ok) toast.success(result.message);
                else toast.error(result.error);
              })
            }
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </header>
      <blockquote className="font-serif leading-relaxed">{text}</blockquote>
      {editing ? (
        <div className="space-y-2">
          <label htmlFor={`note-${id}`} className="sr-only">Note</label>
          <Textarea id={`note-${id}`} value={value} maxLength={2000} onChange={(e) => setValue(e.target.value)} placeholder="Why does this verse matter to you?" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => { setValue(note); setEditing(false); }}>Cancel</Button>
            <Button
              size="sm"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await updateSavedVerseNote(id, value);
                  if (result.ok) {
                    toast.success(result.message);
                    setEditing(false);
                  } else toast.error(result.error);
                })
              }
            >
              Save note
            </Button>
          </div>
        </div>
      ) : note ? (
        <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">{note}</p>
      ) : null}
    </article>
  );
}
