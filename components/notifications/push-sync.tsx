"use client";

import { useEffect } from "react";
import { savePushSubscription } from "@/app/actions/notifications";

const KEY = "rooted:push-synced-at";
const DAY = 24 * 60 * 60 * 1000;

/**
 * Browsers occasionally rotate a device's push subscription. Once a day, if this
 * device has notifications on, re-send its current subscription so reminders keep
 * arriving. Does nothing when notifications are off.
 */
export function PushSync() {
  useEffect(() => {
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    )
      return;
    if (Date.now() - Number(localStorage.getItem(KEY) ?? 0) < DAY) return;
    void navigator.serviceWorker.getRegistration("/").then(async (registration) => {
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) return;
      const result = await savePushSubscription(subscription.toJSON(), navigator.userAgent);
      if (result.ok) localStorage.setItem(KEY, String(Date.now()));
    });
  }, []);
  return null;
}
