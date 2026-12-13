// Pages read on-device data through useLive. After any change, actions call refreshAll(),
// which re-runs every mounted loader before the action returns, so the screen shows the
// saved state as soon as the change completes (no stale flash after optimistic updates).
import { useEffect, useEffectEvent, useState } from "react";

const loaders = new Set<() => Promise<void>>();

export async function refreshAll(): Promise<void> {
  await Promise.all([...loaders].map((load) => load()));
}

type Loaded<T> = { deps: readonly unknown[] } & ({ value: T } | { error: unknown });

const sameDeps = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((item, i) => Object.is(item, b[i]));

export function useLive<T>(load: () => Promise<T>, deps: readonly unknown[]): T | undefined {
  const [state, setState] = useState<Loaded<T> | null>(null);
  const loadLatest = useEffectEvent(() => load());

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const value = await loadLatest();
        if (active) setState({ deps, value });
      } catch (error) {
        console.error("[offline] loading failed", error);
        if (active) setState({ deps, error });
      }
    };
    loaders.add(run);
    void run();
    return () => {
      active = false;
      loaders.delete(run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // A result for other inputs (say, the previous chapter) is not shown while the new one loads.
  if (!state || !sameDeps(state.deps, deps)) return undefined;
  if ("error" in state) throw state.error;
  return state.value;
}
