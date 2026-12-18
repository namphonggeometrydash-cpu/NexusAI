// Iframe-resilient storage helper for Google Sites / iPad Safari sandboxes.
// Falls back cleanly to in-memory storage if localStorage throws SecurityError or QuotaExceededError.

const memoryFallback = new Map<string, string>();
let storageMode: 'localStorage' | 'memory-fallback' = 'localStorage';

function probeStorage(): boolean {
  try {
    const testKey = '__nexus_storage_probe__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    storageMode = 'localStorage';
    return true;
  } catch {
    storageMode = 'memory-fallback';
    return false;
  }
}

probeStorage();

export function getStorageMode(): 'localStorage' | 'memory-fallback' {
  return storageMode;
}

export function safeGetItem(key: string): string | null {
  try {
    const val = window.localStorage.getItem(key);
    if (val !== null) return val;
  } catch {
    storageMode = 'memory-fallback';
  }
  return memoryFallback.get(key) ?? null;
}

export function safeSetItem(key: string, value: string): boolean {
  memoryFallback.set(key, value);
  try {
    window.localStorage.setItem(key, value);
    storageMode = 'localStorage';
    return true;
  } catch {
    storageMode = 'memory-fallback';
    return false;
  }
}

export function safeRemoveItem(key: string): void {
  memoryFallback.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore inside restricted iframe
  }
}

export function safeReadJSON<T>(key: string, fallback: T): T {
  const raw = safeGetItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeWriteJSON<T>(key: string, value: T): boolean {
  try {
    return safeSetItem(key, JSON.stringify(value));
  } catch {
    return false;
  }
}
