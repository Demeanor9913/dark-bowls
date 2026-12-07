import { upgradeDays } from './migrate';
import type { AppData, Character, Day, Settings } from './types';

// IndexedDB layout:
//   "kv"   – single records, keyed "settings" and "character"
//   "days" – one record per day, keyed by its YYYY-MM-DD date

const DB_NAME = 'dark-bowls';
const DB_VERSION = 1;
const KV = 'kv';
const DAYS = 'days';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
      if (!db.objectStoreNames.contains(DAYS)) db.createObjectStore(DAYS, { keyPath: 'date' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('The database is open elsewhere.'));
  }).catch((err) => {
    dbPromise = null;
    throw err;
  });
  return dbPromise;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function committed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('The write was abandoned.'));
  });
}

export async function loadSettings(): Promise<Settings | null> {
  const db = await openDb();
  const value = await done(db.transaction(KV).objectStore(KV).get('settings'));
  return (value as Settings | undefined) ?? null;
}

export async function saveSettings(settings: Settings): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(KV, 'readwrite');
  tx.objectStore(KV).put(settings, 'settings');
  await committed(tx);
}

/** Reads everything, for export. */
export async function loadAll(): Promise<AppData> {
  const db = await openDb();
  const tx = db.transaction([KV, DAYS]);
  const [settings, character, days] = await Promise.all([
    done(tx.objectStore(KV).get('settings')),
    done(tx.objectStore(KV).get('character')),
    done(tx.objectStore(DAYS).getAll()),
  ]);
  return {
    settings: (settings as Settings | undefined) ?? null,
    character: (character as Character | undefined) ?? null,
    days: upgradeDays(days as unknown[]),
  };
}

/** Replaces everything in one transaction, for import. All or nothing. */
export async function replaceAll(data: AppData): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([KV, DAYS], 'readwrite');
  const kv = tx.objectStore(KV);
  const days = tx.objectStore(DAYS);
  kv.clear();
  days.clear();
  if (data.settings) kv.put(data.settings, 'settings');
  if (data.character) kv.put(data.character, 'character');
  for (const day of data.days) days.put(day);
  await committed(tx);
}

/** Asks the browser not to evict our data under storage pressure. Best effort. */
export function requestPersistence(): void {
  void navigator.storage?.persist?.().catch(() => undefined);
}

export async function loadDays(): Promise<Day[]> {
  const db = await openDb();
  return upgradeDays(await done(db.transaction(DAYS).objectStore(DAYS).getAll()));
}

/** Writes one or more days in a single transaction. */
export async function saveDays(days: Day[]): Promise<void> {
  if (days.length === 0) return;
  const db = await openDb();
  const tx = db.transaction(DAYS, 'readwrite');
  const store = tx.objectStore(DAYS);
  for (const day of days) store.put(day);
  await committed(tx);
}

export async function loadCharacter(): Promise<Character | null> {
  const db = await openDb();
  const value = await done(db.transaction(KV).objectStore(KV).get('character'));
  return (value as Character | undefined) ?? null;
}

/** Writes changed days and the character together: all or nothing. */
export async function saveProgress(days: Day[], character: Character): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([KV, DAYS], 'readwrite');
  const store = tx.objectStore(DAYS);
  for (const day of days) store.put(day);
  tx.objectStore(KV).put(character, 'character');
  await committed(tx);
}
