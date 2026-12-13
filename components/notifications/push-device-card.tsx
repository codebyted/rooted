"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { BellRing, BellOff, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getServiceWorker, urlBase64ToUint8Array, useDeviceInfo } from "@/lib/pwa";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/app/actions/notifications";

type Status = "checking" | "on" | "off" | "denied";

async function readStatus(): Promise<Status> {
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  return subscription && Notification.permission === "granted" ? "on" : "off";
}

/** Turns push notifications on or off for the device the member is using now. */
export function PushDeviceCard({ appName, vapidPublicKey }: { appName: string; vapidPublicKey: string }) {
  const device = useDeviceInfo();
  const [status, setStatus] = useState<Status>("checking");
  const [pending, startTransition] = useTransition();

  const refresh = useCallback(async () => setStatus(await readStatus()), []);

  useEffect(() => {
    if (!device?.pushSupported || device.androidApp) return;
    let active = true;
    void readStatus().then((next) => {
      if (active) setStatus(next);
    });
    return () => {
      active = false;
    };
  }, [device]);

  if (!device) return <CardShell title="This device" description="Checking what this device supports…" />;

  // Android's web view has no Web Push, whatever its APIs report.
  if (!device.pushSupported || device.androidApp) {
    return (
      <CardShell
        title="This device"
        description={
          device.androidApp
            ? `The ${appName} Android app can't show phone notifications yet. Your reminders still appear under Notifications in the app.`
            : device.ios && !device.standalone
            ? `On iPhone and iPad, notifications work once ${appName} is on your home screen. Add it (see above), open it from the home screen, then come back here.`
            : "This browser can't receive push notifications. Try Chrome, Edge, Firefox or Safari, or install the app on your phone."
        }
      />
    );
  }

  const turnOn = () =>
    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setStatus(permission === "denied" ? "denied" : "off");
          toast("Notifications stay off. You can turn them on any time.");
          return;
        }
        const registration = await getServiceWorker();
        const subscription =
          (await registration.pushManager.getSubscription()) ??
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          }));
        const result = await savePushSubscription(subscription.toJSON(), navigator.userAgent);
        if (!result.ok) {
          await subscription.unsubscribe();
          toast.error(result.error);
          return setStatus("off");
        }
        setStatus("on");
        toast.success("Notifications are on for this device.");
      } catch (err) {
        console.error(err);
        toast.error("This browser couldn't turn on notifications. Please try again.");
        await refresh();
      }
    });

  const turnOff = () =>
    startTransition(async () => {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await removePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setStatus("off");
      toast.success("Notifications are off for this device.");
    });

  const test = () =>
    startTransition(async () => {
      const result = await sendTestPush();
      if (result.ok) toast.success(result.message ?? "Test notification sent.");
      else toast.error(result.error);
    });

  if (status === "denied") {
    return (
      <CardShell
        title="This device"
        icon={<BellOff className="size-5" aria-hidden="true" />}
        description={`Notifications from ${appName} are blocked in this browser. Allow them in the site or phone settings, then reload this page.`}
      />
    );
  }

  return (
    <CardShell
      title="This device"
      icon={status === "on" ? <BellRing className="size-5" aria-hidden="true" /> : <BellOff className="size-5" aria-hidden="true" />}
      description={
        status === "on"
          ? "Push notifications are on. Choose below which ones arrive here."
          : "Get reminders on this phone or computer, even when the app is closed."
      }
    >
      {status === "on" ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={test} disabled={pending}>
            <Send className="size-4" aria-hidden="true" />
            Send a test
          </Button>
          <Button size="sm" variant="ghost" onClick={turnOff} disabled={pending}>
            Turn off on this device
          </Button>
        </div>
      ) : (
        <Button size="sm" onClick={turnOn} disabled={pending || status === "checking"}>
          <BellRing className="size-4" aria-hidden="true" />
          {pending ? "Turning on…" : "Turn on notifications"}
        </Button>
      )}
    </CardShell>
  );
}

function CardShell({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section aria-label="Push notifications on this device" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sage-soft text-forest">
          {icon ?? <BellRing className="size-5" aria-hidden="true" />}
        </span>
        <div className="min-w-0 space-y-3">
          <div className="space-y-1">
            <h2 className="font-heading text-base font-semibold">{title}</h2>
            <p className="text-sm text-muted-foreground" role="status">
              {description}
            </p>
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}
