import type { MizanState } from '../types';
import { normalizeState } from '../domain/logic';

const DB_NAME = 'mizan-pwa-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'mizan_state_v1';
const LS_FALLBACK_KEY = 'mizan_state_v1_backup';

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadState(): Promise<MizanState> {
  const db = await openDatabase();
  if (db) {
    const fromIdb = await new Promise<unknown>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(STATE_KEY);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (fromIdb) {
      return normalizeState(fromIdb);
    }
  }

  try {
    const lsRaw = localStorage.getItem(LS_FALLBACK_KEY);
    if (lsRaw) {
      return normalizeState(JSON.parse(lsRaw));
    }
  } catch {
    // ignore storage errors
  }

  return normalizeState(null);
}

export async function saveState(state: MizanState): Promise<void> {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors in private mode
  }

  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
  } catch {
    // ignore
  }
  return false;
}

export function exportStateJson(state: MizanState): string {
  return JSON.stringify(
    {
      app: 'mizan-pwa',
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2,
  );
}

export function parseImportedState(jsonText: string): MizanState {
  const parsed = JSON.parse(jsonText);
  const candidate = parsed && typeof parsed === 'object' && 'data' in parsed ? parsed.data : parsed;
  if (!candidate || typeof candidate !== 'object' || !('settings' in candidate)) {
    throw new Error('Invalid Mizan backup file');
  }
  return normalizeState(candidate);
}
