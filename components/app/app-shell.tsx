"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Ellipsis, LogOut } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Logo } from "@/components/shared/logo";
import { UserAvatar } from "@/components/shared/user-avatar";
import { NotificationBell } from "@/components/app/notification-bell";
import { ADMIN_ENTRY, MOBILE_NAV, MORE_NAV, PRIMARY_NAV, isActive, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface ShellUser {
  fullName: string;
  avatarUrl: string | null;
  groupName: string | null;
  isAdmin: boolean;
}

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE_NAV.some((item) => isActive(pathname, item.href)) || isActive(pathname, "/admin");

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_1fr]">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-forest px-4 py-2 text-ivory focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex items-center justify-between px-5 pt-6 pb-4">
          <Logo href="/home" />
          <NotificationBell />
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="space-y-1">
            {PRIMARY_NAV.map((item) => (
              <li key={item.href}>
                <SidebarLink item={item} active={isActive(pathname, item.href)} />
              </li>
            ))}
          </ul>
          {user.isAdmin ? (
            <div className="mt-6 border-t border-sidebar-border pt-4">
              <SidebarLink item={ADMIN_ENTRY} active={isActive(pathname, "/admin") || pathname.startsWith("/admin/")} />
            </div>
          ) : null}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <Link
            href="/profile"
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-sidebar-accent",
              isActive(pathname, "/profile") && "bg-sidebar-accent",
            )}
          >
            <UserAvatar name={user.fullName} src={user.avatarUrl} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{user.fullName}</span>
              <span className="block truncate text-xs text-muted-foreground">{user.groupName ?? "No group yet"}</span>
            </span>
          </Link>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-15 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-md lg:hidden">
          <Logo href="/home" className="[&_svg]:size-7 [&_span]:text-lg" />
          <div className="flex items-center gap-1">
            <NotificationBell />
            <Link href="/profile" aria-label="Your profile" className="grid size-10 place-items-center rounded-xl">
              <UserAvatar name={user.fullName} src={user.avatarUrl} className="size-8" />
            </Link>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-5xl px-4 pt-6 pb-safe-nav sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-ivory/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto grid h-(--bottom-nav-height) max-w-lg grid-cols-5">
          {MOBILE_NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium transition-colors",
                    active ? "text-forest" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-sage-soft")}>
                    <item.icon className="size-5" aria-hidden="true" />
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={cn(
                "flex h-full w-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium transition-colors",
                moreActive ? "text-forest" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className={cn("grid h-7 w-12 place-items-center rounded-full", moreActive && "bg-sage-soft")}>
                <Ellipsis className="size-5" aria-hidden="true" />
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl border-border bg-ivory px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <SheetHeader className="px-2">
            <SheetTitle className="font-heading text-lg">More</SheetTitle>
            <SheetDescription className="sr-only">More places in the app</SheetDescription>
          </SheetHeader>
          <ul className="grid grid-cols-3 gap-2 px-1">
            {[...MORE_NAV, ...(user.isAdmin ? [ADMIN_ENTRY] : [])].map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-22 flex-col items-center justify-center gap-2 rounded-2xl border text-center text-[0.8rem] font-medium transition-colors",
                      active ? "border-sage bg-sage-soft text-forest" : "border-border bg-card hover:bg-sage-soft/50",
                    )}
                  >
                    <item.icon className="size-5" aria-hidden="true" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <form action="/auth/signout" method="post" className="px-1 pt-2">
            <button
              type="submit"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-muted-foreground hover:bg-muted"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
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
  );
}
