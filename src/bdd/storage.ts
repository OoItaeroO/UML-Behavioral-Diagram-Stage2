/** "Save to Browser" for Block Definition Diagrams (localStorage). */
import { parseBdd, serializeBdd, type BddDocument } from './model';

export const BDD_STORAGE_PREFIX = 'bdd:layout:';

export interface SavedBddEntry {
  name: string;
  savedAt: string;
}

function resolve(storage?: Storage): Storage {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) throw new Error('瀏覽器 localStorage 不可用。');
  return store;
}

export function saveBdd(name: string, doc: BddDocument, storage?: Storage): SavedBddEntry {
  const savedAt = new Date().toISOString();
  resolve(storage).setItem(BDD_STORAGE_PREFIX + name, serializeBdd(doc, savedAt));
  return { name, savedAt };
}

export function loadSavedBdd(name: string, storage?: Storage): BddDocument | null {
  const raw = resolve(storage).getItem(BDD_STORAGE_PREFIX + name);
  return raw === null ? null : parseBdd(raw);
}

/** Newest first. */
export function listSavedBdds(storage?: Storage): SavedBddEntry[] {
  const store = resolve(storage);
  const entries: SavedBddEntry[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i);
    if (!key?.startsWith(BDD_STORAGE_PREFIX)) continue;
    let savedAt = '';
    try {
      const parsed = JSON.parse(store.getItem(key) ?? '{}') as { savedAt?: unknown };
      if (typeof parsed.savedAt === 'string') savedAt = parsed.savedAt;
    } catch {
      // A damaged entry is still listed, so that it can be deleted.
    }
    entries.push({ name: key.slice(BDD_STORAGE_PREFIX.length), savedAt });
  }
  return entries.sort((a, b) => b.savedAt.localeCompare(a.savedAt) || a.name.localeCompare(b.name));
}

export function deleteSavedBdd(name: string, storage?: Storage): void {
  resolve(storage).removeItem(BDD_STORAGE_PREFIX + name);
}
