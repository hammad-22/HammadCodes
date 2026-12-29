// Shared folders: which ones there are, and who has one open. The mark is kept
// with the folder on the disk. Who is using it is only known while windows are open.
import { Emitter } from './util.js';
import { ROOT, TRASH, isShared } from './vfs.js';
import { settings } from './settings.js';
import { services } from './services.js';
import { neighbors } from './neighbors.js';

const DEFAULT = { name: 'SharedDocs', note: '', change: true }, fold = (s) => s.toLowerCase(), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

/** Every shared folder, by share name. */
export function shares(vfs) {
  const seen = new Set();
  return Object.values(vfs.toJSON().nodes).filter((n) => isShared(n) && !vfs.isInside(n.id, TRASH)).map((n) => ({ id: n.id, ...DEFAULT, ...n.share, path: vfs.path(n.id) }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })).filter((s) => !seen.has(fold(s.name)) && seen.add(fold(s.name)));
}
export const shareOf = (vfs, id) => { const n = vfs.get(id); return isShared(n) ? { ...DEFAULT, ...n.share } : null; };
export const shareNamed = (vfs, name) => shares(vfs).find((s) => fold(s.name) === fold(name)) || null;
export const canShare = (vfs, id) => { const n = vfs.get(id); return n?.type === 'folder' && !n.briefcase && id !== ROOT && !vfs.isInside(id, TRASH); };
/** What is wrong with a share name, or null. */
export function badShareName(vfs, name, id = null) {
  const v = name.trim();
  if (!v) return 'Type a share name.';
  if (v.length > 80) return 'Use up to 80 characters.';
  if (/["/\\[\]:|<>+;,?*=\u0000-\u001f]/.test(v)) return 'A share name cannot contain any of the following characters:\n" / \\ [ ] : | < > + ; , ? * =';
  const other = shareNamed(vfs, v); if (other && other.id !== id) return `The share name ${v} is already used for ${other.path}. Type a different name.`;
  return null;
}
export function setShare(vfs, id, share) {
  if (!share) { vfs.mark([[id, { share: id === 'shared' ? { off: true } : null }]]); return; }
  vfs.mark([[id, { share: { name: share.name.trim(), note: str(share.note, 48).trim(), change: !!share.change } }]]);
}
/** Whether others may open anything here at all. */
export const serving = () => settings.get('netSharing') && services.running('server');
/** Takes \\COMPUTER\Share\folder\file apart, or answers null. */
export function readUnc(text) { const m = /^(?:\\\\|\/\/)([^\\/]+)(?:[\\/]+([^\\/]+))?(?:[\\/]+(.*?))?[\\/]*$/.exec(String(text).trim()); return m ? { computer: m[1].toUpperCase(), share: m[2] || '', rest: (m[3] || '').replace(/\//g, '\\') } : null; }

/** Who has which shared folder or file open: windows here, and windows of the other tabs. */
export class Uses extends Emitter {
  #mine = new Map(); #theirs = new Map(); #n = 0;
  constructor(all = neighbors()) {
    super(); this.all = all; all.serves = serving;
    all.on('word', (m) => { if (m.type === 'use') this.#told(m); else this.#dropped(str(m.key, 30)); });
    all.on('change', () => { const here = new Set(all.list().map((o) => o.id)); let gone = false; for (const [id] of this.#theirs) if (!here.has(id)) { this.#theirs.delete(id); gone = true; } if (gone) this.emit('change'); });
  }
  #told(m) {
    const list = (Array.isArray(m.list) ? m.list : []).slice(0, 100).map((u) => ({ key: str(u?.key, 30), share: str(u?.share, 80), path: str(u?.path, 600), file: u?.file === true, write: u?.write === true, at: Number.isFinite(u?.at) ? u.at : Date.now() })).filter((u) => u.key && u.share);
    if (list.length) this.#theirs.set(m.id, list); else this.#theirs.delete(m.id); this.emit('change');
  }
  #dropped(key) { const u = this.#mine.get(key); if (!u) return; this.#mine.delete(key); this.#sent(u.to); u.closed?.(); }
  #sent(to) { if (to === 'me') this.emit('change'); else this.all.tell('use', to, { list: [...this.#mine].filter(([, u]) => u.to === to).map(([key, u]) => ({ key, share: u.share, path: u.path, file: !!u.file, write: !!u.write, at: u.at })) }); }
  /** Says that a window here has something open on a computer ('me' or a neighbor's id). closed() runs when that computer ends it. */
  open(to, { share, path, file = false, write = false }, closed) {
    const key = `${this.all.id}.${++this.#n}`, u = { to, share, path, file, write, at: Date.now(), closed }; this.#mine.set(key, u); this.#sent(to);
    return { move: (more) => { if (!this.#mine.has(key)) return; Object.assign(u, more); this.#sent(to); }, end: () => { if (this.#mine.delete(key)) this.#sent(to); } };
  }
  /** What is open on this computer: [{ from, computer, key, share, path, file, write, at }]. */
  list() {
    const names = new Map(this.all.list().map((o) => [o.id, o.name]));
    return [...[...this.#mine].filter(([, u]) => u.to === 'me').map(([key, u]) => ({ from: 'me', computer: this.all.name, key, share: u.share, path: u.path, file: u.file, write: u.write, at: u.at })), ...[...this.#theirs].flatMap(([from, l]) => l.map((u) => ({ from, computer: names.get(from) || 'UNKNOWN', ...u })))];
  }
  /** One line for each computer that has something open here. */
  sessions() { const by = new Map(); for (const u of this.list()) { const s = by.get(u.from) || { from: u.from, computer: u.computer, open: 0, at: u.at }; s.open++; s.at = Math.min(s.at, u.at); by.set(u.from, s); } return [...by.values()]; }
  close(u) { if (u.from === 'me') { this.#dropped(u.key); return; } this.all.tell('drop', u.from, { key: u.key }); }
  closeAll(from = null) { for (const u of this.list()) if (!from || u.from === from) this.close(u); }
}
let one = null;
export const uses = () => (one ||= new Uses());
