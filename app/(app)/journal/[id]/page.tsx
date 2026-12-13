import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { JournalEditor } from "@/components/journal/journal-editor";
import { JournalEntryActions } from "@/components/journal/journal-entry-actions";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Journal entry" };

export default async function JournalEntryPage({ params }: PageProps<"/journal/[id]">) {
  const viewer = await requireMember();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: entry } = await supabase
    .from("journal_entries")
    .select("id, title, content, category, scripture_reference, answered_at, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();
  if (!entry) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/journal" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Journal
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            Written {formatDateTime(entry.created_at, viewer.timezone)}
            {entry.updated_at !== entry.created_at ? ` · edited ${formatDateTime(entry.updated_at, viewer.timezone)}` : ""}
          </p>
          <h1 className="text-[2rem] font-semibold">{entry.title}</h1>
        </div>
        <JournalEntryActions id={entry.id} isPrayer={entry.category === "prayer"} answered={Boolean(entry.answered_at)} />
      </header>
      <div className="surface p-5 sm:p-7">
        <JournalEditor
          entryId={entry.id}
          initial={{
            title: entry.title,
            content: entry.content,
            category: entry.category,
            scriptureReference: entry.scripture_reference ?? "",
          }}
        />
      </div>
    </div>
  );
}
