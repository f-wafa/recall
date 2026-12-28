const SET_PREFIX = 'recall:set:';
const LAST_SET_KEY = 'recall:last';
const THEME_KEY = 'recall:theme';
const PROBE_KEY = 'recall:probe';

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function storageAvailable() {
  try {
    const store = storage();
    if (!store) return false;
    store.setItem(PROBE_KEY, '1');
    store.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** FNV-1a 32-bit hash of sorted name:size pairs. Key per material set. */
export function hashSetKey(fileDescriptors) {
  const input = (fileDescriptors || [])
    .map((file) => `${String(file.name || '')}:${Number(file.size) || 0}`)
    .sort()
    .join('|');
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function setStorageKey(hash) {
  return `${SET_PREFIX}${hash}`;
}

export function saveSnapshot(hash, snapshot) {
  try {
    const store = storage();
    if (!store) return { ok: false, reason: 'blocked' };
    store.setItem(setStorageKey(hash), JSON.stringify(snapshot));
    return { ok: true };
  } catch (error) {
    const quota = error && (error.name === 'QuotaExceededError' || error.code === 22 || error.code === 1014);
    return { ok: false, reason: quota ? 'quota' : 'blocked', error };
  }
}

export function removeSnapshot(hash) {
  try {
    const store = storage();
    if (store) store.removeItem(setStorageKey(hash));
    return true;
  } catch {
    return false;
  }
}

export function clearLastSet() {
  try {
    const store = storage();
    if (store) store.removeItem(LAST_SET_KEY);
    return true;
  } catch {
    return false;
  }
}

export function loadSnapshot(hash) {
  try {
    const store = storage();
    if (!store) return null;
    const raw = store.getItem(setStorageKey(hash));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLastSet(hash) {
  try {
    const store = storage();
    if (store) store.setItem(LAST_SET_KEY, hash);
    return true;
  } catch {
    return false;
  }
}

export function loadLastSet() {
  try {
    const store = storage();
    return store ? store.getItem(LAST_SET_KEY) : null;
  } catch {
    return null;
  }
}

export function saveTheme(theme) {
  try {
    const store = storage();
    if (store) store.setItem(THEME_KEY, theme);
  } catch {
    // Theme persistence is optional; the in-memory theme still applies.
  }
}

export function loadTheme() {
  try {
    const store = storage();
    const value = store ? store.getItem(THEME_KEY) : null;
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}
