// My Briefcase: a folder whose files remember what they were copied from, so
// both sides can be brought up to date later. Pure logic: no page needed.
//
// The folder is marked `briefcase`. Each copy in it has a `twin`:
//   { id, home, mark }  for a file: the original, the folder it was in, and what both held when they last matched
//   { id, home, kids }  for a folder: the same, with the mark of every original that has a copy in it
import { TRASH, ROOT } from './vfs.js';

const seen = new Map(); // id: { content, mark }, so a large picture is only read once

/** A short mark that changes when the content does. */
export function markOf(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  return `${text.length.toString(36)}-${(a >>> 0).toString(36)}`;
}
function markNow(n) {
  const had = seen.get(n.id); if (had && had.content === n.content) return had.mark;
  if (seen.size > 400) seen.clear();
  const mark = markOf(n.content); seen.set(n.id, { content: n.content, mark }); return mark;
}

/** The briefcase an item is in, or is. */
export function briefcaseOf(vfs, id) {
  for (let n = vfs.get(id); n; n = vfs.get(n.parent)) if (n.briefcase) return n.id;
  return null;
}
const live = (vfs, id) => { const n = vfs.get(id); return n && !vfs.isInside(id, TRASH) ? n : null; };
const plain = (n) => !n.app && !n.link; // a shortcut already leads to its original

/** Ties a new copy in a briefcase to what it was made from. */
export function tie(vfs, originalId, copyId) {
  const marks = [];
  const walk = (o, c) => {
    if (!o || !c || o.type !== c.type || !plain(o)) return null;
    const twin = { id: o.id, home: o.parent };
    if (o.type === 'file') twin.mark = markNow(o);
    else { twin.kids = {}; for (const k of vfs.children(o.id)) { const mark = walk(k, vfs.childNamed(c.id, k.name)); if (mark !== null) twin.kids[k.id] = mark; } }
    marks.push([c.id, { twin }]); return twin.mark ?? '';
  };
  walk(vfs.get(originalId), vfs.get(copyId)); vfs.mark(marks);
}
/** Split From Original: the copy stays, as a file of its own. */
export function split(vfs, ids) {
  const marks = [], walk = (id) => { const n = vfs.get(id); if (!n) return; if (n.twin) marks.push([id, { twin: null }]); for (const k of vfs.children(id)) walk(k.id); };
  ids.forEach(walk); vfs.mark(marks); return marks.length;
}

/**
 * What an update of these items would do, one entry for each file that differs:
 * { key, name, copy, original, copyIs, originalIs, action, choices, into }.
 * An action names the side it changes: take-original, take-copy, delete-copy,
 * delete-original, add-copy, add-original or skip.
 */
export function plan(vfs, ids) {
  const out = [], root = ids.length ? briefcaseOf(vfs, ids[0]) : null; if (!root) return out;
  const held = new Set(); (function walk(id) { for (const k of vfs.children(id)) { if (k.twin) held.add(k.twin.id); if (k.type === 'folder') walk(k.id); } }(root));
  const add = (e) => out.push({ key: `${e.copy || ''}/${e.original || ''}`, copy: null, original: null, into: null, ...e });
  /** Anything under a copied folder that the original never had, or that was changed. */
  const touched = (n) => (n.type === 'file' ? !n.twin || n.twin.mark !== markNow(n) : vfs.children(n.id).some(touched));
  const pair = (c) => {
    const o = live(vfs, c.twin.id), changed = touched(c);
    if (!o) { add({ name: c.name, type: c.type, copy: c.id, original: c.twin.id, copyIs: changed ? 'Modified' : 'Unmodified', originalIs: 'Deleted', action: changed ? 'skip' : 'delete-copy', choices: ['delete-copy', 'add-original', 'skip'], into: c.twin.home }); return; }
    if (c.type === 'folder') { inside(c, o); return; }
    if (c.content === o.content) return;
    const moved = o.content !== undefined && markNow(o) !== c.twin.mark;
    add({ name: c.name, type: 'file', copy: c.id, original: o.id, copyIs: changed ? 'Modified' : 'Unmodified', originalIs: moved ? 'Modified' : 'Unmodified', action: changed && moved ? 'skip' : moved ? 'take-original' : 'take-copy', choices: ['take-original', 'take-copy', 'skip'] });
  };
  const inside = (c, o) => {
    for (const k of vfs.children(c.id)) {
      if (k.twin) pair(k);
      else if (plain(k) && !k.briefcase) add({ name: k.name, type: k.type, copy: k.id, copyIs: 'New', originalIs: 'Does not exist', action: 'add-original', choices: ['add-original', 'skip'], into: o.id });
    }
    for (const k of vfs.children(o.id)) {
      if (held.has(k.id) || !plain(k) || k.id === root || vfs.isInside(root, k.id)) continue;
      const was = c.twin.kids?.[k.id];
      if (was === undefined) add({ name: k.name, type: k.type, original: k.id, copyIs: 'Does not exist', originalIs: 'New', action: 'add-copy', choices: ['add-copy', 'skip'], into: c.id });
      else { const kept = k.type === 'file' ? markNow(k) === was : false; add({ name: k.name, type: k.type, original: k.id, copyIs: 'Deleted', originalIs: k.type === 'folder' ? 'Exists' : kept ? 'Unmodified' : 'Modified', action: kept ? 'delete-original' : 'skip', choices: ['delete-original', 'add-copy', 'skip'], into: c.id }); }
    }
  };
  for (const id of ids) {
    const n = live(vfs, id); if (!n) continue;
    if (n.twin && !n.briefcase) pair(n);
    else if (n.type === 'folder') (function loose(at) { for (const k of vfs.children(at)) { if (k.twin) pair(k); else if (k.type === 'folder') loose(k.id); } }(n.id));
  }
  const once = new Set(); return out.filter((e) => !once.has(e.key) && once.add(e.key));
}

/** Up-to-date, Needs updating, or Orphan for one item in a briefcase. */
export function statusOf(vfs, id) {
  const n = vfs.get(id); if (!n) return '';
  if (!n.twin) return n.type === 'folder' && n.briefcase ? '' : 'Orphan';
  return plan(vfs, [id]).length ? 'Needs updating' : 'Up-to-date';
}

/** Where a file goes back to: its old folder, or My Documents once that is gone. */
const homeFor = (vfs, id) => (id && live(vfs, id)?.type === 'folder' ? id : live(vfs, 'documents') ? 'documents' : ROOT);

/** Carries out what was chosen. Returns how many were done, and what could not be. */
export function update(vfs, entries) {
  let done = 0; const failed = [];
  for (const e of entries) {
    if (e.action === 'skip') continue;
    try {
      const copy = e.copy && vfs.get(e.copy), original = e.original && vfs.get(e.original);
      if (e.action === 'take-original') { vfs.update(copy.id, original.content, original.modified); retie(vfs, copy.id); }
      else if (e.action === 'take-copy') { vfs.update(original.id, copy.content, copy.modified); retie(vfs, copy.id); }
      else if (e.action === 'delete-copy') vfs.trash(copy.id);
      else if (e.action === 'delete-original') vfs.trash(original.id);
      else if (e.action === 'add-copy') tie(vfs, original.id, vfs.copy(original.id, e.into).id);
      else if (e.action === 'add-original') { const made = vfs.copy(copy.id, homeFor(vfs, e.into)); retwin(vfs, made.id, copy.id); }
      done++;
    } catch (err) { if (err.name !== 'VfsError' && err.name !== 'TypeError') throw err; failed.push([e.name, err.name === 'VfsError' ? err.message : 'It is no longer there.']); }
  }
  settle(vfs, entries.map((e) => e.copy || e.into).filter(Boolean));
  return { done, failed };
}
function retie(vfs, copyId) { const c = vfs.get(copyId), o = vfs.get(c.twin.id); vfs.mark([[copyId, { twin: { ...c.twin, home: o.parent, mark: markNow(c) } }]]); }
/** After a file only the briefcase had is copied out, the one in the briefcase becomes its copy. */
function retwin(vfs, originalId, copyId) { split(vfs, [copyId]); tie(vfs, originalId, copyId); }
/** Notes, for the folders above and including what changed, which originals now have a copy. */
export function settle(vfs, ids) {
  const folders = new Set(); for (const id of ids) for (let n = vfs.get(id); n && !n.briefcase && n.id !== TRASH; n = vfs.get(n.parent)) if (n.type === 'folder' && n.twin) folders.add(n.id);
  vfs.mark([...folders].map((id) => {
    const f = vfs.get(id), kids = {}; for (const [k, mark] of Object.entries(f.twin.kids || {})) if (live(vfs, k)) kids[k] = mark;
    for (const c of vfs.children(id)) if (c.twin && live(vfs, c.twin.id)) kids[c.twin.id] = c.twin.mark ?? '';
    return [id, { twin: { ...f.twin, kids } }];
  }));
}
