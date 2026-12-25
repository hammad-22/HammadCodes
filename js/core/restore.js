// Restore points: copies of the disk and settings, kept in this browser.
import { storage } from './storage.js';
import { isValidTree } from './vfs.js';
import { events } from './eventlog.js';

const KEY = 'restore', MAX = 6, AUTO_LIMIT = 400_000;
const valid = (l) => Array.isArray(l) && l.every((p) => p && Number.isFinite(p.at) && typeof p.name === 'string' && isValidTree(p.disk) && p.settings && typeof p.settings === 'object');
const day = (t) => new Date(t).toDateString();

export const points = () => storage.read(KEY, [], valid);
/** Saves a restore point. Older ones make room. Returns false if this browser has no space for even one. */
export function savePoint(name, disk, now = Date.now()) {
  let list = [{ at: now, name, disk, settings: storage.read('settings', {}) }, ...points()].slice(0, MAX);
  while (list.length) { if (storage.write(KEY, list)) { events.add('system', 'info', 'SRService', 110, `The restore point "${name}" was created.`); return true; } list = list.slice(0, -1); }
  storage.remove(KEY); return false;
}
/** One automatic point a day, if the disk is small enough not to crowd out the person's own files. */
export function checkpoint(disk, now = Date.now()) {
  if (!storage.available || points().some((p) => day(p.at) === day(now)) || JSON.stringify(disk).length > AUTO_LIMIT) return false;
  return savePoint('System Checkpoint', disk, now);
}
/** Puts a point's disk and settings back, but keeps mail as it is now. The page must reload afterwards. */
export function applyPoint(point) { const { mailItems } = storage.read('settings', {}), rest = { ...point.settings }; delete rest.mailItems; return storage.write('disk', point.disk) && storage.write('settings', mailItems ? { ...rest, mailItems } : rest); }
