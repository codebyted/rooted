import Link from "next/link";
import { BookOpen, HandHeart, Lock, Sprout, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";
import { APP_NAME } from "@/lib/env";

const FEATURES = [
  { icon: BookOpen, title: "Daily Bible study", text: "Guided studies and reading plans with space to reflect, answer and apply." },
  { icon: Sprout, title: "Gentle rhythms", text: "Track reading, prayer and journaling at your pace. No pressure, just growth." },
  { icon: Users, title: "A small group", text: "Join a balanced group, take turns leading, and study together each week." },
  { icon: HandHeart, title: "Prayer together", text: "Keep requests private or share with your group, and celebrate answers." },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild>
            <Link href="/register">Get started</Link>
          </Button>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
          <div className="space-y-7">
            <p className="eyebrow">Bible study · Habits · Community</p>
            <h1 className="text-[2.6rem] leading-[1.08] font-semibold sm:text-[3.4rem]">
              Grow deeper in the Word, <em className="text-sage not-italic sm:italic">together.</em>
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
              {APP_NAME} is a quiet place to study Scripture, build lasting spiritual rhythms, pray with others and grow
              alongside a small group.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/register">Create your account</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">I already have one</Link>
              </Button>
            </div>
          </div>
          <figure className="surface relative overflow-hidden p-8 sm:p-10">
            <div aria-hidden="true" className="absolute -top-16 -right-16 size-56 rounded-full bg-sage-soft" />
            <div aria-hidden="true" className="absolute -bottom-20 -left-10 size-48 rounded-full bg-earth-soft" />
            <blockquote className="relative font-heading text-2xl leading-snug text-forest italic sm:text-[1.7rem]">
              “Rooted and built up in Him, established in the faith as you were taught, and overflowing with thankfulness.”
            </blockquote>
            <figcaption className="relative mt-5 text-sm text-muted-foreground">Colossians 2:7 · Berean Standard Bible</figcaption>
          </figure>
        </section>

        <section className="border-y border-border bg-ivory">
          <div className="mx-auto grid max-w-6xl gap-6 px-5 py-16 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="space-y-3">
                <span className="grid size-11 place-items-center rounded-xl bg-sage-soft text-forest">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h2 className="text-lg font-semibold">{title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 py-16 text-center sm:px-8">
          <span className="mx-auto mb-4 grid size-11 place-items-center rounded-full bg-earth-soft text-earth">
            <Lock className="size-5" aria-hidden="true" />
          </span>
          <h2 className="text-2xl font-semibold">Your journal stays yours</h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            Journal entries and private prayer requests are protected at the database level. Not your group, not your
            leader, not even an administrator can read them.
          </p>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} {APP_NAME}</p>
          <p>Scripture quotations from the Berean Standard Bible (public domain).</p>
        </div>
      </footer>
    </div>
  );
}
