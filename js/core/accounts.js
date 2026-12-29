// Making, changing and deleting accounts. Who may do it is up to the caller.
import { LIST, accounts, prefixOf, readAs, user } from './storage.js';
import { ownerName, renamed } from './account.js';
import { events } from './eventlog.js';
import { seedTree } from './vfs-seed.js';

export const MOST = 8, TYPES = { admin: 'Computer administrator', limited: 'Limited account' };
const said = (id, text, name) => events.audit('Account Management', id, `${text}\n\nTarget Account Name: ${name}`), fold = (s) => s.trim().toLowerCase();
/** Puts the list back. Throws when the browser has no room or keeps nothing. */
function save(list) { try { localStorage.setItem(LIST, JSON.stringify(list)); } catch { throw new Error('This browser could not save the change. It may be out of space, or not allow sites to keep things.'); } globalThis.dispatchEvent?.(new Event('xp-accounts')); }
/** What is wrong with a user name, or null. */
export function badName(name, id = null) {
  const v = name.trim(); if (!v) return 'Type a name.'; if (v.length > 20) return 'Use up to 20 characters.'; if (/["/\\[\]:;|=,+*?<>@]/.test(v) || /\.$/.test(v)) return 'A user name cannot end with a period or contain any of these characters: / \\ [ ] " : ; | < > + = , ? * @';
  return [ownerName, ownerName.split(' ')[0], 'Guest', 'Administrator', ...accounts().filter((a) => a.id !== id).map((a) => a.name)].some((n) => fold(n) === fold(v)) ? `An account named "${v}" already exists. Type a different name.` : null;
}
export function create(name, type, picture = 'person') {
  const list = accounts(), bad = badName(name); if (bad) throw new Error(bad); if (list.length >= MOST) throw new Error(`There is room for ${MOST} accounts. Delete one first.`);
  const a = { id: `u${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`, name: name.trim(), type }; save([...list, a]);
  try { localStorage.setItem(`${prefixOf(a.id)}settings`, JSON.stringify({ userPicture: picture })); } catch { /* it starts with the usual picture */ } said(624, 'User Account Created.', a.name); return a;
}
export function change(id, more) { const list = accounts(), a = list.find((x) => x.id === id); if (!a) throw new Error('That account is gone. It may have been deleted in another window.'); if (more.name !== undefined) { const bad = badName(more.name, id); if (bad) throw new Error(bad); more = { ...more, name: more.name.trim() }; } const next = { ...a, ...more }; save(list.map((x) => (x.id === id ? next : x))); if (user?.id === id) renamed(); said('pass' in more ? 628 : 642, 'pass' in more ? 'User Account password set.' : 'User Account Changed.', next.name); return next; }
/** Another account's picture is one of its own settings. */
export function setPicture(id, picture) { try { localStorage.setItem(`${prefixOf(id)}settings`, JSON.stringify({ ...readAs(id, 'settings'), userPicture: picture })); } catch { throw new Error('This browser could not save the picture.'); } }
/** What somebody made themselves, from their desktop and My Documents, as a folder on this desktop. Answers how many files. */
export function keepFiles(vfs, id) {
  const a = accounts().find((x) => x.id === id), nodes = readAs(id, 'disk')?.nodes, seeds = seedTree().nodes; if (!a || !nodes || typeof nodes !== 'object') return 0; let count = 0, folder = null;
  const kids = (p) => Object.values(nodes).filter((n) => n?.parent === p), own = (n) => !n.app && !n.link && !(seeds[n.id] && seeds[n.id].content === n.content), any = (n) => (n.type === 'folder' ? kids(n.id).some(any) : own(n));
  const copy = (n, to) => { if (!any(n)) return; if (n.type === 'folder') { const f = vfs.mkdir(to, n.name, { unique: true }); for (const k of kids(n.id)) copy(k, f.id); } else { vfs.create(to, { name: n.name, content: n.content }, { unique: true }); count++; } };
  for (const p of ['desktop', 'documents', 'pictures', 'music']) for (const n of kids(p)) if (any(n)) { folder ||= vfs.mkdir('desktop', a.name.replace(/[. ]+$/, '') || 'Files', { unique: true }).id; copy(n, folder); }
  return count;
}
export function remove(id) { const list = accounts(), a = list.find((x) => x.id === id); if (!a) return; save(list.filter((x) => x.id !== id)); try { for (const k of Object.keys(localStorage)) if (k.startsWith(prefixOf(id))) localStorage.removeItem(k); } catch { /* what is left belongs to nobody */ } said(630, 'User Account Deleted.', a.name); }

// ---- Passwords. They keep people of one household apart; they do not hide files from somebody who knows browsers. ----
async function mix(text, salt, how) {
  const all = new TextEncoder().encode(`${salt}:${text}`); if (how === 'sha' && globalThis.crypto?.subtle) return [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map((b) => b.toString(16).padStart(2, '0')).join('');
  let a = 0x811c9dc5, b = 0x1234567; for (let i = 0; i < 2000; i++) for (const c of all) { a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b + c + (a >>> 9), 2654435761) >>> 0; } return a.toString(16) + b.toString(16);
}
export async function seal(text, hint = '') { const salt = Math.random().toString(36).slice(2, 12), how = globalThis.crypto?.subtle ? 'sha' : 'plain'; return { salt, how, hash: await mix(text, salt, how), hint: hint.trim().slice(0, 100) }; }
export const opens = async (pass, text) => !pass || (await mix(text, pass.salt, pass.how)) === pass.hash;
