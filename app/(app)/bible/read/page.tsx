import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { requireMember } from "@/lib/auth";
import { BIBLE_BOOKS } from "@/lib/bible/books";

export const metadata: Metadata = { title: "Read the Bible" };

export default async function ReadIndexPage({ searchParams }: PageProps<"/bible/read">) {
  await requireMember();
  const params = await searchParams;
  const t = typeof params.t === "string" && /^[A-Za-z0-9]{2,16}$/.test(params.t) ? `?t=${params.t}` : "";
  const groups = [
    { label: "Old Testament", books: BIBLE_BOOKS.filter((b) => b.testament === "OT") },
    { label: "New Testament", books: BIBLE_BOOKS.filter((b) => b.testament === "NT") },
  ];
  return (
    <div className="space-y-8">
      <PageHeader title="Read" description="Choose a book to begin. Your place is a tap away." />
      {groups.map((group) => (
        <section key={group.label} aria-labelledby={group.label}>
          <h2 id={group.label} className="mb-3 text-lg font-semibold">{group.label}</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {group.books.map((book) => (
              <li key={book.id}>
                <Link href={`/bible/read/${book.slug}/1${t}`} className="flex items-center justify-between rounded-xl border border-border bg-card px-3.5 py-3 text-sm transition-colors hover:border-sage hover:bg-sage-soft/50">
                  <span className="font-medium">{book.name}</span>
                  <span className="text-xs text-muted-foreground">{book.chapters}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
