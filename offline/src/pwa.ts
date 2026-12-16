// Registers the service worker that keeps Rooted on the device for use with no internet.
// The Android app serves the same files itself, so it does not use one.
import { toast } from "sonner";
import { ANDROID_APP_HOST } from "@offline/platform";

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || location.hostname === ANDROID_APP_HOST) return;
  const firstInstall = !navigator.serviceWorker.controller;
  let updateRequested = false;

  const offerUpdate = (worker: ServiceWorker) =>
    toast("A new version of Rooted is ready.", {
      id: "rooted-update",
      duration: Infinity,
      action: {
        label: "Update",
        onClick: () => {
          updateRequested = true;
          worker.postMessage("skip-waiting");
        },
      },
    });

  const track = (worker: ServiceWorker) =>
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && navigator.serviceWorker.controller) offerUpdate(worker);
      if (worker.state === "activated" && firstInstall) {
        toast.success("Rooted is saved on this device and now works without internet.", { id: "rooted-offline-ready" });
      }
    });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (updateRequested) location.reload();
  });

  void navigator.serviceWorker
    .register("/sw.js")
    .then((registration) => {
      if (registration.installing) track(registration.installing);
      if (registration.waiting && navigator.serviceWorker.controller) offerUpdate(registration.waiting);
      registration.addEventListener("updatefound", () => {
        if (registration.installing) track(registration.installing);
      });
      // Phones keep installed apps open for days; look for a new version when it comes back.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void registration.update().catch(() => undefined);
      });
    })
    .catch(() => undefined);
}
