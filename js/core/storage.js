// localStorage that never throws. If storage is blocked, full or corrupt, the
// session carries on in memory and callers learn about it from the return value.

// The Guest account keeps its things for as long as the tab is open, and never touches what Hammad's account saved.
export const guest = (() => { try { return sessionStorage.getItem('xp.guest') === '1'; } catch { return false; } })();
/** Reads what Hammad's account saved, whoever is signed in. */
export function ownerRead(key) { try { return JSON.parse(localStorage.getItem(`xp.${key}`)); } catch { return null; } }

const PREFIX = guest ? 'xp.guest.' : 'xp.';
const memory = new Map();
const watchers = new Map();
let backend = null;

try {
  const probe = `${PREFIX}probe`;
  const place = guest ? sessionStorage : localStorage;
  place.setItem(probe, '1');
  place.removeItem(probe);
  backend = place;
} catch { backend = null; }

export const storage = {
  get available() { return backend !== null; },

  read(key, fallback, isValid = () => true) {
    if (memory.has(key)) return JSON.parse(memory.get(key));
    let raw = null;
    try { raw = backend?.getItem(PREFIX + key) ?? null; } catch { return fallback; }
    if (raw === null) return fallback;
    try {
      const value = JSON.parse(raw);
      return isValid(value) ? value : fallback;
    } catch { return fallback; }
  },

  /** Whether something is stored under key, even if it is unreadable. */
  has(key) {
    if (memory.has(key)) return true;
    try { return (backend?.getItem(PREFIX + key) ?? null) !== null; } catch { return false; }
  },

  /** Returns true when the value reached disk, false when it only lives in memory. */
  write(key, value) {
    const raw = JSON.stringify(value);
    try {
      if (!backend) throw new Error('unavailable');
      backend.setItem(PREFIX + key, raw);
      memory.delete(key);
      return true;
    } catch {
      memory.set(key, raw);
      return false;
    }
  },

  remove(key) {
    memory.delete(key);
    try { backend?.removeItem(PREFIX + key); } catch { /* nothing stored */ }
  },

  clear() {
    memory.clear();
    try {
      for (const k of Object.keys(backend || {})) if (k.startsWith(PREFIX)) backend.removeItem(k);
    } catch { /* nothing stored */ }
  },

  /** Called when another tab changes the key. */
  watch(key, fn) {
    if (!watchers.has(key)) watchers.set(key, new Set());
    watchers.get(key).add(fn);
    return () => watchers.get(key).delete(fn);
  },
};

globalThis.addEventListener?.('storage', (e) => {
  if (guest) return;
  if (e.key === null) { memory.clear(); for (const set of watchers.values()) for (const fn of set) fn(); return; }
  if (!e.key.startsWith(PREFIX)) return;
  const key = e.key.slice(PREFIX.length);
  memory.delete(key);
  for (const fn of watchers.get(key) || []) fn();
});
