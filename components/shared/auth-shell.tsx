import { Logo } from "@/components/shared/logo";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-forest text-ivory lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.12]">
          <svg viewBox="0 0 400 600" className="absolute -right-24 bottom-0 h-[110%]" fill="none">
            <path d="M200 600V250" stroke="currentColor" strokeWidth="3" />
            <path d="M200 420c-40-30-90-40-130-30M200 360c40-30 90-40 130-30M200 300c-30-40-70-60-110-60M200 280c30-40 70-60 110-60" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            <path d="M200 600c-30 0-60-10-90-30M200 600c30 0 60-10 90-30M200 600c0-20-20-40-50-50M200 600c0-20 20-40 50-50" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="200" cy="170" r="110" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>
        <Logo className="[&_span]:text-ivory" />
        <figure className="relative max-w-md">
          <blockquote className="font-heading text-[1.65rem] leading-snug italic">
            “He is like a tree planted by streams of water, yielding its fruit in season, whose leaf does not wither.”
          </blockquote>
          <figcaption className="mt-4 text-sm tracking-wide text-ivory/75">Psalm 1:3 · Berean Standard Bible</figcaption>
        </figure>
        <p className="relative text-sm text-ivory/70">Study the Word. Build steady rhythms. Grow together.</p>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[26rem]">{children}</div>
        </div>
      </main>
    </div>
  );
}
