// Backup Utility: saves chosen files and the settings to one .bkf file, on this
// disk or on the visitor's own computer, and puts them back.
import { register, launch, iconFor } from '../core/registry.js';
import { download, formatBytes, formatDate, h, pickFiles } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { storage } from '../core/storage.js';
import { tabs } from '../core/tabs.js';
import { wizard, radio } from '../core/wizard.js';
import { savePoint } from '../core/restore.js';
import { apply } from '../core/transfer.js';
import { nextRun } from '../core/schedule.js';
import { dateText } from '../core/region.js';
import { ROOT, checkName, extOf } from '../core/vfs.js';
import { Picks, STATE, TYPES, backupTree, diskTree, make, pack, restore, unpack } from '../core/backup.js';

const NAME = 'Backup Utility', LOG = 'Backup.log';
const cfg = () => settings.get('backup'), put = (part) => settings.set('backup', { ...cfg(), ...part });
const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const typeName = (id) => TYPES.find((t) => t[0] === id)[1];
const REPLACE = [['never', 'Do not replace the file on my computer (recommended)'], ['older', 'Replace the file on disk only if the file on disk is older'], ['always', 'Always replace the file on my computer']];
const WHERE = [['original', 'Original location'], ['alternate', 'Alternate location'], ['single', 'Single folder']];

/** A tree with a box beside everything. `info(key)` gives { name, icon, folder }. */
function pickTree(label, tree, roots, picks, info, open = [], changed = () => {}) {
  const shown = new Set(open), el = h('ul', { class: 'bk-tree scroll', 'aria-label': label });
  const item = (key) => {
    const { name, icon: ic, folder } = info(key), state = picks.state(key), kids = folder ? tree.kids(key) : [], box = h('input', { type: 'checkbox', checked: state === 'on', dataset: { key } }); box.indeterminate = state === 'some';
    box.addEventListener('change', () => { picks.toggle(key); draw(); changed(); });
    const more = kids.length ? h('button', { type: 'button', class: 'bk-more', 'aria-label': `${shown.has(key) ? 'Close' : 'Open'} ${name}`, 'aria-expanded': String(shown.has(key)), dataset: { more: key }, onclick: () => { if (!shown.delete(key)) shown.add(key); draw(); } }, shown.has(key) ? '\u2212' : '+') : h('i');
    return h('li', null, h('div', null, more, h('label', null, box, icon(ic, 16), h('span', null, name))), kids.length && shown.has(key) ? h('ul', null, kids.map(item)) : '');
  };
  function draw() {
    const at = el.contains(document.activeElement) ? document.activeElement.dataset : null; el.replaceChildren(...roots.map(item));
    if (at) [...el.querySelectorAll('input, button')].find((x) => (at.key ? x.dataset.key === at.key : x.dataset.more === at.more))?.focus({ preventScroll: true });
  }
  draw(); return { el, draw };
}
const diskInfo = (vfs) => (id) => { if (id === STATE) return { name: 'System State (your settings)', icon: 'settings', folder: false }; const n = vfs.get(id); return { name: id === ROOT ? 'Local Disk (C:)' : n.name, icon: iconFor(n), folder: n.type === 'folder' }; };
const fileInfo = (t) => (p) => { if (p === STATE) return { name: 'System State (settings)', icon: 'settings', folder: false }; if (p === 'C:\\') return { name: 'C:', icon: 'drive', folder: true }; const i = t.info.get(p); return { name: t.name(p), icon: t.folder(p) ? 'folder' : iconFor(i), folder: t.folder(p) }; };

const report = (os, lines) => { const text = `${lines.join('\n')}\n`; try { os.vfs.write('system', LOG, `${text}\n----------------------\n\n${(os.vfs.childNamed('system', LOG)?.content || '').slice(0, 12000)}`); } catch { /* a full disk only costs the report */ } };
const openReport = (os) => { const n = os.vfs.childNamed('system', LOG); if (n) launch('notepad', { file: n.id }, { force: true }); };

/** Makes the backup and saves it. `to` is 'download' or a folder's id. Returns what happened, or throws. */
function backUp(os, { ids, state, type, label, to, name }) {
  const { vfs } = os, now = Date.now(), { backup, passed } = make(vfs, ids, { label, type, settings: state ? storage.read('settings', {}) : null, marks: cfg().last, now }), files = backup.items.filter((i) => i.type === 'file').length;
  if (!files && !state) throw new Error(passed ? 'None of the files you chose have changed, so there is nothing to back up.' : 'There are no files in what you chose.');
  const text = pack(backup);
  if (to === 'download') download(name, new Blob([text], { type: 'application/octet-stream' }));
  else {
    const old = vfs.childNamed(to, name), had = old?.content; let kept = true; const off = vfs.on('change', (e) => { kept = e.persisted !== false; });
    try { const n = vfs.write(to, name, text); if (!kept) { if (old) vfs.update(n.id, had); else vfs.remove(n.id); throw new Error('This browser does not have enough room for the backup. Save it to your own computer instead, or choose fewer files.'); } } finally { off(); }
  }
  if (['normal', 'incremental'].includes(type)) put({ last: now });
  const place = to === 'download' ? 'your downloads' : vfs.path(to);
  report(os, ['Backup Status', 'Operation: Backup', `Backup set: "${label || name}"`, `Backup Type: ${typeName(type)}`, `Saved to: ${name}, in ${place}`, '', `Backup completed on ${formatDate(now)}.`, `Files: ${files}`, `Not changed, so left out: ${passed}`, `Settings: ${state ? 'Yes' : 'No'}`, `Bytes: ${text.length}`]);
  return { files, passed, size: text.length, place };
}
const done = (os, owner, title, rows) => os.dialogs.modal({ title, owner, width: 380, build(win, close) {
  win.body.append(h('div', { class: 'bk-done' }, h('p', null, `The ${title.split(' ')[0].toLowerCase()} is complete.`), h('dl', { class: 'wizard-sum' }, rows.flatMap(([k, v]) => [h('dt', null, `${k}:`), h('dd', null, String(v))])), h('p', null, 'To see detailed information, click Report.')), h('div', { class: 'button-row' }, btn('Report...', () => { close(true); openReport(os); }), btn('Close', () => close(true), { 'data-autofocus': '' })));
} });
const backedUp = (os, owner, r, state) => done(os, owner, 'Backup Progress', [['Saved in', r.place], ['Files', r.files], ...(r.passed ? [['Not changed', r.passed]] : []), ['Settings', state ? 'Yes' : 'No'], ['Size', formatBytes(r.size)]]);

/** Puts back what is ticked. Settings come last, because the page has to load again for them. */
async function putBack(os, owner, b, picks, how) {
  const now = Date.now(), r = restore(os.vfs, b, picks, how), state = b.settings && picks.covered(STATE) !== null;
  report(os, ['Restore Status', 'Operation: Restore', `Backup of ${formatDate(b.at)}${b.label ? `, "${b.label}"` : ''}`, `Restored to: ${WHERE.find((w) => w[0] === how.where)[1]}`, '', `Restore completed on ${formatDate(now)}.`, `Files: ${r.files}`, `New folders: ${r.folders}`, ...(r.skipped.length ? ['', 'Not restored:', ...r.skipped.slice(0, 200).map(([p, why]) => `${p} - ${why}`)] : [])]);
  await done(os, owner, 'Restore Progress', [['Files', r.files], ['New folders', r.folders], ['Not restored', r.skipped.length]]);
  if (!state || !(await os.dialogs.confirm({ title: NAME, owner, icon: 'question', text: 'The settings in this backup will replace your settings now. Windows makes a restore point first, and then starts again.\n\nDo you want to continue?' })) || !(await os.shell.closeAll(owner))) return;
  savePoint('Before the restore', os.vfs.toJSON()); if (!apply({ settings: b.settings })) { os.dialogs.error('This browser could not save the settings.', NAME, owner); return; } os.reload(NAME);
}
/** Every backup on this disk, and any the visitor opened. */
const found = (vfs) => { const out = [], walk = (id) => { for (const n of vfs.children(id)) { if (n.type === 'folder') walk(n.id); else if (extOf(n.name) === 'bkf') out.push(n); } }; walk(ROOT); return out.sort((a, b) => b.modified - a.modified); };
const cleanFile = (raw) => { const n = checkName(raw); return extOf(n) === 'bkf' ? n : `${n}.bkf`; };

/** Where a backup goes and what it is called. */
function destination(os, win, v) {
  const id = `bk-name-${win.id}`, name = h('input', { class: 'field', id, type: 'text', maxLength: 100, autocomplete: 'off', value: v.name, oninput: () => { v.name = name.value; } }), where = h('select', { class: 'field', 'aria-label': 'Where to save the backup' });
  const draw = () => { where.replaceChildren(h('option', { value: 'download' }, 'Your own computer (downloads)'), h('option', { value: v.folder }, os.vfs.has(v.folder) ? os.vfs.path(v.folder) : 'My Documents')); where.value = v.to === 'download' ? 'download' : v.folder; };
  where.addEventListener('change', () => { v.to = where.value; });
  const browse = btn('Browse...', async () => { const f = await os.files.pickFolder({ title: 'Save the backup in', verb: 'OK', text: 'Select the folder for your backup file.', start: v.folder, owner: win }); if (f) { v.folder = v.to = f; draw(); } }); if (!os.vfs.has(v.folder)) v.folder = 'documents'; draw();
  return { where: h('div', { class: 'bk-row' }, where, browse), name: [h('label', { for: id }, 'Backup file name:'), name] };
}
const fresh = () => ({ to: 'download', folder: 'documents', name: 'Backup.bkf', type: 'normal', label: '' });

/** Reading a backup: from this disk, or a file on the visitor's own computer. */
async function read(os, owner, from) {
  try {
    if (from) return { name: from.name, id: from.id, ...unpack(from.content) };
    const [f] = await pickFiles('.bkf'); if (!f || owner.closed) return null; return { name: f.name, ...unpack(f.size > 13e6 ? 'x' : await f.text()) };
  } catch (e) { os.dialogs.error(e.message, NAME, owner); return null; }
}

function wizardMode(win, args, os) {
  const { vfs } = os, v = { ...fresh(), mode: args.restore ? 'restore' : 'backup', what: 'mine', where: 'original', into: 'desktop', replace: cfg().replace }; let picks = new Picks(diskTree(vfs)), source = null, rpicks = null;
  const chosen = () => { const on = v.what === 'mine' ? ['home', STATE] : v.what === 'files' ? ['documents', 'pictures', 'music', 'desktop'] : v.what === 'all' ? [ROOT, STATE] : [...picks.on]; return { ids: on.filter((x) => x !== STATE), state: on.includes(STATE) }; };
  const pick = (name, list, key, then = () => {}) => list.map(([x, t]) => radio(`${name}${win.id}`, x, t, v[key] === x, (y) => { v[key] = y; then(); }));
  const say = (text) => { os.dialogs.alert({ title: NAME, owner: win, icon: 'info', text }); return false; };
  const start = () => { const c = h('input', { type: 'checkbox', checked: cfg().wizard, onchange: () => put({ wizard: c.checked }) }); return [h('h2', null, 'Welcome to the Backup or Restore Wizard'), h('p', null, 'This wizard helps you back up or restore the files and settings on this Windows.'), h('p', null, 'If you prefer, you can switch to ', h('button', { type: 'button', class: 'text-link', onclick: () => { win.close(); launch('backup', { advanced: true }, { force: true }); } }, 'Advanced Mode'), ' to change what is backed up or restored. It is for people who know their way around.'), h('label', { class: 'check-row' }, c, ' Always start in wizard mode'), h('p', null, 'To continue, click Next.')]; };
  const mode = () => [h('h2', null, 'Backup or Restore'), h('p', null, 'What do you want to do?'), ...pick('bm', [['backup', 'Back up files and settings'], ['restore', 'Restore files and settings']], 'mode')];
  const items = () => {
    if (v.mode === 'backup') {
      const t = pickTree('Items to back up', diskTree(vfs), [ROOT, STATE], picks, diskInfo(vfs), [ROOT, 'home']), fit = () => { t.el.hidden = v.what !== 'choose'; };
      const body = [h('h2', null, 'What to Back Up'), h('p', null, 'What do you want to back up?'), ...pick('bw', [['mine', 'My documents and settings'], ['files', 'My documents, pictures, music and desktop only'], ['all', 'All information on this computer'], ['choose', 'Let me choose what to back up']], 'what', fit), t.el]; fit();
      return { body, ok: () => { const c = chosen(); return c.ids.length || c.state ? true : say('Put a check beside at least one item to back up.'); } };
    }
    const list = h('select', { class: 'field', 'aria-label': 'Backup' }), box = h('div', { class: 'bk-hold' }), all = found(vfs);
    const show = () => {
      list.replaceChildren(...(source ? [] : [h('option', { value: '' }, all.length ? 'Choose a backup' : 'There are no backups on this disk')]), ...all.map((n) => h('option', { value: n.id }, `${n.name} in ${vfs.path(n.parent)}, ${formatDate(n.modified)}`)), ...(source && !source.id ? [h('option', { value: 'file' }, `${source.name}, from your computer`)] : [])); list.value = source ? source.id || 'file' : '';
      if (!source) { box.replaceChildren(h('p', { class: 'empty-note' }, 'Choose a backup above, or click Browse to use one from your own computer.')); return; }
      const t = backupTree(source); rpicks ||= new Picks(t, t.roots.filter((r) => r !== STATE)); box.replaceChildren(h('p', null, `Made on ${formatDate(source.at)}, ${typeName(source.type)}. Check what you want to restore.`), pickTree('Items to restore', t, t.roots, rpicks, fileInfo(t), ['C:\\', 'C:\\Hammad']).el);
    };
    const take = (s) => { if (s) { source = s; rpicks = null; } show(); }; list.addEventListener('change', async () => { if (list.value && list.value !== 'file') take(await read(os, win, vfs.get(list.value))); }); show();
    return { body: [h('h2', null, 'What to Restore'), h('div', { class: 'bk-row' }, list, btn('Browse...', async () => take(await read(os, win)))), box], ok: () => (!source ? say('Choose a backup first.') : rpicks.on.size ? true : say('Put a check beside at least one item to restore.')) };
  };
  const options = () => {
    if (v.mode === 'backup') { const d = destination(os, win, v); return { body: [h('h2', null, 'Backup Type, Destination, and Name'), h('p', null, 'Choose a place to save your backup:'), d.where, h('div', { class: 'bk-form' }, d.name), h('p', null, 'A backup on your own computer is still there if this browser\'s data is cleared. Anyone who has the file can read what is in it.')], ok: () => { try { v.name = cleanFile(v.name); } catch (e) { return say(e.message); } return true; } }; }
    const into = h('p', null), draw = () => { into.replaceChildren(...(v.where === 'original' ? [] : [h('span', null, `Restore to ${vfs.path(v.into)} `), btn('Browse...', async () => { const f = await os.files.pickFolder({ title: 'Restore files to', verb: 'OK', text: 'Select the folder to restore to.', start: v.into, owner: win }); if (f) { v.into = f; draw(); } })])); }; draw();
    return [h('h2', null, 'Where and How to Restore'), h('p', null, 'Restore files to:'), ...pick('br', WHERE, 'where', draw), into, h('p', null, 'When a file is already on the computer:'), ...pick('bq', REPLACE, 'replace')];
  };
  const last = () => { const c = chosen(); return [h('h2', null, `Completing the ${v.mode === 'backup' ? 'Backup' : 'Restore'} Wizard`), h('p', null, 'You have chosen these settings:'), h('dl', { class: 'wizard-sum' }, (v.mode === 'backup' ? [['Name', v.name], ['Contents', [...c.ids.map((id) => diskInfo(vfs)(id).name), ...(c.state ? ['Settings'] : [])].slice(0, 6).join(', ')], ['Location', v.to === 'download' ? 'Your own computer (downloads)' : vfs.path(v.to)]] : [['From', source.name], ['Made on', formatDate(source.at)], ['Restore to', v.where === 'original' ? 'Original locations' : vfs.path(v.into)], ['Existing files', REPLACE.find((r) => r[0] === v.replace)[1]]]).flatMap(([k, x]) => [h('dt', null, `${k}:`), h('dd', null, x)])), h('p', null, `To close this wizard and start the ${v.mode}, click Finish.`)]; };
  wizard(win, [start, mode, items, options, last], () => {
    if (v.mode === 'restore') { put({ replace: v.replace }); putBack(os, null, source, rpicks, { where: v.where, folder: v.into, replace: v.replace }); return; }
    const c = chosen(); try { backedUp(os, null, backUp(os, { ...v, ...c, label: `Set created ${formatDate(Date.now())}` }), c.state); } catch (e) { os.dialogs.error(e.message, NAME); }
  });
}

function advanced(win, args, os) {
  const { vfs } = os, v = fresh(), job = cfg().job, picks = new Picks(diskTree(vfs), job ? [...job.ids.filter((id) => vfs.has(id)), ...(job.state ? [STATE] : [])] : []), status = h('div', { class: 'statusbar', role: 'status' }, h('span')); let source = null, rpicks = null, where = 'original', into = 'desktop', drawCatalog = () => {};
  const say = (text) => os.dialogs.alert({ title: NAME, owner: win, icon: 'info', text });
  const sel = () => ({ ids: [...picks.on].filter((x) => x !== STATE), state: picks.on.has(STATE) });
  const tell = () => { const n = picks.on.size; status.firstChild.textContent = t?.current === 'backup' ? (n ? `${n} item${n === 1 ? '' : 's'} checked` : 'Check the box for any drive, folder or file that you want to back up.') : ''; };
  const options = () => os.dialogs.modal({ title: 'Options', owner: win, width: 440, build(d, close) {
    const c = { ...cfg() }, desc = h('p', { role: 'status' }), type = h('select', { class: 'field', id: `bk-type-${d.id}` }, TYPES.map(([id, n]) => h('option', { value: id, selected: id === v.type }, n))), draw = () => { desc.textContent = TYPES.find((x) => x[0] === type.value)[2]; }; type.addEventListener('change', draw); draw();
    const rep = REPLACE.map(([id, text]) => radio(`bo${d.id}`, id, text, c.replace === id, (x) => { c.replace = x; }));
    const o = tabs([{ id: 'type', label: 'Backup Type', build: () => h('div', { class: 'display-tab' }, h('div', { class: 'bk-form' }, h('label', { for: type.id }, 'Default Backup Type:'), type), h('fieldset', null, h('legend', null, 'Description'), desc)) }, { id: 'restore', label: 'Restore', build: () => h('div', { class: 'display-tab' }, h('p', null, 'When restoring a file that already exists on my computer:'), rep) }], { label: 'Options' });
    d.body.append(o.strip, o.panel, h('div', { class: 'button-row' }, btn('OK', () => { v.type = type.value; put({ replace: c.replace }); close(true); }), btn('Cancel', () => close(null))));
  } });
  const startBackup = async () => {
    const c = sel(); if (!c.ids.length && !c.state) { say('Nothing is selected to be backed up. Check at least one item first.'); return; }
    try { v.name = cleanFile(v.name); } catch (e) { say(e.message); return; }
    const go = await os.dialogs.modal({ title: 'Backup Job Information', owner: win, width: 400, build(d, close) {
      const id = `bk-desc-${d.id}`, label = h('input', { class: 'field', id, type: 'text', maxLength: 100, autocomplete: 'off', value: `Set created ${formatDate(Date.now())}`, 'data-autofocus': '' }), type = h('select', { class: 'field', id: `${id}-t` }, TYPES.map(([x, n]) => h('option', { value: x, selected: x === v.type }, n)));
      d.body.append(h('form', { onsubmit: (e) => { e.preventDefault(); v.type = type.value; close(label.value.trim() || 'Backup'); } }, h('div', { class: 'bk-form bk-done' }, h('label', { for: id }, 'Backup description:'), label, h('label', { for: type.id }, 'Backup Type:'), type), h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'Start Backup'), btn('Cancel', () => close(null)))));
    } });
    if (go) try { await backedUp(os, win, backUp(os, { ...v, ...c, label: go }), c.state); drawCatalog(); } catch (e) { os.dialogs.error(e.message, NAME, win); }
  };
  const addJob = async () => {
    const c = sel(); if (!c.ids.length && !c.state) { t.show('backup'); say('First check what the job should back up. Then come back to Schedule Jobs and click Add Job.'); return; }
    if (settings.get('tasks').length >= 20) { say('There is no room for another scheduled task.'); return; }
    put({ job: { ...c, type: v.type } }); let task = settings.get('tasks').find((x) => x.app === 'backup' && x.job);
    if (!task) { task = { id: `b${Date.now().toString(36)}`, name: 'Backup', app: 'backup', when: 'daily', time: '20:00', day: 0, on: true, last: 0, job: true }; settings.set('tasks', [...settings.get('tasks'), task]); }
    launch('taskprops', { task: task.id });
  };
  const welcome = () => h('div', { class: 'display-tab bk-welcome' }, h('h2', null, 'Welcome to the Backup Utility Advanced Mode'), h('p', null, 'If you prefer, you can switch to ', h('button', { type: 'button', class: 'text-link', onclick: () => { win.close(); launch('backup', { wizard: true }, { force: true }); } }, 'Wizard Mode'), ' to use simplified settings for backup or restore.'),
    [['floppy', 'Backup Wizard', 'The Backup wizard helps you create a backup of your files and settings.', () => launch('backup', { wizard: true }, { force: true })], ['restore', 'Restore Wizard', 'The Restore wizard helps you restore your data from a backup.', () => launch('backup', { wizard: true, restore: true }, { force: true })], ['transfer', 'Files and Settings Transfer Wizard', 'This moves everything at once to Windows in another browser.', () => launch('transfer')]].map(([ic, n, text, fn]) => h('div', { class: 'bk-choice' }, h('button', { type: 'button', class: 'btn', 'aria-label': n, onclick: fn }, icon(ic, 32)), h('p', null, h('b', null, n), h('br'), text))));
  const backupTab = () => { const d = destination(os, win, v), tr = pickTree('Items to back up', diskTree(vfs), [ROOT, STATE], picks, diskInfo(vfs), [ROOT, 'home'], tell); win.scope.on(vfs, 'change', tr.draw); return h('div', { class: 'display-tab bk-tab' }, h('p', null, 'Click to select the check box for any drive, folder or file that you want to back up.'), tr.el, h('div', { class: 'bk-form' }, h('span', null, 'Backup destination:'), d.where, d.name), h('div', { class: 'button-row' }, btn('Start Backup', startBackup))); };
  const restoreTab = () => {
    const list = h('div', { class: 'bk-media scroll' }), side = h('div', { class: 'bk-hold' }), into_ = h('span', null), to = h('select', { class: 'field', 'aria-label': 'Restore files to' }, WHERE.map(([id, n]) => h('option', { value: id }, n))), browse = btn('Browse...', async () => { const f = await os.files.pickFolder({ title: 'Restore files to', verb: 'OK', text: 'Select the folder to restore to.', start: into, owner: win }); if (f) { into = f; fit(); } });
    const fit = () => { browse.disabled = where === 'original'; into_.textContent = where === 'original' ? '' : vfs.path(into); }; to.addEventListener('change', () => { where = to.value; fit(); }); fit();
    const use = (s) => { if (!s) return; source = s; rpicks = new Picks(backupTree(s)); draw(); };
    const go = btn('Start Restore', async () => { if (!rpicks?.on.size) { say('Check what you want to restore first.'); return; } if (where !== 'original' && !vfs.has(into)) { say('The folder to restore to is not there any more.'); return; } await putBack(os, win, source, rpicks, { where, folder: into, replace: cfg().replace }); });
    function draw() {
      const all = found(vfs); if (source?.id && !vfs.has(source.id)) source = null;
      list.replaceChildren(...all.map((n) => h('button', { type: 'button', class: 'pane-link', 'aria-pressed': String(source?.id === n.id), title: vfs.path(n.id), onclick: async () => use(await read(os, win, vfs.get(n.id))) }, icon('backup', 16), h('span', null, n.name, h('small', null, formatDate(n.modified))))), ...(source && !source.id ? [h('div', { class: 'pane-link' }, icon('backup', 16), h('span', null, source.name, h('small', null, 'From your computer')))] : []), btn('Open a backup file...', async () => use(await read(os, win))));
      if (!source) side.replaceChildren(h('p', { class: 'empty-note' }, all.length ? 'Click a backup to see what is in it.' : 'There are no backups on this disk. Open one from your computer, or make one on the Backup tab.')); else { const b = backupTree(source); side.replaceChildren(h('p', null, `${source.label || source.name}. Made on ${formatDate(source.at)}, ${typeName(source.type)}.`), pickTree('Items to restore', b, b.roots, rpicks, fileInfo(b), ['C:\\', 'C:\\Hammad']).el); }
    }
    drawCatalog = draw; win.scope.on(vfs, 'change', draw); draw();
    return h('div', { class: 'display-tab bk-tab' }, h('p', null, 'Click a backup, and then check what you want to restore.'), h('div', { class: 'bk-split' }, list, side), h('div', { class: 'bk-form' }, h('span', null, 'Restore files to:'), h('div', { class: 'bk-row' }, to, browse), h('span'), into_), h('div', { class: 'button-row' }, go));
  };
  let month = new Date(); month = new Date(month.getFullYear(), month.getMonth(), 1);
  const jobsTab = () => {
    const el = h('div', { class: 'display-tab bk-tab' }), go = (d) => { month = new Date(month.getFullYear(), month.getMonth() + d, 1); draw(); };
    function draw() {
      const jobs = settings.get('tasks').filter((x) => x.app === 'backup' && x.job), first = new Date(month); first.setDate(1 - first.getDay()); const today = new Date().toDateString(), cells = Array.from({ length: 42 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i));
      const open = () => launch('taskprops', { task: jobs[0].id }), has = (d) => { const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(), from = Math.max(d.getTime() - 1, Date.now()); return from < next && jobs.some((x) => { const n = nextRun(x, from); return n !== null && n < next; }); };
      el.replaceChildren(h('div', { class: 'bk-month' }, btn('<', () => go(-1), { 'aria-label': 'Previous month' }), h('b', { role: 'status' }, dateText(month, { month: 'long', year: 'numeric' })), btn('>', () => go(1), { 'aria-label': 'Next month' })),
        h('table', { class: 'bk-cal' }, h('thead', null, h('tr', null, cells.slice(0, 7).map((d) => h('th', { scope: 'col' }, dateText(d, { weekday: 'short' }))))), h('tbody', null, [0, 1, 2, 3, 4, 5].map((w) => h('tr', null, cells.slice(w * 7, w * 7 + 7).map((d) => h('td', { class: `${d.getMonth() === month.getMonth() ? '' : 'off'}${d.toDateString() === today ? ' today' : ''}` }, String(d.getDate()), has(d) ? h('button', { type: 'button', 'aria-label': `Backup on ${dateText(d, { month: 'long', day: 'numeric' })}`, onclick: open }, icon('backup', 16)) : '')))))),
        h('p', null, jobs.length ? 'The job saves Backup.bkf in My Documents at its time, while this page is open. Click its picture to change when.' : 'There are no backup jobs. A job saves what is checked on the Backup tab, at a time you choose, while this page is open.'), h('div', { class: 'button-row' }, btn(jobs.length ? 'Change Job' : 'Add Job', addJob)));
    }
    win.scope.on(settings, 'tasks', draw); draw(); return el;
  };
  let t = null; t = tabs([{ id: 'welcome', label: 'Welcome', build: welcome }, { id: 'backup', label: 'Backup', build: backupTab }, { id: 'restore', label: 'Restore and Manage Media', build: restoreTab }, { id: 'jobs', label: 'Schedule Jobs', build: jobsTab }], { label: NAME, onShow: () => tell() });
  win.setMenu(() => [
    { label: '&Job', items: [{ label: '&New', action: () => { picks.on.clear(); Object.assign(v, fresh()); t.renew(); t.show('backup'); } }, { label: '&Start...', action: () => (t.current === 'restore' ? say('Click Start Restore below when you have checked what to restore.') : startBackup()) }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
    { label: '&View', items: [['welcome', '&Welcome'], ['backup', '&Backup'], ['restore', '&Restore'], ['jobs', 'Schedule &Jobs']].map(([id, label]) => ({ label, radio: t.current === id, action: () => t.show(id) })) },
    { label: '&Tools', items: [{ label: 'S&witch to Wizard Mode', action: () => { win.close(); launch('backup', { wizard: true }, { force: true }); } }, { sep: true }, { label: '&Report...', disabled: !vfs.childNamed('system', LOG), action: () => openReport(os) }, { label: '&Options...', action: options }] },
    { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'backup' }) }] },
  ]);
  win.body.append(t.strip, t.panel, status); tell();
  const take = async (id) => { const s = await read(os, win, vfs.get(id)); if (win.closed) return; if (s) { source = s; rpicks = new Picks(backupTree(s)); } t.show('restore'); drawCatalog(); };
  if (args.file && vfs.has(args.file)) take(args.file); else if (args.tab) t.show(args.tab);
}

register({
  id: 'backup', name: NAME, icon: 'backup', category: 'System', width: 600, height: 480, minWidth: 300, minHeight: 380, exts: ['bkf'], keywords: 'ntbackup save files restore bkf copy',
  open(win, args, os) {
    if (args.job) { // from Scheduled Tasks
      const j = cfg().job; win.body.append(h('p', { class: 'empty-note' }, 'Backing up...'));
      win.scope.timeout(() => { win.close(); try { if (!j) throw new Error('This job has nothing to back up. Open Backup and add it again.'); const r = backUp(os, { ...j, ids: j.ids.filter((id) => os.vfs.has(id)), to: 'documents', name: 'Backup.bkf', label: 'Scheduled backup' }); os.notify({ title: 'Backup complete', icon: 'backup', text: `${r.files} file${r.files === 1 ? '' : 's'} saved in Backup.bkf, in My Documents.` }); } catch (e) { os.notify({ title: 'Backup did not finish', icon: 'warning', text: e.message }); } }, 600);
      return;
    }
    (args.wizard || (cfg().wizard && !args.advanced && !args.file && !args.tab) ? wizardMode : advanced)(win, args, os);
  },
});
