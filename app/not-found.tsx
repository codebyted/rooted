import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/shared/logo";

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <LogoMark className="size-12" />
      <p className="eyebrow mt-6">Page not found</p>
      <h1 className="mt-2 text-3xl font-semibold">This path doesn&apos;t lead anywhere</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        The page may have moved, or the link may be incomplete. You might not have access to it.
      </p>
      <p className="scripture mt-6 max-w-sm text-sm text-muted-foreground">
        &ldquo;Your word is a lamp to my feet and a light to my path.&rdquo; — Psalm 119:105 (BSB)
      </p>
      <Button asChild className="mt-8">
        <Link href="/home">Go home</Link>
      </Button>
    </main>
  );
}
