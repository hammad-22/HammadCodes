// Restore points: copies of the disk and settings, kept in this browser.
import { storage } from './storage.js';
import { isValidTree } from './vfs.js';
import { events } from './eventlog.js';

const KEY = 'restore', MAX = 6, AUTO_LIMIT = 400_000;
const valid = (l) => Array.isArray(l) && l.every((p) => p && Number.isFinite(p.at) && typeof p.name === 'string' && isValidTree(p.disk) && p.settings && typeof p.settings === 'object');
/** How many points to keep, chosen in System Properties. */
const room = () => { const n = storage.read('settings', {}).restoreMax; return Number.isInteger(n) ? Math.min(MAX, Math.max(1, n)) : MAX; };
const day = (t) => new Date(t).toDateString();

export const points = () => storage.read(KEY, [], valid);
/** Saves a restore point. Older ones make room. Returns false if this browser has no space for even one. */
export function savePoint(name, disk, now = Date.now()) {
  let list = [{ at: now, name, disk, settings: storage.read('settings', {}) }, ...points()].slice(0, room());
  while (list.length) { if (storage.write(KEY, list)) { events.add('system', 'info', 'SRService', 110, `The restore point "${name}" was created.`); return true; } list = list.slice(0, -1); }
  storage.remove(KEY); return false;
}
/** Drops the oldest points past the number to keep, or all of them. */
export function trimPoints(all = false) { const list = points(); if (all) storage.remove(KEY); else if (list.length > room()) storage.write(KEY, list.slice(0, room())); }
/** Keeps only the newest point, as Disk Cleanup offers. Returns how many went. */
export function keepNewest() { const list = points(); if (list.length > 1) storage.write(KEY, list.slice(0, 1)); return Math.max(0, list.length - 1); }
/** How many characters the older points take up in this browser. */
export const olderSize = () => JSON.stringify(points().slice(1)).length - 2;
/** One automatic point a day, if the disk is small enough not to crowd out the person's own files. */
export function checkpoint(disk, now = Date.now()) {
  if (!storage.available || points().some((p) => day(p.at) === day(now)) || JSON.stringify(disk).length > AUTO_LIMIT) return false;
  return savePoint('System Checkpoint', disk, now);
}
/** Puts a point's disk and settings back, but keeps mail and contacts as they are now. The page must reload afterwards. */
export function applyPoint(point) { const { mailItems, contacts } = storage.read('settings', {}), rest = { ...point.settings }; delete rest.mailItems; delete rest.contacts; return storage.write('disk', point.disk) && storage.write('settings', { ...rest, ...(mailItems && { mailItems }), ...(contacts && { contacts }) }); }
