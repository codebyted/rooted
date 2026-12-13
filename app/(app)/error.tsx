"use client";

import { ErrorPanel } from "@/components/shared/error-panel";

export default function MemberError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel error={error} retry={retry} />;
}
