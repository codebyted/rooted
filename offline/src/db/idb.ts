// A small wrapper over IndexedDB, the on-device database every record of the offline
// app lives in. Each store holds plain objects keyed by their `id`. The data sets are
// small (one person's habits, journal and notes), so queries read a store and filter.

const DB_NAME = "rooted";
const DB_VERSION = 1;

export const STORES = [
  "meta",
  "habits",
  "habitCompletions",
  "journal",
  "prayers",
  "savedVerses",
  "studyNotes",
  "studyCompletions",
  "planEnrollments",
  "planProgress",
  "points",
  "achievements",
] as const;
export type StoreName = (typeof STORES)[number];

let opening: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Close other copies of Rooted and try again."));
  });
  return opening;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function finished(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("The change was not saved."));
  });
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDb();
  return done(db.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
}

export async function get<T>(store: StoreName, id: string): Promise<T | undefined> {
  const db = await openDb();
  return done(db.transaction(store).objectStore(store).get(id)) as Promise<T | undefined>;
}

export async function put<T extends { id: string }>(store: StoreName, ...values: T[]): Promise<void> {
  if (values.length === 0) return;
  const db = await openDb();
  const tx = db.transaction(store, "readwrite");
  for (const value of values) tx.objectStore(store).put(value);
  await finished(tx);
}

export async function remove(store: StoreName, ...ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openDb();
  const tx = db.transaction(store, "readwrite");
  for (const id of ids) tx.objectStore(store).delete(id);
  await finished(tx);
}

/** Reads every store; used for backups. */
export async function dumpAll(): Promise<Record<StoreName, unknown[]>> {
  const db = await openDb();
  const tx = db.transaction([...STORES]);
  const entries = await Promise.all(STORES.map(async (name) => [name, await done(tx.objectStore(name).getAll())] as const));
  return Object.fromEntries(entries) as Record<StoreName, unknown[]>;
}

/** Replaces everything in one transaction: either the whole backup is restored or nothing changes. */
export async function replaceAll(data: Partial<Record<StoreName, { id: string }[]>>): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([...STORES], "readwrite");
  for (const name of STORES) {
    const store = tx.objectStore(name);
    store.clear();
    for (const value of data[name] ?? []) store.put(value);
  }
  await finished(tx);
}

export function newId(): string {
  return crypto.randomUUID();
}
