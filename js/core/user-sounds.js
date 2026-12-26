// Sound files the visitor picked for system events. They live in this browser
// only (IndexedDB, because sounds are too big for localStorage).
import { guest } from './storage.js';
import { Emitter } from './util.js';

const DB = 'xp-sounds', STORE = 'sounds';
export const MAX_BYTES = 6 * 1024 * 1024;

const ask = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
let opening = null;
function open() {
  opening ||= new Promise((res, rej) => {
    if (guest || !globalThis.indexedDB) { rej(new Error('No IndexedDB')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; res(r.result); };
    r.onerror = () => { opening = null; rej(r.error); };
  });
  return opening;
}
const store = async (mode) => (await open()).transaction(STORE, mode).objectStore(STORE);

class UserSounds extends Emitter {
  /** event -> { name, bytes } */
  files = new Map();
  ready = this.#load();
  async #load() {
    try {
      const s = await store('readonly');
      const [keys, values] = await Promise.all([ask(s.getAllKeys()), ask(s.getAll())]);
      keys.forEach((k, i) => { if (values[i]?.bytes instanceof ArrayBuffer) this.files.set(k, values[i]); });
      if (keys.length) this.emit('change');
    } catch { /* no storage: files last until the page closes */ }
  }
  /** Returns whether the file will still be here next visit. */
  async set(event, name, bytes) {
    this.files.set(event, { name, bytes });
    this.emit('change', event);
    try { await ask((await store('readwrite')).put({ name, bytes }, event)); return true; } catch { return false; }
  }
  async remove(event) {
    this.files.delete(event);
    this.emit('change', event);
    try { await ask((await store('readwrite')).delete(event)); } catch { /* was never stored */ }
  }
  async clear() { this.files.clear(); try { await ask((await store('readwrite')).clear()); } catch { /* nothing stored */ } }
}
export const userSounds = new UserSounds();
