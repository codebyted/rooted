// Where the app is running: the Android app, an installed web app, or a browser tab.

export const ANDROID_APP_HOST = "appassets.androidplatform.net";

export interface DeviceInfo {
  userAgent: string;
  maxTouchPoints: number;
  /** Safari's navigator.standalone: true when opened from the Home Screen. */
  standalone?: boolean;
  /** Whether the display-mode: standalone media query matches. */
  displayStandalone: boolean;
}

export function currentDevice(): DeviceInfo {
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone: (navigator as Navigator & { standalone?: boolean }).standalone,
    displayStandalone: window.matchMedia?.("(display-mode: standalone)").matches ?? false,
  };
}

/** iPhone, iPod or iPad. iPads report a Mac user agent, but Macs have no touch screen. */
export function isAppleMobile(device: DeviceInfo = currentDevice()): boolean {
  return /iPhone|iPad|iPod/.test(device.userAgent) || (/Macintosh/.test(device.userAgent) && device.maxTouchPoints > 1);
}

export function isInstalled(device: DeviceInfo = currentDevice()): boolean {
  return device.standalone === true || device.displayStandalone;
}

/**
 * True in Safari (or another browser) on an iPhone or iPad when Rooted has not been opened
 * from the Home Screen. iOS keeps a Home Screen app's data apart from Safari's, so what is set
 * up in the browser tab does not carry over.
 */
export function shouldInstallFirst(device: DeviceInfo = currentDevice()): boolean {
  return isAppleMobile(device) && !isInstalled(device);
}
