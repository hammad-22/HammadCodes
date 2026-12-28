// Sound files the visitor picked for system events. They live in this browser
// only (IndexedDB, because sounds are too big for localStorage).
import { guest } from './storage.js';
import { Emitter } from './util.js';

export const MAX_BYTES = 6 * 1024 * 1024;

const ask = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
/** One IndexedDB store of files. Without storage nothing throws: files then last until the page closes. */
export function bytesIn(db, name) {
  let opening = null;
  const open = () => {
    opening ||= new Promise((res, rej) => {
      if (guest || !globalThis.indexedDB) { rej(new Error('No IndexedDB')); return; }
      const r = indexedDB.open(db, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(name);
      r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; res(r.result); };
      r.onerror = () => { opening = null; rej(r.error); };
    });
    return opening;
  };
  const store = async (mode) => (await open()).transaction(name, mode).objectStore(name);
  const change = async (run) => { try { await ask(run(await store('readwrite'))); return true; } catch { return false; } };
  return {
    async all() { try { const s = await store('readonly'), [keys, values] = await Promise.all([ask(s.getAllKeys()), ask(s.getAll())]); return keys.map((k, i) => [k, values[i]]).filter(([, v]) => v?.bytes instanceof ArrayBuffer); } catch { return []; } },
    put: (key, value) => change((s) => s.put(value, key)),
    remove: (key) => change((s) => s.delete(key)),
    clear: () => change((s) => s.clear()),
  };
}
const disk = bytesIn('xp-sounds', 'sounds');

class UserSounds extends Emitter {
  /** event -> { name, bytes } */
  files = new Map();
  ready = this.#load();
  async #load() { const kept = await disk.all(); for (const [k, v] of kept) this.files.set(k, v); if (kept.length) this.emit('change'); }
  /** Returns whether the file will still be here next visit. */
  async set(event, name, bytes) { this.files.set(event, { name, bytes }); this.emit('change', event); return disk.put(event, { name, bytes }); }
  async remove(event) { this.files.delete(event); this.emit('change', event); await disk.remove(event); }
  async clear() { this.files.clear(); await disk.clear(); }
}
export const userSounds = new UserSounds();
