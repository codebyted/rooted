// First launch, settings, backup and restore.
import { dumpAll, getAll, newId, put, replaceAll, STORES, type StoreName } from "@offline/db/idb";
import type { Habit, Profile } from "@offline/db/types";
import { getReference, getTranslations } from "@offline/data/content";
import { getProfile, isValidPin, pinFields, saveProfile } from "@offline/data/profile";
import { refreshAll } from "@offline/data/live";
import { isAppleMobile } from "@offline/platform";

export interface SetupInput {
  fullName: string;
  preferredTranslation: string;
  pin: string | null;
}

/** Creates the profile and the built-in habits, as signing up does on the website. */
export async function createProfile(input: SetupInput): Promise<void> {
  const fullName = input.fullName.trim().slice(0, 120);
  if (!fullName) throw new Error("Enter your name.");
  if (input.pin !== null && !isValidPin(input.pin)) throw new Error("A PIN is 4 to 6 digits.");
  const translations = await getTranslations();
  const translation = translations.find((t) => t.id === input.preferredTranslation) ?? translations.find((t) => t.isDefault) ?? translations[0];
  const now = new Date().toISOString();
  const profile: Profile = {
    id: "profile",
    fullName,
    preferredTranslation: translation.id,
    timezone: "",
    pinHash: null,
    pinSalt: null,
    createdAt: now,
    ...(input.pin ? await pinFields(input.pin) : {}),
  };
  const existing = await getAll<Habit>("habits");
  if (existing.length === 0) {
    const { habitDefinitions } = await getReference();
    await put<Habit>(
      "habits",
      ...habitDefinitions.map((d) => ({
        id: newId(),
        definitionKey: d.key,
        name: d.name,
        description: d.description,
        icon: d.icon,
        dailyTarget: 1,
        weeklyGoal: 7,
        reminderTime: null,
        position: d.default_position,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })),
    );
  }
  await saveProfile(profile);
}

async function updateProfile(patch: Partial<Profile>): Promise<void> {
  const profile = await getProfile();
  if (!profile) throw new Error("No profile on this device yet.");
  await saveProfile({ ...profile, ...patch, id: "profile" });
  await refreshAll();
}

export async function setName(fullName: string): Promise<void> {
  const name = fullName.trim().slice(0, 120);
  if (!name) throw new Error("Enter your name.");
  await updateProfile({ fullName: name });
}

export async function setTranslation(id: string): Promise<void> {
  if (!(await getTranslations()).some((t) => t.id === id)) throw new Error("That translation isn't available.");
  await updateProfile({ preferredTranslation: id });
}

export async function setPin(pin: string | null): Promise<void> {
  if (pin === null) return updateProfile({ pinHash: null, pinSalt: null });
  if (!isValidPin(pin)) throw new Error("A PIN is 4 to 6 digits.");
  await updateProfile(await pinFields(pin));
}

// ---------------------------------------------------------------- backup

const BACKUP_APP = "rooted-offline";
const BACKUP_VERSION = 1;
const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

export async function backupJson(): Promise<{ fileName: string; json: string }> {
  const data = await dumpAll();
  const stamp = new Date().toISOString().slice(0, 10);
  return {
    fileName: `rooted-backup-${stamp}.json`,
    json: JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data }),
  };
}

/** Checks a backup file and returns its records, or throws a message to show. */
export function parseBackup(text: string): Partial<Record<StoreName, { id: string }[]>> {
  if (text.length > MAX_BACKUP_BYTES) throw new Error("That file is too large to be a Rooted backup.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a Rooted backup.");
  }
  if (!parsed || typeof parsed !== "object") throw new Error("That file isn't a Rooted backup.");
  const backup = parsed as { app?: unknown; version?: unknown; data?: unknown };
  if (backup.app !== BACKUP_APP || typeof backup.data !== "object" || backup.data === null) throw new Error("That file isn't a Rooted backup.");
  if (typeof backup.version !== "number" || backup.version > BACKUP_VERSION) throw new Error("This backup comes from a newer version of Rooted. Update the app first.");
  const result: Partial<Record<StoreName, { id: string }[]>> = {};
  for (const [name, rows] of Object.entries(backup.data as Record<string, unknown>)) {
    if (!(STORES as readonly string[]).includes(name)) continue;
    if (!Array.isArray(rows) || !rows.every((r) => r && typeof r === "object" && typeof (r as { id?: unknown }).id === "string")) {
      throw new Error("This backup is damaged and can't be restored.");
    }
    result[name as StoreName] = rows as { id: string }[];
  }
  const profile = result.meta?.find((m) => m.id === "profile") as Partial<Profile> | undefined;
  if (!profile || typeof profile.fullName !== "string") throw new Error("This backup has no profile and can't be restored.");
  return result;
}

export async function restoreBackup(text: string): Promise<void> {
  await replaceAll(parseBackup(text));
}

export async function eraseEverything(): Promise<void> {
  await replaceAll({});
}

/**
 * Saves a file: through the Android app when running inside it, through the share sheet on an
 * iPhone or iPad (it offers "Save to Files"), otherwise as a browser download.
 */
export async function saveFile(fileName: string, mimeType: string, content: string): Promise<void> {
  const bridge = (window as unknown as { RootedAndroid?: { saveFile(name: string, type: string, content: string): void } }).RootedAndroid;
  if (bridge) {
    bridge.saveFile(fileName, mimeType, content);
    return;
  }
  if (isAppleMobile()) {
    const file = new File([content], fileName, { type: mimeType });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        // Closing the share sheet is a choice, not a failure. Anything else falls back to a download.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
  }
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
