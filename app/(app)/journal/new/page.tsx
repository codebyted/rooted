import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { JournalEditor } from "@/components/journal/journal-editor";
import { requireMember } from "@/lib/auth";
import { JOURNAL_CATEGORIES, type JournalCategory } from "@/lib/constants";
import { formatLongDate } from "@/lib/dates";

export const metadata: Metadata = { title: "New journal entry" };

export default async function NewJournalEntryPage({ searchParams }: PageProps<"/journal/new">) {
  const viewer = await requireMember();
  const params = await searchParams;
  const category = JOURNAL_CATEGORIES.some((c) => c.value === params.category) ? (params.category as JournalCategory) : "daily_reflection";
  const scripture = typeof params.ref === "string" ? params.ref.slice(0, 120) : "";
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/journal" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Journal
      </Link>
      <header>
        <p className="eyebrow">{formatLongDate(viewer.today)}</p>
        <h1 className="text-[2rem] font-semibold">New entry</h1>
      </header>
      <div className="surface p-5 sm:p-7">
        <JournalEditor initial={{ title: "", content: "", category, scriptureReference: scripture }} />
      </div>
    </div>
  );
}
