import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Quote } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PassageText } from "@/components/bible/passage-text";
import { TranslationSwitcher } from "@/components/bible/translation-switcher";
import { StudyWorkspace } from "@/components/bible/study-workspace";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getBibleProvider } from "@/lib/bible/provider";
import { formatReference, readerHref, refFromRow } from "@/lib/bible/references";

const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: PageProps<"/bible/study/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return { title: "Study" };
  const supabase = await createClient();
  const { data } = await supabase.from("bible_studies").select("title").eq("id", id).maybeSingle();
  return { title: data?.title ?? "Study" };
}

export default async function StudyPage({ params, searchParams }: PageProps<"/bible/study/[id]">) {
  const viewer = await requireMember();
  const { id } = await params;
  const query = await searchParams;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const provider = getBibleProvider(supabase);

  const [{ data: study }, { data: questions }, { data: notes }, { data: completion }, translations] = await Promise.all([
    supabase
      .from("bible_studies")
      .select("id, title, theme, topic, book_id, chapter_start, verse_start, chapter_end, verse_end, introduction, key_verse, status")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("bible_study_questions").select("id, question").eq("study_id", id).order("position"),
    supabase.from("study_notes").select("answers, reflection, application, key_verse").eq("study_id", id).maybeSingle(),
    supabase.from("bible_study_completions").select("completed_at").eq("study_id", id).maybeSingle(),
    provider.listTranslations(),
  ]);
  if (!study) notFound();

  const requested = typeof query.t === "string" ? query.t : undefined;
  const translation = translations.find((t) => t.id === requested)?.id ?? viewer.preferredTranslation;
  const ref = refFromRow(study);
  const verses = await provider.getPassage(translation, ref);
  const answers =
    notes?.answers && typeof notes.answers === "object" && !Array.isArray(notes.answers)
      ? Object.fromEntries(Object.entries(notes.answers).filter((e): e is [string, string] => typeof e[1] === "string"))
      : {};

  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <Link href="/bible/studies" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> All studies
      </Link>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {study.theme ? <Badge variant="secondary">{study.theme}</Badge> : null}
          {study.topic ? <Badge variant="outline">{study.topic}</Badge> : null}
          {study.status !== "published" ? <Badge variant="destructive">{study.status}</Badge> : null}
        </div>
        <h1 className="text-[2rem] leading-tight font-semibold">{study.title}</h1>
        <p className="font-medium text-sage">{formatReference(ref)}</p>
      </header>

      {study.introduction ? (
        <section aria-label="Introduction" className="space-y-3 text-[1.02rem] leading-relaxed text-foreground/90">
          {study.introduction.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </section>
      ) : null}

      <section aria-labelledby="passage-heading" className="surface space-y-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="passage-heading" className="flex items-center gap-2 text-lg font-semibold">
            <BookOpen className="size-5 text-sage" aria-hidden="true" />
            {formatReference(ref)}
          </h2>
          <TranslationSwitcher translations={translations} value={translation} />
        </div>
        <PassageText verses={verses} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>{translations.find((t) => t.id === translation)?.name}</span>
          <Link href={readerHref(ref, translation)} className="font-medium text-forest hover:underline">
            Read the full chapter
          </Link>
        </div>
      </section>

      {study.key_verse ? (
        <aside className="flex gap-3 rounded-2xl bg-earth-soft p-5">
          <Quote className="mt-0.5 size-5 shrink-0 text-earth" aria-hidden="true" />
          <div>
            <p className="eyebrow mb-1">Key verse</p>
            <p className="font-heading text-lg">{study.key_verse}</p>
          </div>
        </aside>
      ) : null}

      <StudyWorkspace
        studyId={study.id}
        questions={questions ?? []}
        completed={Boolean(completion)}
        suggestedKeyVerse={study.key_verse || "e.g. John 15:5"}
        initial={{
          answers,
          reflection: notes?.reflection ?? "",
          application: notes?.application ?? "",
          keyVerse: notes?.key_verse ?? "",
        }}
      />
    </article>
  );
}
