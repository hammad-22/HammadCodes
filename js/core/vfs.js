// The virtual file system. Pure logic: no DOM, no storage. Persistence is
// injected so the same code runs in unit tests and in the browser.
import { isText, assetSize } from './pictures.js';
import { Emitter } from './util.js';

export class VfsError extends Error {
  constructor(code, message) { super(message); this.name = 'VfsError'; this.code = code; }
}

export const ROOT = 'root';
export const TRASH = 'trash';
export const MAX_NAME = 200;
const INVALID = /[\\/:*?"<>|\u0000-\u001f]/;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
/** A folder the workgroup may open. Shared Documents is one until somebody stops it. */
export const isShared = (n) => n?.type === 'folder' && (n.id === 'shared' ? !n.share?.off : !!n.share);
const fold = (s) => s.normalize('NFC').toLowerCase();

/** Returns the cleaned name or throws VfsError with a message fit for a dialog. */
export function checkName(raw) {
  const name = String(raw ?? '').normalize('NFC').trim().replace(/[. ]+$/, '');
  if (!name) throw new VfsError('EMPTY', 'You must type a file name.');
  if (INVALID.test(name)) throw new VfsError('INVALID', 'A file name cannot contain any of the following characters:\n\\ / : * ? " < > |');
  if (RESERVED.test(name)) throw new VfsError('RESERVED', `"${name}" is reserved by the system. Type a different name.`);
  if ([...name].length > MAX_NAME) throw new VfsError('LONG', `That file name is too long. Use ${MAX_NAME} characters or fewer.`);
  return name;
}

export function splitName(name) {
  const i = name.lastIndexOf('.');
  return i > 0 ? [name.slice(0, i), name.slice(i)] : [name, ''];
}
export const extOf = (name) => splitName(name)[1].slice(1).toLowerCase();

export function isValidTree(t) {
  if (!t || typeof t !== 'object' || typeof t.nodes !== 'object' || !t.nodes) return false;
  const { nodes } = t;
  if (nodes[ROOT]?.type !== 'folder' || nodes[TRASH]?.type !== 'folder') return false;
  for (const [id, n] of Object.entries(nodes)) {
    if (!n || n.id !== id || typeof n.name !== 'string' || !['folder', 'file'].includes(n.type)) return false;
    if (id === ROOT || id === TRASH) continue;
    if (nodes[n.parent]?.type !== 'folder') return false;
    if (n.type === 'file' && typeof n.content !== 'string') return false;
    const seen = new Set([id]); // reject parent cycles
    for (let p = n.parent; p !== ROOT && p !== TRASH; p = nodes[p].parent) {
      if (seen.has(p) || !nodes[p]) return false;
      seen.add(p);
    }
  }
  return true;
}

export class Vfs extends Emitter {
  #nodes;
  #kids = new Map();
  #save;
  #held = new Map();
  #seq = 0;

  /** @param tree {nodes} @param save (tree) => boolean, true when it reached disk */
  constructor(tree, save = () => true) {
    super();
    this.#save = save;
    this.load(tree);
  }

  load(tree) {
    if (!isValidTree(tree)) throw new VfsError('CORRUPT', 'The file system could not be read.');
    this.#nodes = structuredClone(tree.nodes);
    this.#index();
    this.emit('change', { ids: null });
  }
  toJSON() { return { version: 1, nodes: this.#nodes }; }

  #index() {
    this.#kids.clear();
    for (const n of Object.values(this.#nodes)) {
      if (n.id === ROOT || n.id === TRASH) continue;
      if (!this.#kids.has(n.parent)) this.#kids.set(n.parent, new Set());
      this.#kids.get(n.parent).add(n.id);
    }
  }
  #commit(ids) {
    const persisted = this.#save(this.toJSON());
    this.emit('change', { ids, persisted });
    return persisted;
  }
  #newId() {
    let id;
    do { id = `n${Date.now().toString(36)}${(this.#seq++).toString(36)}`; } while (this.#nodes[id]);
    return id;
  }
  #need(id) {
    const n = this.#nodes[id];
    if (!n) throw new VfsError('MISSING', 'The item cannot be found. It may have been moved or deleted.');
    return n;
  }
  #needFolder(id) {
    const n = this.#need(id);
    if (n.type !== 'folder') throw new VfsError('NOTDIR', `"${n.name}" is not a folder.`);
    return n;
  }
  #guard(n, verb) {
    if (n.system) throw new VfsError('SYSTEM', `Cannot ${verb} "${n.name}". It is a system item.`);
  }

  get(id) { const n = this.#nodes[id]; return n ? { ...n } : null; }
  has(id) { return !!this.#nodes[id]; }
  children(id) {
    return [...(this.#kids.get(id) || [])].map((k) => ({ ...this.#nodes[k] })).sort((a, b) =>
      (a.type === b.type ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) : a.type === 'folder' ? -1 : 1));
  }
  childNamed(parent, name) {
    const want = fold(name);
    for (const k of this.#kids.get(parent) || []) if (fold(this.#nodes[k].name) === want) return this.get(k);
    return null;
  }
  isInside(id, ancestor) {
    for (let n = this.#nodes[id]; n; n = this.#nodes[n.parent]) if (n.id === ancestor) return true;
    return false;
  }
  size(id) {
    const n = this.#nodes[id];
    if (!n) return 0;
    if (n.type === 'folder') return [...(this.#kids.get(id) || [])].reduce((s, k) => s + this.size(k), 0);
    const own = assetSize(n.content);
    if (own !== null) return own;
    const m = /^data:[^,]*;base64,/.exec(n.content.slice(0, 100));
    return m ? Math.floor((n.content.length - m[0].length) * 0.75) : new TextEncoder().encode(n.content).length;
  }

  // ---- Paths ----
  /** "C:\Hammad\Desktop" style path. The root is the drive itself. */
  path(id) {
    if (id === ROOT) return 'C:\\';
    if (id === TRASH) return 'Recycle Bin';
    const parts = [];
    let n = this.#need(id);
    while (n && n.id !== ROOT && n.id !== TRASH) { parts.unshift(n.name); n = this.#nodes[n.parent]; }
    return (n?.id === TRASH ? 'Recycle Bin\\' : 'C:\\') + parts.join('\\');
  }
  /** Resolve an absolute or relative path to a node, or null. */
  resolve(path, cwd = ROOT) {
    let p = String(path).trim().replace(/\//g, '\\');
    let at = cwd;
    const drive = /^([a-z]):/i.exec(p);
    if (drive) { if (drive[1].toLowerCase() !== 'c') return null; at = p[2] === '\\' || p.length === 2 ? ROOT : cwd; p = p.slice(2); }
    if (p.startsWith('\\')) at = ROOT;
    for (const part of p.split('\\')) {
      if (!part || part === '.') continue;
      if (part === '..') { const n = this.#nodes[at]; at = at === ROOT || at === TRASH ? at : n.parent; continue; }
      const next = this.childNamed(at, part);
      if (!next) return null;
      at = next.id;
    }
    return this.get(at);
  }
  /** Split a path into an existing parent folder and a final name. */
  resolveParent(path, cwd = ROOT) {
    const p = String(path).trim().replace(/\//g, '\\');
    const i = p.lastIndexOf('\\');
    const dir = i >= 0 ? p.slice(0, i + 1) : /^[a-z]:/i.test(p) ? p.slice(0, 2) : '';
    const name = i >= 0 ? p.slice(i + 1) : p.replace(/^[a-z]:/i, '');
    const parent = dir ? this.resolve(dir, cwd) : this.get(cwd);
    if (!parent || parent.type !== 'folder') throw new VfsError('NOPATH', 'The system cannot find the path specified.');
    return { parent, name };
  }

  // ---- Names ----
  uniqueName(parent, name, ignore = null) {
    const taken = (n) => { const c = this.childNamed(parent, n); return c && c.id !== ignore; };
    if (!taken(name)) return name;
    const [base, ext] = splitName(name);
    for (let i = 2; ; i++) {
      const suffix = ` (${i})`;
      const candidate = [...base].slice(0, MAX_NAME - ext.length - suffix.length).join('') + suffix + ext;
      if (!taken(candidate)) return candidate;
    }
  }

  // ---- Mutations ----
  create(parent, props, { unique = false } = {}) {
    this.#needFolder(parent);
    if (this.isInside(parent, TRASH)) throw new VfsError('TRASH', 'You cannot create items in the Recycle Bin.');
    let name = checkName(props.name);
    if (this.childNamed(parent, name)) {
      if (!unique) throw new VfsError('EXISTS', `"${name}" already exists. Type a different name.`);
      name = this.uniqueName(parent, name);
    }
    const now = Date.now();
    const id = this.#newId();
    const node = { id, name, type: props.type || 'file', parent, created: now, modified: Number.isFinite(props.modified) ? props.modified : now };
    if (node.type === 'file') node.content = String(props.content ?? '');
    if (props.app) node.app = structuredClone(props.app);
    if (props.link) node.link = true;
    this.#nodes[id] = node;
    if (!this.#kids.has(parent)) this.#kids.set(parent, new Set());
    this.#kids.get(parent).add(id);
    this.#commit([id, parent]);
    return this.get(id);
  }
  mkdir(parent, name, opts) { return this.create(parent, { name, type: 'folder' }, opts); }

  /** Create or overwrite a text file. */
  write(parent, name, content) {
    const existing = this.childNamed(parent, checkName(name));
    if (!existing) return this.create(parent, { name, content });
    return this.update(existing.id, content);
  }
  update(id, content, modified = Date.now()) {
    const n = this.#need(id);
    if (n.type === 'folder') throw new VfsError('ISDIR', `"${n.name}" is a folder.`);
    this.#guard(n, 'change');
    if (n.readOnly) throw new VfsError('READONLY', `"${n.name}" is read-only. Save it under another name, or clear Read-only in its Properties.`);
    if (this.#held.has(id)) throw new VfsError('READONLY', `"${n.name}" was opened from a shared folder that does not let network users change files. Save it under another name or in another folder.`);
    n.content = String(content);
    n.modified = modified;
    delete n.app;
    delete n.link;
    this.#commit([id, n.parent]);
    return this.get(id);
  }
  rename(id, raw) {
    const n = this.#need(id);
    this.#guard(n, 'rename');
    if (this.isInside(id, TRASH)) throw new VfsError('TRASH', 'Restore the item before renaming it.');
    const name = checkName(raw);
    if (name === n.name) return this.get(id);
    const clash = this.childNamed(n.parent, name);
    if (clash && clash.id !== id) throw new VfsError('EXISTS', `Cannot rename ${n.name}: an item with the name "${name}" already exists. Type a different name.`);
    n.name = name;
    n.modified = Date.now();
    this.#commit([id, n.parent]);
    return this.get(id);
  }
  /** Read-only and hidden marks, a folder's own icon and look, and the Summary of a file. */
  setAttrs(id, { readOnly, hidden, icon, info, look }) {
    const n = this.#need(id);
    this.#guard(n, 'change');
    for (const [k, v] of Object.entries({ readOnly, hidden, icon, info, look })) { if (v === undefined) continue; if (v) n[k] = v; else delete n[k]; }
    this.#commit([id, n.parent]);
    return this.get(id);
  }
  /** Keeps a file from being changed until the function this returns is called. */
  hold(id) { let on = true; this.#held.set(id, (this.#held.get(id) || 0) + 1); return () => { if (!on) return; on = false; const n = this.#held.get(id) - 1; if (n) this.#held.set(id, n); else this.#held.delete(id); }; }
  /** What a briefcase keeps with its files (see js/core/briefcase.js), and how a folder is shared. Takes [id, { twin, briefcase, share }] pairs and saves once. */
  mark(list) {
    const ids = [];
    for (const [id, marks] of list) {
      const n = this.#need(id);
      for (const k of ['twin', 'briefcase', 'share']) { if (marks[k] === undefined) continue; if (marks[k]) n[k] = structuredClone(marks[k]); else delete n[k]; }
      ids.push(id);
    }
    if (ids.length) this.#commit(ids);
  }
  move(id, parent) {
    const n = this.#need(id);
    this.#needFolder(parent);
    this.#guard(n, 'move');
    if (parent === TRASH) return this.trash(id);
    if (this.isInside(parent, TRASH)) throw new VfsError('TRASH', 'You cannot move items into a folder in the Recycle Bin.');
    if (this.isInside(parent, id)) throw new VfsError('LOOP', `Cannot move ${n.name}: the destination folder is inside the source folder.`);
    if (n.parent === parent) return this.get(id);
    const old = n.parent;
    n.name = this.uniqueName(parent, n.name);
    this.#reparent(n, parent);
    delete n.from;
    this.#commit([id, old, parent]);
    return this.get(id);
  }
  #reparent(n, parent) {
    this.#kids.get(n.parent)?.delete(n.id);
    n.parent = parent;
    if (!this.#kids.has(parent)) this.#kids.set(parent, new Set());
    this.#kids.get(parent).add(n.id);
  }
  copy(id, parent) {
    const n = this.#need(id);
    this.#needFolder(parent);
    if (this.isInside(parent, TRASH)) throw new VfsError('TRASH', 'You cannot copy items into the Recycle Bin.');
    if (this.isInside(parent, id)) throw new VfsError('LOOP', `Cannot copy ${n.name}: the destination folder is inside the source folder.`);
    const now = Date.now();
    let name = n.name;
    if (n.parent === parent) { const [b, e] = splitName(name); name = n.type === 'folder' ? `Copy of ${name}` : `Copy of ${b}${e}`; name = [...name].slice(0, MAX_NAME).join(''); }
    const clone = (src, dest, newName, tied) => {
      const c = { ...structuredClone(src), id: this.#newId(), parent: dest, name: newName, created: now };
      delete c.system;
      delete c.from;
      delete c.share; // a copy is not shared until somebody shares it
      if (!tied) delete c.twin; // only a whole briefcase takes its ties along
      this.#nodes[c.id] = c;
      if (!this.#kids.has(dest)) this.#kids.set(dest, new Set());
      this.#kids.get(dest).add(c.id);
      for (const k of [...(this.#kids.get(src.id) || [])]) clone(this.#nodes[k], c.id, this.#nodes[k].name, tied || !!src.briefcase);
      return c.id;
    };
    const made = clone(n, parent, this.uniqueName(parent, name), false);
    this.#commit([made, parent]);
    return this.get(made);
  }

  // ---- Recycle Bin ----
  trash(id) {
    const n = this.#need(id);
    this.#guardTree(id, 'delete');
    if (this.isInside(id, TRASH)) return this.get(id);
    const old = n.parent, unshare = (k) => { delete this.#nodes[k].share; for (const x of this.#kids.get(k) || []) unshare(x); }; unshare(id);
    n.from = { parent: old, path: this.path(old), at: Date.now() };
    this.#reparent(n, TRASH); // names may repeat inside the bin, as they came from different folders
    this.#commit([id, old, TRASH]);
    return this.get(id);
  }
  #guardTree(id, verb) {
    this.#guard(this.#need(id), verb);
    for (const k of this.#kids.get(id) || []) this.#guardTree(k, verb);
  }
  restore(id) {
    const n = this.#need(id);
    if (n.parent !== TRASH) throw new VfsError('NOTTRASH', 'That item is not in the Recycle Bin.');
    let parent = n.from?.parent;
    if (!parent || this.#nodes[parent]?.type !== 'folder' || this.isInside(parent, TRASH)) parent = this.#remake(n.from?.path);
    n.name = this.uniqueName(parent, n.name);
    this.#reparent(n, parent);
    delete n.from;
    this.#commit([id, parent, TRASH]);
    return this.get(id);
  }
  /** Rebuild a deleted folder path so a restore always has somewhere to go. */
  #remake(path) {
    let at = ROOT;
    for (const part of String(path || '').replace(/^C:\\?/i, '').split('\\').filter(Boolean)) {
      const next = this.childNamed(at, part);
      if (next?.type === 'folder') { at = next.id; continue; }
      const id = this.#newId();
      const now = Date.now();
      this.#nodes[id] = { id, name: next ? this.uniqueName(at, part) : part, type: 'folder', parent: at, created: now, modified: now };
      if (!this.#kids.has(at)) this.#kids.set(at, new Set());
      this.#kids.get(at).add(id);
      at = id;
    }
    return at;
  }
  /** Delete for good, including everything inside. */
  remove(id) {
    const n = this.#need(id);
    if (id === ROOT || id === TRASH) throw new VfsError('SYSTEM', 'That item cannot be deleted.');
    this.#guardTree(id, 'delete');
    const parent = n.parent;
    this.#drop(id);
    this.#commit([id, parent]);
  }
  #drop(id) {
    for (const k of [...(this.#kids.get(id) || [])]) this.#drop(k);
    this.#kids.get(this.#nodes[id].parent)?.delete(id);
    this.#kids.delete(id);
    delete this.#nodes[id];
  }
  emptyTrash() {
    const kids = [...(this.#kids.get(TRASH) || [])];
    for (const k of kids) this.#drop(k);
    if (kids.length) this.#commit([TRASH]);
    return kids.length;
  }

  search(query, { from = ROOT, inContent = false, limit = 200 } = {}) {
    const q = fold(String(query).trim());
    if (!q) return [];
    const glob = /[*?]/.test(q) ? new RegExp(`^${q.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, 'u') : null;
    const hits = [];
    const walk = (id) => {
      for (const k of this.children(id)) {
        if (hits.length >= limit) return;
        const name = fold(k.name);
        if ((glob ? glob.test(name) : name.includes(q)) || (inContent && k.type === 'file' && isText(k.content) && fold(k.content).includes(q))) hits.push(k);
        if (k.type === 'folder') walk(k.id);
      }
    };
    walk(from);
    return hits;
  }
}
