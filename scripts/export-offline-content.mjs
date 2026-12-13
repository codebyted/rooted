#!/usr/bin/env node
// Exports the content the offline app ships with, from the Supabase project in .env.local:
//
//   npm run offline:content
//
// Writes offline/public/content/:
//   translations.json            the public-domain translations and their attribution
//   bible/<ID>/<book>.json       every verse, one file per book: { "<chapter>": [[verse, text], ...] }
//   daily-verses.json            the verse-of-the-day rotation
//   studies.json, plans.json     published Bible studies (with questions) and reading plans (with days)
//   reference.json               point rules, achievements and built-in habits
//   manifest.json                export time and counts
//
// It signs in as a member (published content is readable by members only) with
// CONTENT_EMAIL and CONTENT_PASSWORD, or the seeded member@rooted.test account and
// TEST_USER_PASSWORD. Only the publishable key is used. No password is printed.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const email = process.env.CONTENT_EMAIL || "member@rooted.test";
const password = process.env.CONTENT_PASSWORD || process.env.TEST_USER_PASSWORD;

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}
if (!url || !key) fail("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are required (.env.local).");
if (!password) fail("Set CONTENT_EMAIL and CONTENT_PASSWORD (or TEST_USER_PASSWORD) to a member account.");

const OUT = resolve(import.meta.dirname, "..", "offline", "public", "content");
const supabase = createClient(url, key, { auth: { persistSession: false } });

const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
if (signInError) fail(`Could not sign in as ${email}: ${signInError.message}`);

async function select(table, columns, build = (q) => q) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(supabase.from(table).select(columns)).range(from, from + 999);
    if (error) fail(`Reading ${table} failed: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

function write(path, value) {
  const file = join(OUT, path);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
}

rmSync(OUT, { recursive: true, force: true });

// ---------------------------------------------------------------- Scripture
const translations = await select("bible_translations", "id, name, language, license, attribution, source_url, is_default", (q) =>
  q.order("is_default", { ascending: false }).order("name"),
);
write(
  "translations.json",
  translations.map((t) => ({
    id: t.id,
    name: t.name,
    language: t.language,
    license: t.license,
    attribution: t.attribution,
    sourceUrl: t.source_url,
    isDefault: t.is_default,
  })),
);

const books = await select("bible_books", "id, chapter_count", (q) => q.order("id"));
const verseCounts = {};
for (const t of translations) {
  let count = 0;
  for (const book of books) {
    const verses = await select("bible_verses", "chapter, verse, text", (q) =>
      q.eq("translation_id", t.id).eq("book_id", book.id).order("chapter").order("verse"),
    );
    const chapters = {};
    for (const v of verses) (chapters[v.chapter] ??= []).push([v.verse, v.text]);
    write(`bible/${t.id}/${book.id}.json`, chapters);
    count += verses.length;
  }
  verseCounts[t.id] = count;
  console.log(`${t.id}: ${count} verses`);
}

const dailyVerses = await select("daily_verses", "book_id, chapter, verse_start, verse_end, theme", (q) => q.order("id"));
write(
  "daily-verses.json",
  dailyVerses.map((d) => ({ bookId: d.book_id, chapter: d.chapter, verseStart: d.verse_start, verseEnd: d.verse_end, theme: d.theme })),
);

// ---------------------------------------------------------------- studies and plans
const studies = await select(
  "bible_studies",
  "id, title, theme, topic, book_id, chapter_start, verse_start, chapter_end, verse_end, introduction, key_verse, study_date, position, created_at, bible_study_questions(id, position, question)",
  (q) => q.eq("status", "published").order("position").order("created_at"),
);
write(
  "studies.json",
  studies.map((s) => ({
    id: s.id,
    title: s.title,
    theme: s.theme,
    topic: s.topic,
    book_id: s.book_id,
    chapter_start: s.chapter_start,
    verse_start: s.verse_start,
    chapter_end: s.chapter_end,
    verse_end: s.verse_end,
    introduction: s.introduction,
    key_verse: s.key_verse,
    study_date: s.study_date,
    position: s.position,
    questions: [...s.bible_study_questions].sort((a, b) => a.position - b.position).map((q) => ({ id: q.id, question: q.question })),
  })),
);

const plans = await select(
  "reading_plans",
  "id, slug, title, summary, description, category, created_at, reading_plan_days(id, day_number, title, book_id, chapter_start, verse_start, chapter_end, verse_end, reflection_prompt)",
  (q) => q.eq("status", "published").order("created_at"),
);
write(
  "plans.json",
  plans.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    description: p.description,
    category: p.category,
    days: [...p.reading_plan_days].sort((a, b) => a.day_number - b.day_number),
  })),
);

// ---------------------------------------------------------------- rules
const [pointRules, achievements, habitDefinitions] = await Promise.all([
  select("point_rules", "key, label, description, points, is_active"),
  select("achievements", "key, name, description, icon, criteria, threshold, position", (q) => q.order("position")),
  select("habit_definitions", "key, name, description, icon, point_rule_key, default_position", (q) => q.order("default_position")),
]);
write("reference.json", { pointRules, achievements, habitDefinitions });

write("manifest.json", {
  exportedAt: new Date().toISOString(),
  verses: verseCounts,
  studies: studies.length,
  plans: plans.length,
  dailyVerses: dailyVerses.length,
});

await supabase.auth.signOut();
console.log(`Exported ${studies.length} studies, ${plans.length} plans, ${dailyVerses.length} daily verses to offline/public/content.`);
