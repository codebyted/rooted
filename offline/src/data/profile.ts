// The person using this phone. There are no accounts: a profile is created on first launch
// and can be protected by a PIN. The PIN is stored only as a salted PBKDF2 hash.
import { get, put } from "@offline/db/idb";
import type { Profile } from "@offline/db/types";
import { todayIn } from "@/lib/dates";

export interface Viewer {
  id: "local";
  fullName: string;
  timezone: string;
  today: string;
  preferredTranslation: string;
  hasPin: boolean;
}

export function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export const getProfile = () => get<Profile>("meta", "profile");

export async function saveProfile(profile: Profile): Promise<void> {
  await put("meta", profile);
}

export async function getViewer(): Promise<Viewer> {
  const profile = await getProfile();
  if (!profile) throw new Error("No profile on this device yet.");
  const timezone = profile.timezone || deviceTimezone();
  return {
    id: "local",
    fullName: profile.fullName,
    timezone,
    today: todayIn(timezone),
    preferredTranslation: profile.preferredTranslation,
    hasPin: Boolean(profile.pinHash),
  };
}

export async function today(): Promise<string> {
  return (await getViewer()).today;
}

// ---------------------------------------------------------------- PIN

const PIN = /^\d{4,6}$/;
const ITERATIONS = 210_000;

function toHex(bytes: ArrayBuffer | Uint8Array): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

async function hashPin(pin: string, saltHex: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations: ITERATIONS }, key, 256);
  return toHex(bits);
}

export function isValidPin(pin: string): boolean {
  return PIN.test(pin);
}

export async function pinFields(pin: string): Promise<{ pinHash: string; pinSalt: string }> {
  const pinSalt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return { pinHash: await hashPin(pin, pinSalt), pinSalt };
}

export async function checkPin(pin: string): Promise<boolean> {
  const profile = await getProfile();
  if (!profile?.pinHash || !profile.pinSalt) return true;
  if (!isValidPin(pin)) return false;
  const hash = await hashPin(pin, profile.pinSalt);
  // Constant-time comparison of equal-length hex strings.
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ profile.pinHash.charCodeAt(i);
  return diff === 0 && hash.length === profile.pinHash.length;
}
