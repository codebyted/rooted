#!/usr/bin/env node
// Imports public-domain Bible text into the `bible_verses` table.
//
// Usage:
//   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=... npm run bible:import -- BSB KJV
//
// The script signs in as an administrator with the publishable key and calls the
// `admin_import_bible_verses` RPC, which checks the administrator role server-side.
// No service-role key is involved. Source: github.com/scrollmapper/bible_databases
// (BSB is public domain since 2023; KJV is public domain outside the UK).

import { readFile } from "node:fs/promises";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const SOURCES = {
  BSB: "https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/BSB.json",
  KJV: "https://raw.githubusercontent.com/scrollmapper/bible_databases/master/formats/json/KJV.json",
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const translations = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const fileArg = process.argv.find((a) => a.startsWith("--file="))?.slice(7);

if (!url || !key) fail("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are required (.env.local).");
if (!email || !password) fail("Set ADMIN_EMAIL and ADMIN_PASSWORD for an administrator account.");
if (translations.length === 0) fail("Name at least one translation, e.g. `npm run bible:import -- BSB`.");

const supabase = createClient(url, key, { auth: { persistSession: false } });

const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
if (authError) fail(`Sign-in failed: ${authError.message}`);

const { data: books, error: booksError } = await supabase.from("bible_books").select("id,name,chapter_count").order("id");
if (booksError) fail(booksError.message);

for (const translation of translations) {
  const source = SOURCES[translation];
  if (!source && !fileArg) fail(`No known source for ${translation}. Pass --file=path/to.json.`);

  console.log(`\n${translation}: loading ${fileArg ?? source}`);
  const raw = fileArg ? await readFile(fileArg, "utf8") : await (await fetch(source)).text();
  const bible = JSON.parse(raw);
  if (!Array.isArray(bible.books) || bible.books.length !== 66) fail(`Expected 66 books, found ${bible.books?.length}.`);

  let total = 0;
  for (let i = 0; i < 66; i++) {
    const book = bible.books[i];
    const meta = books[i];
    if (book.chapters.length !== meta.chapter_count) {
      console.warn(`  ! ${meta.name}: source has ${book.chapters.length} chapters, catalogue expects ${meta.chapter_count}`);
    }
    const rows = [];
    for (const chapter of book.chapters) {
      for (const verse of chapter.verses) {
        const text = String(verse.text ?? "").replace(/\s+/g, " ").trim();
        if (text) rows.push({ b: meta.id, c: chapter.chapter, v: verse.verse, t: text });
      }
    }
    // Keep requests comfortably small.
    for (let start = 0; start < rows.length; start += 1500) {
      const chunk = rows.slice(start, start + 1500);
      const { data, error } = await withRetry(() =>
        supabase.rpc("admin_import_bible_verses", { p_translation: translation, p_rows: chunk }),
      );
      if (error) fail(`${meta.name}: ${error.message}`);
      total += data ?? 0;
    }
    process.stdout.write(`  ${meta.name.padEnd(16)} ${rows.length} verses\n`);
  }
  console.log(`${translation}: ${total} verses imported.`);
}

await supabase.auth.signOut();

async function withRetry(fn, attempts = 3) {
  let last;
  for (let i = 0; i < attempts; i++) {
    last = await fn();
    if (!last.error) return last;
    await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
  }
  return last;
}

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}
