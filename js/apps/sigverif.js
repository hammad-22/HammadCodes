// File Signature Verification: this site's own files against their fingerprints,
// or the visitor's files, which nobody signed.
import { formatBytes, h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { storage } from '../core/storage.js';
import { tabs } from '../core/tabs.js';
import { radio } from '../core/wizard.js';
import { kindOf } from '../core/registry.js';
import { dateText, timeText } from '../core/region.js';
import { IDS } from '../core/vfs-seed.js';
import { inOneFile, scan, systemFiles } from '../core/signatures.js';

const TITLE = 'File Signature Verification', LOG = 'SIGVERIF.TXT', KEY = 'sigverif', DEFAULTS = { other: false, type: '*.*', folder: 'documents', deep: true, log: true, append: false };
const SAID = { signed: 'Signed', unsigned: 'Not Signed', unscanned: 'Not Scanned' }, btn = (label, onclick, props) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);

export const app = {
  open(win, args, os) {
    const { vfs, dialogs } = os; let set = { ...DEFAULTS, ...storage.read(KEY, {}, (v) => v && typeof v === 'object') }, busy = false, stop = false;
    const bar = h('progress', { max: 1, value: 0, 'aria-label': 'Checking files' }), now = h('p', { class: 'sig-now', role: 'status' }), start = btn('Start', () => run(), { 'data-autofocus': '' }), close = btn('Close', () => { if (busy) stop = true; else win.close(); }), more = btn('Advanced', () => advanced());
    const where = () => (vfs.has(set.folder) && vfs.get(set.folder).type === 'folder' ? set.folder : 'documents');
    win.body.append(h('div', { class: 'tool-pad sig' }, h('div', { class: 'np-head' }, icon('sigverif', 48), h('p', null, 'To help keep this computer whole, its files can be checked against the list of fingerprints that was made with them. This finds files that were changed, or did not download well.')), h('p', null, inOneFile() ? 'This copy of Windows is one single file, so only its pictures can be checked.' : 'To begin the check, click Start.'), bar, now), h('div', { class: 'button-row' }, start, close, more));
    bar.hidden = true;

    /** The visitor's own files, by folder and kind. */
    function mine() {
      const ext = set.type.slice(2), out = []; const walk = (id) => { for (const n of vfs.children(id)) if (n.type === 'folder') { if (set.deep) walk(n.id); } else if (ext === '*' || n.name.toLowerCase().endsWith(`.${ext}`)) out.push({ path: vfs.path(n.id), state: 'unsigned', size: (n.content || '').length, modified: n.modified, kind: kindOf(n) }); }; walk(where()); return out;
    }
    async function run() {
      busy = true; stop = false; start.disabled = more.disabled = true; close.textContent = 'Stop'; bar.hidden = false; bar.removeAttribute('value'); now.textContent = 'Building the file list...'; let list;
      if (set.other) list = mine();
      else { let at = 0; const files = systemFiles(); list = await scan(files, { stopped: () => stop || win.closed, step: (r, n, all) => { bar.max = all; bar.value = n; if (performance.now() - at > 90 || n === all) { at = performance.now(); now.textContent = `Checking ${r.path}`; } } }); }
      if (win.closed) return; busy = false; start.disabled = more.disabled = false; close.textContent = 'Close'; bar.hidden = true;
      if (stop) { now.textContent = 'The check was stopped.'; start.focus(); return; }
      const count = (s) => list.filter((f) => f.state === s).length, sum = `Files found: ${list.length}, signed: ${count('signed')}, not signed: ${count('unsigned')}, not scanned: ${count('unscanned')}`; now.textContent = sum;
      if (set.log) record(list, sum); const bad = list.filter((f) => f.state !== 'signed');
      if (!list.length) await dialogs.alert({ title: TITLE, owner: win, text: 'No files of that kind are in the folder.' }); else if (!bad.length) await dialogs.alert({ title: TITLE, owner: win, text: 'Your files have been scanned and verified. Every one is as it was made.' }); else await results(bad, sum);
      if (!win.closed) start.focus();
    }
    const nameOf = (p) => p.split(/[\\/]/).at(-1), folderOf = (p) => p.slice(0, -nameOf(p).length - 1) || '.', when = (t) => (t ? dateText(t) : '');
    const results = (bad, sum) => dialogs.modal({ title: 'Signature Verification Results', owner: win, width: 560, build(w, done) {
      w.body.append(h('div', { class: 'tool-pad' }, h('p', null, set.other ? 'These files have not been digitally signed. That is usual for files people make.' : 'These files are not the ones this Windows was made with, or could not be read. Reload the page, or type SFC /SCANNOW in the Command Prompt to fetch them again.'), h('div', { class: 'sig-list scroll', tabIndex: 0, role: 'region', 'aria-label': 'Files' }, h('table', null, h('thead', null, h('tr', null, ['Name', 'In Folder', 'Modified', 'File Type', 'Status'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, bad.map((f) => h('tr', null, [nameOf(f.path), folderOf(f.path), when(f.modified), f.kind || `${nameOf(f.path).split('.').at(-1).toUpperCase()} File`, SAID[f.state]].map((t) => h('td', { title: t }, t))))))), h('p', null, sum)), h('div', { class: 'button-row' }, btn('Close', () => done(null), { 'data-autofocus': '' })));
    } });
    function record(list, sum) {
      const text = ['*'.repeat(32), '', 'Microsoft Signature Verification', '', `Log file generated on ${dateText(Date.now())} at ${timeText(Date.now())}`, `Scan results: ${sum}`, '', ...[...list.reduce((m, f) => m.set(folderOf(f.path), [...(m.get(folderOf(f.path)) || []), f]), new Map())].flatMap(([dir, l]) => [`[${dir}]`, ...l.map((f) => `${nameOf(f.path).padEnd(28)} ${(f.size ? formatBytes(f.size) : '').padEnd(10)} ${when(f.modified).padEnd(12)} ${SAID[f.state]}`), ''])].join('\n');
      try { const old = set.append && vfs.childNamed(IDS.system, LOG)?.content; vfs.write(IDS.system, LOG, old ? `${old}\n${text}` : text); } catch (e) { dialogs.error(`The log could not be saved. ${e.message}`, TITLE, win); }
    }
    const advanced = () => dialogs.modal({ title: 'Advanced File Signature Verification Settings', owner: win, width: 430, build(w, done) {
      const next = { ...set }, id = (k) => `sig-${w.id}-${k}`, check = (key, label) => h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked: next[key], onchange: (e) => { next[key] = e.target.checked; } }), ` ${label}`), view = btn('View Log', () => { const n = vfs.childNamed(IDS.system, LOG); if (n) os.files.open(n); });
      const kind = h('select', { class: 'field', id: id('kind'), onchange: () => { next.type = kind.value; } }, [['*.*', 'All files (*.*)'], ['*.txt', 'Text documents (*.txt)'], ['*.doc', 'Documents (*.doc)'], ['*.exe', 'Applications (*.exe)'], ['*.bmp', 'Bitmap images (*.bmp)'], ['*.htm', 'Web pages (*.htm)']].map(([v, t]) => h('option', { value: v, selected: v === next.type }, t))), place = h('input', { class: 'field', id: id('place'), type: 'text', readOnly: true, value: vfs.path(where()) });
      const part = h('fieldset', null, h('legend', null, 'Search options'), h('label', { for: kind.id }, 'Scan this file type:'), kind, h('label', { for: place.id }, 'Look in this folder:'), h('div', { class: 'np-row' }, place, btn('Browse...', async () => { const to = await os.files.pickFolder({ title: TITLE, verb: 'OK', text: 'Choose the folder to look in.', start: where(), owner: w }); if (to && vfs.has(to)) { next.folder = to; place.value = vfs.path(to); } })), check('deep', 'Include subfolders')); part.disabled = !next.other;
      const pick = (v) => { next.other = v === 'other'; part.disabled = !next.other; };
      const t = tabs([{ id: 'search', label: 'Search', build: () => h('div', { class: 'display-tab' }, h('div', { role: 'radiogroup', 'aria-label': 'What to check', class: 'sig-what' }, radio(id('what'), 'system', 'Notify me if any system files are not signed', !next.other, pick), radio(id('what'), 'other', 'Look for other files that are not digitally signed', next.other, pick)), part) },
        { id: 'logging', label: 'Logging', build: () => { view.disabled = !vfs.childNamed(IDS.system, LOG); return h('div', { class: 'display-tab' }, check('log', 'Save the file signature verification results to a log file'), h('fieldset', null, h('legend', null, 'Logging options'), radio(id('how'), 'append', 'Append to existing log file', next.append, () => { next.append = true; }), radio(id('how'), 'over', 'Overwrite existing log file', !next.append, () => { next.append = false; }), h('p', null, `Log file name: ${vfs.path(IDS.system)}\\${LOG}`), h('div', null, view))); } }], { label: 'Settings' });
      w.body.append(h('div', { class: 'dx' }, t.strip, t.panel), h('div', { class: 'button-row' }, btn('OK', () => { set = next; storage.write(KEY, set); now.textContent = ''; done(true); }), btn('Cancel', () => done(null)))); t.strip.firstChild.dataset.autofocus = '';
    } });
  },
};
