"use client";

import { useSyncExternalStore } from "react";

/** Chrome and Edge fire this when the app can be installed. Not part of the DOM typings. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

export function setInstallPrompt(event: BeforeInstallPromptEvent | null) {
  deferredPrompt = event;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The pending install prompt, if the browser offered one. */
export function useInstallPrompt() {
  return useSyncExternalStore(
    subscribe,
    () => deferredPrompt,
    () => null,
  );
}

export interface DeviceInfo {
  ios: boolean;
  /** Inside the Android app (android/), which adds this token to its user agent. */
  androidApp: boolean;
  /** Opened as an installed app rather than in a browser tab. */
  standalone: boolean;
  pushSupported: boolean;
  serviceWorker: boolean;
}

/** Facts about the current browser. Call only in the browser (effects, handlers). */
export function deviceInfo(): DeviceInfo {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch support tells them apart.
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const androidApp = / RootedAndroid\//.test(ua);
  const standalone =
    androidApp ||
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const serviceWorker = "serviceWorker" in navigator;
  return {
    ios,
    androidApp,
    standalone,
    serviceWorker,
    pushSupported: serviceWorker && "PushManager" in window && "Notification" in window,
  };
}

export function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export async function getServiceWorker() {
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

const noopSubscribe = () => () => {};
let cachedDevice: DeviceInfo | null = null;

/** Device facts after hydration (null during server rendering). */
export function useDeviceInfo() {
  return useSyncExternalStore(
    noopSubscribe,
    () => (cachedDevice ??= deviceInfo()),
    () => null,
  );
}

const flagListeners = new Set<() => void>();
function subscribeFlags(listener: () => void) {
  flagListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    flagListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** A yes/no choice remembered on this device (e.g. a dismissed tip). True while rendering on the server. */
export function useDeviceFlag(key: string) {
  return useSyncExternalStore(
    subscribeFlags,
    () => localStorage.getItem(key) === "1",
    () => true,
  );
}

export function setDeviceFlag(key: string) {
  localStorage.setItem(key, "1");
  for (const listener of flagListeners) listener();
}
