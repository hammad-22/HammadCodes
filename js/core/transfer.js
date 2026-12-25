// Files and Settings Transfer: one file that holds the disk and the settings,
// so that a visitor can move their Windows to another browser.
import { storage } from './storage.js';
import { isValidTree } from './vfs.js';

const KIND = 'windows-xp-transfer', MAX = 12_000_000;
/** The text of a transfer file. */
export const pack = (disk, settings, now = Date.now()) => JSON.stringify({ kind: KIND, version: 1, at: now, disk, settings });
/** Reads a transfer file. Throws an error with a message for people when it is not one. */
export function unpack(text) {
  if (text.length > MAX) throw new Error('This file is too large to be a transfer file.');
  let d; try { d = JSON.parse(text); } catch { throw new Error('This is not a transfer file, or it is damaged.'); }
  if (d?.kind !== KIND || !Number.isFinite(d.at)) throw new Error('This is not a transfer file, or it is damaged.');
  if (d.version !== 1) throw new Error('This transfer file was made by a newer version.');
  const disk = d.disk ?? null, settings = d.settings ?? null;
  if ((disk && !isValidTree(disk)) || (settings && (typeof settings !== 'object' || Array.isArray(settings))) || (!disk && !settings)) throw new Error('This is not a transfer file, or it is damaged.');
  return { at: d.at, disk, settings };
}
export const countFiles = (disk) => Object.values(disk?.nodes || {}).filter((n) => n.type === 'file').length;
/** Puts the parts in place. Settings are checked one by one when the page loads again. */
export function apply({ disk, settings }) {
  const before = storage.read('disk', null);
  if (disk && !storage.write('disk', disk)) { if (before) storage.write('disk', before); return false; }
  return !settings || storage.write('settings', settings);
}
