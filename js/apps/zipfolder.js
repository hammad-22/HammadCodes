// Compressed (zipped) Folders: look inside a .zip like a folder, take files
// out, put files in. And the Extraction Wizard.
import { register, launch, iconFor, kindOf } from '../core/registry.js';
import { h, download, formatBytes, formatDate, pickFiles } from '../core/util.js';
import { icon } from '../core/icons.js';
import { wizard } from '../core/wizard.js';
import { TRASH, splitName, extOf } from '../core/vfs.js';
import { play } from '../core/sound.js';
import { listZip, ratio, unpack } from '../core/zip.js';
import { bytesOf, contentOf, extractTo, makePath, openZip, packNodes, zipContent } from '../core/zip-files.js';

const TITLE = 'Compressed (zipped) Folders';
const known = (err) => ['ZipError', 'VfsError'].includes(err.name);
/** Runs work on a zip and shows what went wrong. */
const attempt = async (os, win, fn) => { try { return await fn(); } catch (err) { if (!known(err)) throw err; if (!win.closed) await os.dialogs.error(err.message, TITLE, win); return null; } };
const fake = (x) => (x.dir ? { id: '', type: 'folder', name: x.name } : { id: '', type: 'file', name: x.name });

register({
  id: 'zipfolder', name: 'Compressed Folder', icon: 'zip', category: null, width: 800, height: 440, minWidth: 300, minHeight: 240, exts: ['zip'], keywords: 'zip unzip archive',
  open(win, args, os) {
    const { vfs, files, dialogs } = os, s = win.scope; let id = args.file, at = '', entries = [], list = [], cur = 0, picked = new Set(), anchor = 0;
    const node = () => vfs.get(id);
    const rows = h('div', { class: 'zip-rows', role: 'listbox', 'aria-label': 'Folder contents', 'aria-multiselectable': 'true', tabIndex: 0, 'data-autofocus': '' }), head = h('div', { class: 'zip-row zip-head', 'aria-hidden': 'true' }, ['Name', 'Type', 'Packed Size', 'Size', 'Ratio', 'Date'].map((x) => h('span', null, x)));
    const pane = h('nav', { class: 'task-pane', 'aria-label': 'Task pane' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const tool = (label, ic, fn, text) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 24), text ? h('span', null, text) : null);
    const bUp = tool('Up one level', 'up', () => up()), bAll = tool('Extract all files', 'zip', () => extractAll(), 'Extract');
    const chosen = () => [...picked].sort((a, b) => a - b).map((i) => list[i]).filter(Boolean);
    const inside = (xs) => entries.filter((e) => xs.some((x) => (x.dir ? e.path.startsWith(x.path) : e.path === x.path)));
    const extractAll = () => launch('extract', { file: id });
    const locked = () => { const n = node(); return !n || n.readOnly || n.system || vfs.isInside(id, TRASH); };

    function read() {
      const n = node(); if (!n) { win.close(); return false; }
      try { entries = openZip(n); } catch (err) { if (!known(err)) throw err; entries = []; s.timeout(() => dialogs.error(`${err.message}`, TITLE, win).then(() => win.close()), 0); return false; }
      if (at && !entries.some((e) => e.path.startsWith(at))) at = '';
      return true;
    }
    function draw(keep) {
      const n = node(); if (!n) return; const names = keep ? chosen().map((x) => x.path) : [];
      list = listZip(entries, at); picked = new Set(list.map((x, i) => (names.includes(x.path) ? i : -1)).filter((i) => i >= 0)); cur = Math.min(cur, Math.max(0, list.length - 1));
      win.setTitle(at ? at.slice(0, -1).split('/').pop() : n.name); bUp.disabled = !at && vfs.isInside(id, TRASH);
      rows.replaceChildren(...list.map((x, i) => {
        const e = x.entry, kind = kindOf(fake(x)), cells = x.dir ? ['', '', ''] : [formatBytes(e.packed), formatBytes(e.size), `${ratio(e)}%`];
        return h('div', { class: 'zip-row', role: 'option', id: `${win.id}-z${i}`, dataset: { i }, 'aria-label': `${x.name}, ${kind}${x.dir ? '' : `, ${cells[1]}`}` }, h('span', { class: 'zip-name' }, icon(iconFor(fake(x)), 16), h('span', null, x.name)), [kind, ...cells, e ? formatDate(e.modified) : ''].map((t) => h('span', null, t)));
      }), ...(list.length ? [] : [h('p', { class: 'zip-none' }, 'This folder is empty.')]));
      mark();
    }
    function mark() {
      for (const el of rows.querySelectorAll('[data-i]')) { el.setAttribute('aria-selected', String(picked.has(+el.dataset.i))); el.classList.toggle('cur', +el.dataset.i === cur); }
      if (list.length) rows.setAttribute('aria-activedescendant', `${win.id}-z${cur}`); else rows.removeAttribute('aria-activedescendant');
      rows.querySelector('.cur')?.scrollIntoView({ block: 'nearest' });
      const sel = chosen(), link = (label, ic, fn, off) => h('button', { type: 'button', class: 'pane-link', disabled: !!off, onclick: fn }, icon(ic, 16), h('span', null, label)), box = (t, ...k) => h('details', { open: true, class: 'pane-box' }, h('summary', null, t), h('div', null, k)), one = sel.length === 1 ? sel[0] : null;
      const focus = pane.contains(document.activeElement);
      pane.replaceChildren(box('Folder Tasks', link('Extract all files', 'zip', extractAll, !entries.length), sel.length ? link(one ? `Copy this ${one.dir ? 'folder' : 'file'}` : 'Copy the selected items', 'copy', copyOut) : null, link('Add a file', 'file', addFile, locked()), sel.length ? link(one ? `Delete this ${one.dir ? 'folder' : 'file'}` : 'Delete the selected items', 'delete', remove, locked()) : null),
        box('Other Places', link(vfs.get(node()?.parent)?.name || 'Local Disk (C:)', 'folder', () => launch('explorer', { folder: node().parent })), link('My Documents', 'documents', () => launch('explorer', { folder: 'documents' })), link('My Computer', 'computer', () => launch('explorer', { folder: 'computer' }))),
        box('Details', h('p', { class: 'pane-info' }, h('b', null, one ? one.name : node()?.name), h('br'), one ? kindOf(fake(one)) : 'Compressed (zipped) Folder')));
      if (focus) rows.focus();
      status.firstChild.textContent = sel.length ? `${sel.length} object${sel.length === 1 ? '' : 's'} selected` : `${list.length} object${list.length === 1 ? '' : 's'}`;
    }
    const go = (to) => { const from = at; at = to; cur = 0; picked = new Set(); draw(); if (from.startsWith(at)) { const i = list.findIndex((x) => x.dir && from.startsWith(x.path)); if (i >= 0) { cur = i; picked = new Set([i]); mark(); } } };
    const up = () => { if (at) { const parts = at.slice(0, -1).split('/'); parts.pop(); go(parts.length ? `${parts.join('/')}/` : ''); } else launch('explorer', { folder: node().parent }); };
    /** A file opens as a read-only copy in C:\Temp, as XP opened them from its own Temp folder. */
    const open = (x) => { if (!x) return; if (x.dir) { play('click'); go(x.path); return; } attempt(os, win, async () => {
      const content = contentOf(x.name, await unpack(x.entry)), temp = makePath(vfs, 'C:\\Temp'), same = vfs.childNamed(temp, x.name);
      if (same && same.content === content) { files.open(same); return; }
      const [n] = (await extractTo(vfs, [x.entry], temp, { base: at, fresh: true })).ids; files.open(vfs.setAttrs(n, { readOnly: true }));
    }); };
    const copyOut = async () => { const xs = chosen(); if (!xs.length) return; const to = await files.pickFolder({ title: 'Copy Items', verb: 'Copy', text: `Select the place where you want to copy ${xs.length === 1 ? `"${xs[0].name}"` : `these ${xs.length} items`}. Then click the Copy button.`, start: 'documents', owner: win }); if (to) await attempt(os, win, async () => { const r = await extractTo(vfs, inside(xs), to, { base: at, replace: asker() }); if (r.files) os.announce(`${r.files} file${r.files === 1 ? '' : 's'} copied.`); }); };
    const asker = () => replacer(os, win);
    const store = (next) => attempt(os, win, () => { vfs.update(id, zipContent(next)); return true; });
    /** Puts entries in the folder being shown, over any with the same name. */
    const put = async (made) => { const names = new Set(made.map((e) => e.path.toLowerCase())), clash = entries.filter((e) => !e.dir && names.has(e.path.toLowerCase())); if (clash.length && !(await dialogs.confirm({ title: 'Confirm File Replace', owner: win, icon: 'question', text: `This folder already contains ${clash.length === 1 ? `a file named "${clash[0].path.split('/').pop()}"` : `${clash.length} of these files`}.\n\nWould you like to replace ${clash.length === 1 ? 'it' : 'them'}?` }))) return; await store([...entries.filter((e) => !names.has(e.path.toLowerCase())), ...made]); };
    const addFile = async () => { const r = await dialogs.file({ mode: 'open', title: 'Add a File', owner: win }); if (!r || win.closed) return; if (r.node.id === id) { dialogs.error('A Compressed (zipped) Folder cannot be put inside itself.', TITLE, win); return; } await attempt(os, win, async () => { const p = await packNodes(vfs, [r.node.id], at); if (!p.entries.length) { await dialogs.error('Shortcuts cannot be put in a Compressed (zipped) Folder.', TITLE, win); return; } await put(p.entries); }); };
    const paste = async () => { const c = files.clipboard; if (!c || locked()) return; const ids = c.ids.filter((x) => x !== id && !vfs.isInside(id, x)); await attempt(os, win, async () => { const p = await packNodes(vfs, ids, at); if (p.entries.length) await put(p.entries); }); };
    const remove = async () => { const xs = chosen(); if (!xs.length || locked()) return; if (!(await dialogs.confirm({ title: 'Confirm File Delete', owner: win, icon: 'warning', text: `Are you sure you want to permanently delete ${xs.length === 1 ? `"${xs[0].name}"` : `these ${xs.length} items`} from the Compressed Folder?` }))) return; const gone = new Set(inside(xs)); if (await store(entries.filter((e) => !gone.has(e)))) play('recycle'); };
    const upload = async () => { const [f] = await pickFiles('.zip,application/zip'); if (!f || win.closed) return; if (f.size > 2_000_000) { dialogs.error('That file is larger than 2 MB, which is too big to keep here.', TITLE, win); return; } await attempt(os, win, async () => { const n = vfs.create('documents', { name: f.name.replace(/[\\/:*?"<>|]/g, '_'), content: contentOf('x.zip', new Uint8Array(await f.arrayBuffer())) }, { unique: true }); openZip(n); id = n.id; rows.dataset.drop = id; at = ''; if (read()) draw(); }); };

    s.on(rows, 'pointerdown', (e) => { const el = e.target.closest('[data-i]'); if (!el) { if (e.target === rows) { picked = new Set(); mark(); } return; } const i = +el.dataset.i; if (e.button === 2 && picked.has(i)) return; choose(i, e); });
    s.on(rows, 'dblclick', (e) => { const el = e.target.closest('[data-i]'); if (el) open(list[+el.dataset.i]); });
    s.on(rows, 'click', (e) => { if (e.pointerType === 'touch') { const el = e.target.closest('[data-i]'); if (el) open(list[+el.dataset.i]); } });
    function choose(i, e) { if (e.shiftKey) { const [a, b] = [Math.min(anchor, i), Math.max(anchor, i)]; picked = new Set(Array.from({ length: b - a + 1 }, (_, k) => a + k)); } else { anchor = i; if (e.ctrlKey || e.metaKey) { if (picked.has(i)) picked.delete(i); else picked.add(i); } else picked = new Set([i]); } cur = i; mark(); }
    s.on(rows, 'keydown', (e) => {
      const to = { ArrowDown: cur + 1, ArrowUp: cur - 1, Home: 0, End: list.length - 1 }[e.key];
      if (to !== undefined && !e.altKey) { e.preventDefault(); if (list.length) choose(Math.max(0, Math.min(list.length - 1, to)), { shiftKey: e.shiftKey }); }
      else if (e.key === 'Enter') { e.preventDefault(); open(list[cur]); } else if (e.key === 'Backspace') { e.preventDefault(); up(); } else if (e.key === 'Delete') { e.preventDefault(); remove(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); picked = new Set(list.keys()); mark(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); paste(); }
    });
    s.on(rows, 'contextmenu', (e) => { e.preventDefault(); const none = !picked.size; os.menu(() => (none ? [{ label: 'E&xtract All...', disabled: !entries.length, action: extractAll }, { label: '&Paste', icon: 'paste', disabled: !files.clipboard || locked(), action: paste }] : [{ label: '&Open', bold: true, action: () => open(chosen()[0]) }, { label: '&Copy to Folder...', icon: 'copy', action: copyOut }, { sep: true }, { label: '&Delete', icon: 'delete', disabled: locked(), action: remove }]), { x: e.clientX, y: e.clientY }); });
    s.on(vfs, 'change', ({ ids }) => { if (!node()) { win.close(); return; } if (!ids || ids.includes(id)) { if (read()) draw(true); } });
    win.setMenu(() => { const any = picked.size > 0; return [
      { label: '&File', items: [{ label: '&Open', disabled: picked.size !== 1, action: () => open(chosen()[0]) }, { label: 'E&xtract All...', disabled: !entries.length, action: extractAll }, { label: '&Add a File...', disabled: locked(), action: addFile }, { sep: true }, { label: 'Open from this &computer...', action: upload }, { label: 'Download a cop&y', action: async () => download(node().name, new Blob([await bytesOf(node().content)], { type: 'application/zip' })) }, { sep: true }, { label: '&Delete', shortcut: 'Del', disabled: !any || locked(), action: remove }, { label: 'P&roperties', action: () => files.properties(id) }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Paste', icon: 'paste', shortcut: 'Ctrl+V', disabled: !files.clipboard || locked(), action: paste }, { label: 'Copy to &Folder...', disabled: !any, action: copyOut }, { sep: true }, { label: 'Select &All', shortcut: 'Ctrl+A', disabled: !list.length, action: () => { picked = new Set(list.keys()); mark(); } }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'files' }) }] }]; });
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Navigation' }, bUp, bAll), h('div', { class: 'explorer-main zip-main' }, pane, h('div', { class: 'zip-list scroll' }, head, rows)), status);
    if (args.file) rows.dataset.drop = args.file;
    if (read()) draw(); else if (node()) mark();
  },
});

/** Asks once per file, until Yes to All or No to All. */
function replacer(os, win) {
  let all = null;
  return async (old) => { if (all !== null) return all; const a = await os.dialogs.confirm({ title: 'Confirm File Replace', owner: win, icon: 'question', text: `This folder already contains a file named "${old.name}".\n\nWould you like to replace it?`, buttons: [{ label: '&Yes', value: 'y' }, { label: 'Yes to &All', value: 'ya' }, { label: '&No', value: 'n' }, { label: 'N&o to All', value: 'na' }], cancel: 'na' }); if (a.length > 1) all = a === 'ya'; return a[0] === 'y'; };
}

register({
  id: 'extract', name: 'Extraction Wizard', icon: 'zip', category: null, width: 480, height: 350, minWidth: 300, minHeight: 320, resizable: false,
  open(win, args, os) {
    const { vfs, files } = os, zip = vfs.get(args.file); if (!zip) { win.close(); return; }
    const base = splitName(zip.name)[0], home = vfs.isInside(zip.parent, TRASH) ? 'documents' : zip.parent, path = vfs.path(home);
    const where = h('input', { class: 'field', type: 'text', id: `ex-${win.id}`, maxLength: 500, autocomplete: 'off', spellcheck: false, value: `${path}${path.endsWith('\\') ? '' : '\\'}${base}` }), err = h('p', { class: 'hint', role: 'alert' }), show = h('input', { type: 'checkbox', checked: true }); let folder = null, count = 0;
    const browse = h('button', { type: 'button', class: 'btn', onclick: async () => { const r = await files.pickFolder({ title: 'Select a destination', verb: 'OK', text: 'Extract files into this folder:', start: home, owner: win }); if (r) where.value = vfs.path(r); } }, 'Browse...');
    wizard(win, [
      () => [h('h2', null, 'Welcome to the Compressed (zipped) Folders Extraction Wizard'), h('p', null, 'The extraction wizard helps you copy files from inside a compressed folder.'), h('p', null, 'To continue, click Next.')],
      () => { err.textContent = ''; return { body: [h('h2', null, 'Select a destination'), h('p', null, `Files inside "${zip.name}" will be extracted to the location you choose.`), h('label', { for: where.id }, 'Files will be extracted to this folder:'), where, h('div', { class: 'tour-try' }, browse), err], ok: async () => {
        err.textContent = 'Extracting...';
        try { const list = openZip(vfs.get(zip.id)); folder = makePath(vfs, where.value); count = (await extractTo(vfs, list, folder, { replace: replacer(os, win) })).files; err.textContent = ''; return true; } catch (e) { if (!known(e)) throw e; err.textContent = e.message; where.focus(); return false; }
      } }; },
      () => [h('h2', null, 'Extraction complete'), h('p', null, `${count} file${count === 1 ? ' was' : 's were'} extracted to:`), h('p', { class: 'pane-info' }, vfs.path(folder)), h('label', { class: 'check-row' }, show, ' Show extracted files'), h('p', null, 'Press Finish to continue.')],
    ], () => { if (show.checked && vfs.has(folder)) launch('explorer', { folder }); });
  },
});
export const isZip = (n) => n?.type === 'file' && !n.app && extOf(n.name) === 'zip';
