// The two parts of Explorer that are not a plain list of files: the My Computer
// page and the Folders tree.
import { h, formatBytes } from '../core/util.js';
import { icon } from '../core/icons.js';
import { iconFor, isShown } from '../core/registry.js';
import { ROOT, TRASH, isShared } from '../core/vfs.js';
import { settings } from '../core/settings.js';

/** My Computer is a place in Explorer, not a folder on the disk. */
export const COMPUTER = 'computer';
export const computerNode = { id: COMPUTER, name: 'My Computer', type: 'folder', parent: null, system: true };

const DRIVES = [
  ['Files Stored on This Computer', [{ id: 'shared', name: 'Shared Documents', icon: 'documents', kind: 'File Folder' }, { id: 'documents', name: "Hammad's Documents", icon: 'documents', kind: 'File Folder' }]],
  ['Hard Disk Drives', [{ id: ROOT, name: 'Local Disk (C:)', icon: 'drive', kind: 'Local Disk' }]],
  ['Devices with Removable Storage', [{ id: 'floppy', name: '3½ Floppy (A:)', icon: 'floppy', kind: '3½-Inch Floppy Disk', empty: 'A' }, { id: 'dvd', name: 'DVD Drive (D:)', icon: 'disc.drive', kind: 'DVD Drive', empty: 'D' }]],
];

/** The grouped page of drives. `go(id)` opens a place, `changed(drive)` reports the selection. */
export function computerPage(os, win, { go, changed }) {
  const all = DRIVES.flatMap(([, d]) => d), els = new Map();
  let sel = null;
  const open = (d) => { if (d.empty) os.dialogs.error(`Please insert a disk into drive ${d.empty}:.`, 'Insert disk', win); else go(d.id); };
  const pick = (d, focus) => { sel = d; for (const [k, el] of els) { el.setAttribute('aria-selected', String(k === d)); el.tabIndex = k === (d || all[0]) ? 0 : -1; } if (focus) els.get(d)?.focus(); changed(d); };
  const item = (d) => {
    const el = h('div', { class: 'drive', role: 'option', 'aria-selected': 'false', tabIndex: d === all[0] ? 0 : -1 }, icon(d.icon, 48), h('span', null, h('b', null, d.name), h('small', null, d.kind)));
    el.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') open(d); });
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.pointerType !== 'touch') pick(d); });
    el.addEventListener('dblclick', () => open(d));
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); pick(d, true); os.menu([{ label: '&Open', bold: true, action: () => open(d) }, { sep: true }, { label: 'P&roperties', disabled: !!d.empty, action: () => os.files.properties(d.id) }], { x: e.clientX, y: e.clientY }, { label: d.name }); });
    els.set(d, el);
    return el;
  };
  const el = h('div', { class: 'drives', role: 'listbox', 'aria-label': 'My Computer' }, DRIVES.map(([title, list]) => h('section', { role: 'group', 'aria-label': title }, h('h3', { 'aria-hidden': 'true' }, title), h('div', null, list.map(item)))));
  el.addEventListener('pointerdown', () => pick(null));
  el.addEventListener('keydown', (e) => {
    const i = Math.max(0, all.findIndex((d) => els.get(d) === document.activeElement)), d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d) pick(all[Math.max(0, Math.min(all.length - 1, i + d))], true); else if (e.key === 'Enter' && sel) open(sel); else return;
    e.preventDefault();
  });
  return { el, get selected() { return sel; }, clear: () => pick(null), focus: () => els.get(sel || all[0]).focus(), openSelected: () => sel && open(sel) };
}

/** The Folders tree. `at()` is the open place, `go(id)` moves there. */
export function folderTree(os, { at, go }) {
  const { vfs } = os, open = new Set(['desktop', COMPUTER, ROOT]);
  const el = h('div', { class: 'folder-tree', role: 'tree', 'aria-label': 'Folders', tabIndex: 0 });
  const kids = (id) => (id === 'desktop' ? ['documents', COMPUTER, TRASH, ...folders('desktop')] : id === COMPUTER ? [ROOT, 'shared'] : id === TRASH ? [] : folders(id));
  const folders = (id) => vfs.children(id).filter((n) => n.type === 'folder' && n.id !== TRASH && isShown(n)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map((n) => n.id);
  const label = (id) => (id === COMPUTER ? 'My Computer' : id === ROOT ? 'Local Disk (C:)' : id === TRASH ? 'Recycle Bin' : vfs.get(id).name);
  let rows = [];
  function render() {
    rows = [];
    const walk = (id, level, trail) => {
      const sub = kids(id).filter((k) => !trail.includes(k)), key = [...trail, id].join('/'), wide = open.has(key) || (open.has(id) && level < 3 && trail.at(-1) !== ROOT);
      const row = h('div', { class: 'tree-row', role: 'treeitem', id: `tree-${el.dataset.n}-${rows.length}`, 'aria-level': level, 'aria-selected': 'false', 'aria-expanded': sub.length ? String(wide) : null, style: { paddingLeft: `${(level - 1) * 17 + 3}px` } },
        h('span', { class: `twist${sub.length ? '' : ' none'}`, 'aria-hidden': 'true' }, sub.length ? (wide ? '−' : '+') : ''), icon(id === COMPUTER ? 'computer' : id === 'desktop' ? 'desktop' : vfs.has(id) && isShared(vfs.get(id)) && settings.get('netSharing') && iconFor(vfs.get(id)) === 'folder' ? 'folder-shared' : iconFor(vfs.get(id)), 16), h('span', null, label(id)));
      rows.push({ id, key, row, sub: sub.length, wide });
      row.addEventListener('click', (e) => { if (e.target.closest('.twist') && sub.length) toggle(key, id, wide); else { go(id); el.focus(); } });
      if (wide) for (const k of sub) walk(k, level + 1, [...trail, id]);
    };
    walk('desktop', 1, []);
    el.replaceChildren(...rows.map((r) => r.row));
    mark();
  }
  const here = () => { const best = rows.filter((r) => r.id === at()); return best.at(cursor && best.some((r) => r.key === cursor) ? best.findIndex((r) => r.key === cursor) : 0); };
  let cursor = null;
  function mark() { const r = here(); for (const x of rows) x.row.setAttribute('aria-selected', String(x === r)); if (r) { cursor = r.key; el.setAttribute('aria-activedescendant', r.row.id); r.row.scrollIntoView({ block: 'nearest' }); } }
  function toggle(key, id, wide) { if (wide) { open.delete(key); open.delete(id); } else open.add(key); render(); }
  /** The * key: this folder and everything below it. */
  function openAll(key, id) { open.add(key); for (const k of kids(id)) if (!key.split('/').includes(k)) openAll(`${key}/${k}`, k); render(); }
  /** Open the branches that lead to a folder, then show it. */
  function reveal(id) { const path = []; for (let k = id; k && k !== 'desktop'; k = k === ROOT ? COMPUTER : k === COMPUTER ? 'desktop' : vfs.get(k)?.parent) path.unshift(k); for (let i = 0; i <= path.length; i++) open.add(['desktop', ...path.slice(0, i)].join('/')); render(); }
  el.dataset.n = Math.random().toString(36).slice(2, 7);
  el.addEventListener('keydown', (e) => {
    const r = here(), i = rows.indexOf(r); if (i < 0) return;
    const step = (n) => { const t = rows[n]; if (t) { cursor = t.key; if (t.id === at()) mark(); else go(t.id); } };
    if (e.key === '*' && r.sub) openAll(r.key, r.id); else if (e.key === '+' && r.sub && !r.wide) toggle(r.key, r.id, false); else if (e.key === '-' && r.sub && r.wide) toggle(r.key, r.id, true);
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.trim() && !'*+-'.includes(e.key)) { const c = e.key.toLowerCase(), n = [...rows.slice(i + 1), ...rows.slice(0, i + 1)].find((x) => label(x.id).toLowerCase().startsWith(c)); if (n) step(rows.indexOf(n)); }
    else if (e.key === 'ArrowDown') step(i + 1); else if (e.key === 'ArrowUp') step(i - 1); else if (e.key === 'Home') step(0); else if (e.key === 'End') step(rows.length - 1);
    else if (e.key === 'ArrowRight' && r.sub) { if (r.wide) step(i + 1); else toggle(r.key, r.id, false); } else if (e.key === 'ArrowLeft') { if (r.wide && r.sub) toggle(r.key, r.id, true); else step(rows.findLastIndex((x) => r.key.startsWith(`${x.key}/`))); } else return;
    e.preventDefault(); e.stopPropagation();
  });
  return { el, render, mark, reveal };
}

/** What the Details box says about the page of drives. */
export function driveDetails(os, d) {
  if (!d) return ['My Computer', 'System Folder'];
  return [d.name, d.kind, d.id === ROOT ? `Used space: ${formatBytes(os.vfs.size(ROOT))}` : null, d.empty ? 'No disk in the drive' : null];
}
