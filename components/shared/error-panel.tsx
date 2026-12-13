"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Friendly fallback for route error boundaries. Never shows internal error details. */
export function ErrorPanel({ error, retry, homeHref = "/home" }: { error: unknown; retry: () => void; homeHref?: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="mt-2 text-2xl font-semibold">We couldn&apos;t load this page</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This is usually temporary. Try again, and if it keeps happening, come back in a little while.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href={homeHref}>Go home</Link>
        </Button>
      </div>
      {digest ? <p className="mt-6 text-xs text-muted-foreground">Reference: {digest}</p> : null}
    </div>
  );
}
