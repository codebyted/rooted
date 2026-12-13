"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ADMIN_NAV, isActive } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function AdminShell({ user, children }: { user: { fullName: string; avatarUrl: string | null }; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_1fr]">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-forest px-4 py-2 text-ivory focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="px-5 pt-6 pb-2">
          <Logo href="/admin" />
          <p className="mt-2 text-xs font-semibold tracking-[0.14em] text-earth uppercase">Administration</p>
        </div>
        <nav aria-label="Administration" className="flex-1 overflow-y-auto px-3 py-3">
          <ul className="space-y-1">
            {ADMIN_NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.92rem] font-medium transition-colors",
                      active ? "bg-sidebar-accent text-forest" : "text-foreground/80 hover:bg-sidebar-accent/60 hover:text-foreground",
                    )}
                  >
                    <item.icon className={cn("size-[1.15rem]", active ? "text-forest" : "text-muted-foreground")} aria-hidden="true" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="space-y-1 border-t border-sidebar-border p-3">
          <Link
            href="/home"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to the app
          </Link>
          <div className="flex items-center gap-3 px-3 py-2">
            <UserAvatar name={user.fullName} src={user.avatarUrl} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{user.fullName}</span>
              <span className="block text-xs text-muted-foreground">Administrator</span>
            </span>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-md lg:hidden">
          <div className="flex h-15 items-center justify-between px-4">
            <Logo href="/admin" className="[&_svg]:size-7 [&_span]:text-lg" />
            <Link href="/home" className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted">
              <ArrowLeft className="size-4" aria-hidden="true" />
              App
            </Link>
          </div>
          <nav aria-label="Administration" className="overflow-x-auto px-3 pb-2">
            <ul className="flex w-max gap-1">
              {ADMIN_NAV.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap transition-colors",
                        active ? "bg-forest text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <item.icon className="size-4" aria-hidden="true" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6 lg:px-10 lg:pt-10">
          {children}
        </main>
      </div>
    </div>
  );
}
