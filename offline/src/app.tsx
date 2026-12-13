import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import type { Translation } from "@/lib/bible/provider";
import { getProfile } from "@offline/data/profile";
import { getTranslations } from "@offline/data/content";
import { useLive } from "@offline/data/live";
import { navigate } from "@offline/shims/navigation";
import { Shell } from "@offline/ui/shell";
import { Welcome } from "@offline/ui/welcome";
import { LockScreen } from "@offline/ui/lock";
import { CommunityLaterPage, ErrorBoundary, NotFoundPage } from "@offline/ui/not-found";
import HomePage from "@offline/pages/home";
import HabitsPage from "@offline/pages/habits";
import PrayerPage from "@offline/pages/prayer";
import ProgressPage from "@offline/pages/progress";
import ProfilePage from "@offline/pages/profile";
import { JournalEntryPage, JournalPage, NewJournalEntryPage } from "@offline/pages/journal";
import {
  BibleHomePage,
  BibleLayout,
  ChapterPage,
  PlanPage,
  PlansPage,
  ReadIndexPage,
  SavedVersesPage,
  SearchPage,
  StudiesPage,
  StudyPage,
} from "@offline/pages/bible";

/** After this long in the background, a PIN-protected app locks again. */
const RELOCK_AFTER_MS = 60_000;

type Phase = { kind: "loading" } | { kind: "welcome"; translations: Translation[] } | { kind: "locked"; name: string } | { kind: "ready" };

/** Which screen to show: setup on first launch, the lock screen when a PIN is set, else the app. */
async function phaseFor(unlocked: boolean): Promise<Phase> {
  try {
    const profile = await getProfile();
    if (!profile) return { kind: "welcome", translations: await getTranslations() };
    return profile.pinHash && !unlocked ? { kind: "locked", name: profile.fullName } : { kind: "ready" };
  } catch (error) {
    console.error("[offline] start failed", error);
    return { kind: "ready" };
  }
}

export function App() {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const hiddenAt = useRef<number | null>(null);

  const start = useCallback((unlocked: boolean) => {
    void phaseFor(unlocked).then(setPhase);
  }, []);

  useEffect(() => {
    let active = true;
    void phaseFor(false).then((next) => {
      if (active) setPhase(next);
    });
    return () => {
      active = false;
    };
  }, []);

  // Lock again after the app has been in the background for a while.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
        return;
      }
      if (hiddenAt.current !== null && Date.now() - hiddenAt.current > RELOCK_AFTER_MS) start(false);
      hiddenAt.current = null;
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [start]);

  if (phase.kind === "loading") return null;
  if (phase.kind === "welcome") {
    return (
      <Welcome
        translations={phase.translations}
        onDone={() => {
          navigate("/home", { replace: true });
          start(true);
        }}
      />
    );
  }
  if (phase.kind === "locked") return <LockScreen name={phase.name} onUnlock={() => setPhase({ kind: "ready" })} />;
  return (
    <TooltipProvider delayDuration={300}>
      <Ready onLock={() => start(false)} />
    </TooltipProvider>
  );
}

function Ready({ onLock }: { onLock: () => void }) {
  const pathname = usePathname();
  const profile = useLive(getProfile, []);

  useEffect(() => {
    if (pathname === "/" || pathname === "/index.html") navigate("/home", { replace: true });
  }, [pathname]);

  if (profile === undefined) return <PageSkeleton />;
  return (
    <Shell name={profile?.fullName ?? ""} onLock={profile?.pinHash ? onLock : null}>
      <ErrorBoundary resetKey={pathname}>
        <Route pathname={pathname} />
      </ErrorBoundary>
    </Shell>
  );
}

function Route({ pathname }: { pathname: string }) {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const [first, second, third, fourth] = parts;

  switch (first) {
    case undefined:
    case "index.html":
    case "home":
      return <HomePage />;
    case "habits":
      return parts.length === 1 ? <HabitsPage /> : <NotFoundPage />;
    case "prayer":
      return parts.length === 1 ? <PrayerPage /> : <NotFoundPage />;
    case "progress":
      return parts.length === 1 ? <ProgressPage /> : <NotFoundPage />;
    case "profile":
      return parts.length === 1 ? <ProfilePage /> : <NotFoundPage />;
    case "community":
      return <CommunityLaterPage />;
    case "journal":
      if (parts.length === 1) return <JournalPage />;
      if (parts.length === 2 && second === "new") return <NewJournalEntryPage />;
      if (parts.length === 2) return <JournalEntryPage id={second} />;
      return <NotFoundPage />;
    case "bible":
      return <BibleLayout>{bibleRoute(parts.length, second, third, fourth)}</BibleLayout>;
    default:
      return <NotFoundPage />;
  }
}

function bibleRoute(length: number, second?: string, third?: string, fourth?: string) {
  if (length === 1) return <BibleHomePage />;
  if (second === "read" && length === 2) return <ReadIndexPage />;
  if (second === "read" && length === 4 && third && fourth) return <ChapterPage slug={third} chapterParam={fourth} />;
  if (second === "search" && length === 2) return <SearchPage />;
  if (second === "saved" && length === 2) return <SavedVersesPage />;
  if (second === "studies" && length === 2) return <StudiesPage />;
  if (second === "study" && length === 3 && third) return <StudyPage id={third} />;
  if (second === "plans" && length === 2) return <PlansPage />;
  if (second === "plans" && length === 3 && third) return <PlanPage slug={third} />;
  return <NotFoundPage />;
}
