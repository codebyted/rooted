import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StudyEditor, type StudyEditorValues } from "@/components/admin/study-editor";
import { createClient } from "@/lib/supabase/server";
import { refFromRow } from "@/lib/bible/references";

export const metadata: Metadata = { title: "Edit study" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMPTY: StudyEditorValues = {
  title: "",
  theme: "",
  topic: "",
  passage: null,
  introduction: "",
  keyVerse: "",
  studyDate: "",
  position: 0,
  status: "draft",
  questions: ["", "", ""],
};

export default async function AdminStudyPage({ params }: PageProps<"/admin/content/studies/[id]">) {
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !UUID.test(id)) notFound();

  let initial = EMPTY;
  let published = false;
  if (!isNew) {
    const supabase = await createClient();
    const [{ data: study }, { data: questions }] = await Promise.all([
      supabase.from("bible_studies").select("*").eq("id", id).maybeSingle(),
      supabase.from("bible_study_questions").select("question, position").eq("study_id", id).order("position"),
    ]);
    if (!study) notFound();
    published = study.status === "published";
    initial = {
      title: study.title,
      theme: study.theme,
      topic: study.topic,
      passage: refFromRow(study),
      introduction: study.introduction,
      keyVerse: study.key_verse,
      studyDate: study.study_date ?? "",
      position: study.position,
      status: study.status,
      questions: (questions ?? []).map((q) => q.question),
    };
  } else {
    const supabase = await createClient();
    const { data: last } = await supabase.from("bible_studies").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
    initial = { ...EMPTY, position: (last?.position ?? -1) + 1 };
  }

  return (
    <div className="space-y-6">
      <Link href="/admin/content" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> All studies
      </Link>
      <PageHeader
        title={isNew ? "New Bible study" : initial.title}
        description={isNew ? "Members read the passage in their chosen translation, then answer the questions privately." : undefined}
        actions={
          published ? (
            <Link href={`/bible/study/${id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline">
              View as a member <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null
        }
      />
      <StudyEditor studyId={isNew ? null : id} initial={initial} />
    </div>
  );
}
