"use client";

import { ErrorPanel } from "@/components/shared/error-panel";

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="main" className="min-h-dvh">
      <ErrorPanel error={error} retry={retry} homeHref="/" />
    </main>
  );
}
