// Stand-in for next/navigation in the offline app: a small router on the History API.
// The Android app answers every app path with index.html, so real paths (and #anchors)
// work just as they do on the website.
import { useMemo, useSyncExternalStore } from "react";
import { refreshAll } from "@offline/data/live";

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
if (typeof window !== "undefined") window.addEventListener("popstate", emit);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

interface NavigateOptions {
  replace?: boolean;
  scroll?: boolean;
}

export function navigate(href: string, { replace = false, scroll = true }: NavigateOptions = {}) {
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin) {
    window.location.href = url.href;
    return;
  }
  const target = url.pathname + url.search + url.hash;
  if (replace) window.history.replaceState(null, "", target);
  else window.history.pushState(null, "", target);
  emit();
  if (!scroll) return;
  if (url.hash) {
    // Wait for the page to render the element before scrolling to it.
    window.setTimeout(() => document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView({ block: "center" }), 120);
  } else {
    window.scrollTo(0, 0);
  }
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

export function useSearchParams(): URLSearchParams {
  const search = useSyncExternalStore(subscribe, () => window.location.search);
  return useMemo(() => new URLSearchParams(search), [search]);
}

const router = {
  push: (href: string, options?: { scroll?: boolean }) => navigate(href, options),
  replace: (href: string, options?: { scroll?: boolean }) => navigate(href, { ...options, replace: true }),
  refresh: () => void refreshAll(),
  back: () => window.history.back(),
  forward: () => window.history.forward(),
  prefetch: () => undefined,
};

export function useRouter() {
  return router;
}

export function redirect(href: string): never {
  navigate(href, { replace: true });
  throw new Error(`Redirected to ${href}`);
}

export function notFound(): never {
  navigate("/not-found", { replace: true });
  throw new Error("Not found");
}
