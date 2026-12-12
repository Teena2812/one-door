// Safe storage helper: uses localStorage in browser, falls back to in-memory Map in Node tests.
const memoryMap = new Map();

function hasLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch {
    return false;
  }
}

export function getItem(key, fallback = null) {
  if (hasLocalStorage()) {
    try {
      const raw = localStorage.getItem(key);
      return raw != null ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  return memoryMap.has(key) ? memoryMap.get(key) : fallback;
}

export function setItem(key, value) {
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return;
    } catch {
      // fall through
    }
  }
  memoryMap.set(key, value);
}

export function removeItem(key) {
  if (hasLocalStorage()) {
    try {
      localStorage.removeItem(key);
      return;
    } catch {
      // fall through
    }
  }
  memoryMap.delete(key);
}
