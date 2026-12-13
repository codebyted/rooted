import Link from "next/link";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/env";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-8", className)}>
      <rect width="64" height="64" rx="16" fill="var(--forest)" />
      <path d="M32 14c-7 6-10 12-10 18a10 10 0 0 0 20 0c0-6-3-12-10-18Z" fill="var(--sage-soft)" />
      <path
        d="M32 28v22M32 42l-7 6M32 42l7 6M32 36l-5-4"
        stroke="var(--forest)"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 rounded-lg", className)}>
      <LogoMark />
      <span className="font-heading text-xl font-semibold tracking-tight text-forest">{APP_NAME}</span>
    </Link>
  );
}
