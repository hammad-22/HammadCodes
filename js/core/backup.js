// Backup files (.bkf): chosen files and folders, and the settings, kept as text
// so that everything, shortcuts included, comes back exactly. No DOM.
import { ROOT, TRASH, VfsError, extOf } from './vfs.js';
import { cleanName } from './zip-files.js';
import { cleanInfo } from './file-info.js';
import { cleanLook } from './folder-kind.js';

const KIND = 'windows-xp-backup', MAX = 12_000_000, MOST = 5000;
export const STATE = 'state';
export const TYPES = [
  ['normal', 'Normal', 'Backs up the selected files, and marks them as backed up.'], ['copy', 'Copy', 'Backs up the selected files, but does not mark any as backed up.'],
  ['incremental', 'Incremental', 'Backs up the selected files only if they changed since the last Normal or Incremental backup.'], ['differential', 'Differential', 'Backs up the selected files only if they changed since the last Normal or Incremental backup, but does not mark any as backed up.'],
  ['daily', 'Daily', 'Backs up only the files that changed today.'],
];

/** Which boxes in a tree are ticked. A ticked folder covers everything below it. */
export class Picks {
  constructor({ parent, kids }, on = []) { this.parent = parent; this.kids = kids; this.on = new Set(on); }
  covered(key) { for (let k = key; k != null; k = this.parent(k)) if (this.on.has(k)) return k; return null; }
  state(key) { if (this.covered(key) !== null) return 'on'; for (const o of this.on) for (let k = o; k != null; k = this.parent(k)) if (k === key) return 'some'; return 'off'; }
  toggle(key) {
    const by = this.covered(key);
    if (by === null) { for (const o of [...this.on]) for (let k = o; k != null; k = this.parent(k)) if (k === key) this.on.delete(o); this.on.add(key); return; }
    // Everything beside the way down to this one stays ticked.
    this.on.delete(by); for (let k = key; k !== by; k = this.parent(k)) for (const x of this.kids(this.parent(k))) if (x !== k) this.on.add(x);
  }
}
/** The disk as a tree of ids, with the settings beside it. */
export const diskTree = (vfs) => ({ parent: (id) => (id === ROOT || id === STATE ? null : vfs.get(id)?.parent ?? null), kids: (id) => (id === STATE ? [] : vfs.children(id).filter((n) => n.id !== TRASH && extOf(n.name) !== 'bkf').map((n) => n.id)) });

/** `marks` is the time of the last backup that marked files. Gives the backup and how many files were passed over. */
export function make(vfs, ids, { label = '', type = 'normal', settings = null, marks = 0, now = Date.now() } = {}) {
  const items = [], today = new Date(now).setHours(0, 0, 0, 0), since = { incremental: marks, differential: marks, daily: today }[type] ?? 0; let passed = 0;
  const add = (n) => { const { name, type: kind, content, modified, app, link, readOnly, hidden, icon, info } = n, pic = n.look?.picture, look = n.look && { ...n.look, picture: pic && vfs.has(pic) ? vfs.path(pic) : undefined }; items.push(JSON.parse(JSON.stringify({ path: vfs.path(n.id), name, type: kind, content, modified, app, link, readOnly, hidden, icon, info, look }))); };
  const walk = (n) => { if (n.id === TRASH || (n.type === 'file' && extOf(n.name) === 'bkf')) return; if (n.type === 'folder') { if (n.id !== ROOT) add(n); for (const k of vfs.children(n.id)) walk(k); } else if (since && n.modified <= since) passed++; else add(n); };
  for (const id of ids) { const n = vfs.get(id); if (n && !vfs.isInside(id, TRASH)) walk(n); }
  return { backup: { kind: KIND, version: 1, at: now, label: label.slice(0, 100), type, items, settings }, passed };
}
export const pack = (b) => JSON.stringify(b);
/** Reads a backup file, or throws an error with words for people. */
export function unpack(text) {
  const bad = () => new Error('This is not a backup file, or it is damaged.');
  if (text.length > MAX) throw new Error('This file is too large to be a backup made here.');
  let d; try { d = JSON.parse(text); } catch { throw bad(); }
  if (d?.kind !== KIND || !Number.isFinite(d.at) || !Array.isArray(d.items) || d.items.length > MOST) throw bad();
  if (d.version !== 1) throw new Error('This backup was made by a newer version.');
  const seen = new Set();
  for (const i of d.items) { const k = typeof i?.path === 'string' && i.path.toLowerCase(); if (!k || !/^c:\\[^\\]/.test(k) || seen.has(k) || i.path.split('\\').some((p) => p === '..') || typeof i.name !== 'string' || !['file', 'folder'].includes(i.type) || (i.type === 'file' && typeof i.content !== 'string' && !i.app) || (i.app && (typeof i.app !== 'object' || typeof i.app.id !== 'string'))) throw bad(); seen.add(k); }
  if (d.settings !== null && (typeof d.settings !== 'object' || Array.isArray(d.settings))) throw bad();
  return { ...d, label: typeof d.label === 'string' ? d.label.slice(0, 100) : '', type: TYPES.some((t) => t[0] === d.type) ? d.type : 'normal' };
}
const up = (p) => (p.lastIndexOf('\\') > 2 ? p.slice(0, p.lastIndexOf('\\')) : p === 'C:\\' ? null : 'C:\\');
/** What is in a backup, as a tree of paths. Folders that were only passed through are there too. */
export function backupTree(b) {
  const info = new Map(b.items.map((i) => [i.path, i])), below = new Map();
  const put = (p) => { const at = up(p); if (at === null) return; if (!below.has(at)) { below.set(at, new Set()); put(at); } below.get(at).add(p); };
  for (const i of b.items) put(i.path);
  const folder = (p) => info.get(p)?.type !== 'file', name = (p) => p.slice(p.lastIndexOf('\\') + 1);
  return { info, name, folder, roots: [...(b.items.length ? ['C:\\'] : []), ...(b.settings ? [STATE] : [])], parent: (p) => (p === STATE ? null : up(p)), kids: (p) => [...(below.get(p) || [])].sort((x, y) => folder(y) - folder(x) || name(x).localeCompare(name(y), undefined, { numeric: true })) };
}

/**
 * Puts files back. where: 'original', 'alternate' (the same folders, under
 * `folder`) or 'single' (every file straight into `folder`). replace: 'never',
 * 'older' or 'always'.
 */
export function restore(vfs, b, picks, { where = 'original', folder = ROOT, replace = 'never' } = {}) {
  const done = { files: 0, folders: 0, skipped: [] }, marks = [];
  const enter = (at, name) => { const next = vfs.childNamed(at, name); if (next && next.type !== 'folder') throw new VfsError('NOTDIR', `"${next.name}" is a file, not a folder.`); if (next) return next.id; done.folders++; return vfs.mkdir(at, name).id; };
  for (const i of b.items) {
    if (picks.covered(i.path) === null) continue;
    try {
      if (where === 'single' && i.type === 'folder') continue;
      const parts = i.path.slice(3).split('\\').map(cleanName), name = parts.pop(); let at = where === 'original' ? ROOT : folder;
      if (where !== 'single') for (const p of parts) at = enter(at, p);
      if (i.type === 'folder') { const id = enter(at, name); if (i.icon || i.hidden || i.readOnly || i.look) marks.push([id, i]); continue; }
      const old = vfs.childNamed(at, name);
      if (old && (old.type === 'folder' || old.app || i.app)) { done.skipped.push([i.path, 'It is already there.']); continue; }
      if (old && (replace === 'never' || (replace === 'older' && old.modified >= i.modified))) { done.skipped.push([i.path, replace === 'never' ? 'It is already there.' : 'The file on the disk is as new or newer.']); continue; }
      const n = old ? vfs.update(old.id, i.content, i.modified) : vfs.create(at, { ...i, name }); done.files++;
      if (!old && (i.hidden || i.readOnly || i.info)) marks.push([n.id, i]);
    } catch (err) { if (err.name !== 'VfsError') throw err; done.skipped.push([i.path, err.message.split('\n')[0]]); }
  }
  for (const [id, i] of marks) try { vfs.setAttrs(id, { readOnly: !!i.readOnly, hidden: !!i.hidden, icon: i.icon, info: cleanInfo(i.info), look: cleanLook({ ...i.look, picture: i.look?.picture && vfs.resolve(String(i.look.picture))?.id }) }); } catch { /* a system folder keeps its own */ }
  return done;
}
