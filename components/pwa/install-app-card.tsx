"use client";

import { Download, Share, SquarePlus, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setDeviceFlag, setInstallPrompt, useDeviceFlag, useDeviceInfo, useInstallPrompt } from "@/lib/pwa";
import { cn } from "@/lib/utils";

const DISMISS_KEY = "rooted:install-card-dismissed";

/**
 * Invites people to add the app to their home screen. Hidden once installed.
 * `dismissible` cards (on the home page) remember a dismissal on this device only.
 */
export function InstallAppCard({ appName, dismissible = false, className }: { appName: string; dismissible?: boolean; className?: string }) {
  const prompt = useInstallPrompt();
  const device = useDeviceInfo();
  const dismissed = useDeviceFlag(DISMISS_KEY);

  if (!device || device.standalone || (dismissible && dismissed)) return null;
  // On the home page, only suggest installing where it makes the biggest difference.
  if (dismissible && !prompt && !device.ios) return null;

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") setInstallPrompt(null);
  };

  return (
    <section
      aria-labelledby="install-app-title"
      className={cn("relative rounded-2xl border border-border bg-card p-4 sm:p-5", className)}
    >
      {dismissible ? (
        <button
          type="button"
          onClick={() => setDeviceFlag(DISMISS_KEY)}
          className="absolute top-3 right-3 grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label="Dismiss"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
      <div className="flex gap-3 pr-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sage-soft text-forest">
          <Smartphone className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-2">
          <h2 id="install-app-title" className="font-heading text-base font-semibold">
            Put {appName} on your home screen
          </h2>
          {prompt ? (
            <>
              <p className="text-sm text-muted-foreground">It opens like an app, full screen, and can send you reminders.</p>
              <Button size="sm" onClick={install}>
                <Download className="size-4" aria-hidden="true" />
                Install app
              </Button>
            </>
          ) : device.ios ? (
            <ol className="space-y-1.5 text-sm text-muted-foreground">
              <li className="flex flex-wrap items-center gap-1">
                1. In Safari, tap <Share className="size-4 text-foreground" aria-hidden="true" />
                <span>
                  <span className="font-medium text-foreground">Share</span>.
                </span>
              </li>
              <li className="flex flex-wrap items-center gap-1">
                2. Choose <SquarePlus className="size-4 text-foreground" aria-hidden="true" />{" "}
                <span>
                  <span className="font-medium text-foreground">Add to Home Screen</span>.
                </span>
              </li>
              <li>3. Open {appName} from your home screen to turn on reminders.</li>
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">
              Use your browser&apos;s menu and choose <span className="font-medium text-foreground">Install app</span> or{" "}
              <span className="font-medium text-foreground">Add to Home screen</span>.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
