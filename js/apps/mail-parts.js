// Outlook Express besides its main window: reading a message, Options, Layout and the boxes for folders.
import { register, launch } from '../core/registry.js';
import { h, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { sheet } from './control.js';
import { readEml } from '../core/eml.js';
import { FOLDER, TO, WELCOME, all, byId, emlOf, flagged, folders, forwardOf, moveTo, newId, printed, replyTo, setFlag, store, title } from '../core/mailbox.js';

const NAME = 'Outlook Express';
export const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 24), h('span', null, label));
export const gap = () => h('span', { class: 'tool-sep' });

/** Keeps a message as a file any mail program can open. */
export async function saveMessage(os, win, m) {
  const name = title(m).replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 60) || 'Message', r = await os.dialogs.file({ mode: 'save', title: 'Save Message As', owner: win, folder: 'documents', name: `${name}.eml`, filters: [{ label: 'Mail (*.eml)', exts: ['eml'] }, { label: 'Text Files (*.txt)', exts: ['txt'] }], defaultExt: 'eml' });
  if (r && !win.closed) try { os.vfs.write(r.parent, r.name, /\.txt$/i.test(r.name) ? printed(m) : emlOf(m)); } catch (err) { os.dialogs.error(err.message, NAME, win); }
}
export async function removeMessage(os, win, m) {
  if (m.folder !== 'trash') { moveTo(m.id, 'trash'); return true; }
  if (!(await os.dialogs.confirm({ title: NAME, owner: win, icon: 'question', text: 'Are you sure you want to permanently delete this message?' }))) return false; store(all().filter((x) => x.id !== m.id)); return true;
}

export async function nameFolder(os, win, { id, name = '' } = {}) {
  for (let value = name; ;) {
    const got = await os.dialogs.prompt({ title: id ? 'Rename Folder' : 'Create Folder', owner: win, icon: 'folder', text: 'Folder name:', value }); if (got === null || got === undefined || win.closed) return null; value = got.trim().slice(0, FOLDER); if (!value) return null;
    if (folders().some(([k, n]) => k !== id && n.toLowerCase() === value.toLowerCase())) { await os.dialogs.error(`There is already a folder named "${value}".`, NAME, win); if (win.closed) return null; continue; }
    const now = settings.get('mailBoxes'), at = id || newId('f'); settings.set('mailBoxes', id ? now.map((b) => (b.id === id ? { id, name: value } : b)) : [...now, { id: at, name: value }]); return at;
  }
}
export async function removeFolder(os, win, id, name) {
  const inside = all().filter((m) => m.folder === id).length;
  if (!(await os.dialogs.confirm({ title: NAME, owner: win, icon: 'question', text: `Are you sure you want to delete the folder "${name}"?${inside ? `\n\nIts ${inside === 1 ? 'message moves' : `${inside} messages move`} to Deleted Items.` : ''}` }))) return false;
  store(all().map((m) => (m.folder === id ? { ...m, folder: 'trash', was: id } : m))); settings.set('mailBoxes', settings.get('mailBoxes').filter((b) => b.id !== id)); return true;
}
/** Where a message should go. The Inbox is not offered, because nothing arrives on this page. */
export const chooseFolder = (os, owner, verb, from) => os.dialogs.modal({ title: verb, owner, width: 320, build(win, done) {
  const list = h('select', { class: 'field', size: 9, 'aria-label': 'Folders', 'data-autofocus': '', style: { width: '100%' } }), fill = (at) => { const l = folders().filter(([id]) => id !== 'inbox'); list.replaceChildren(...l.map(([id, name]) => h('option', { value: id }, name))); list.value = l.some(([id]) => id === at) ? at : l[0][0]; };
  const ok = () => done(list.value); fill(from); list.addEventListener('dblclick', ok);
  win.body.append(h('form', { onsubmit: (e) => { e.preventDefault(); ok(); } }, h('div', { class: 'tool-pad' }, h('p', null, 'Choose the folder to put the message in:'), list), h('div', { class: 'button-row' }, os.dialogs.button('New Folder', async () => { const id = await nameFolder(os, win); if (id) fill(id); list.focus(); }), h('button', { type: 'submit', class: 'btn' }, 'OK'), os.dialogs.button('Cancel', () => done(null)))));
} });

export const layout = (os, owner) => os.dialogs.modal({ title: 'Window Layout Properties', owner, width: 380, build(win, done) {
  const box = (k, label) => { const c = h('input', { type: 'checkbox', checked: settings.get(k), dataset: { k } }); return h('label', { class: 'check-row' }, c, ` ${label}`); }, name = `ly-${win.id}`, way = (v, label) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name, checked: settings.get('mailBeside') === v, value: String(v) }), ` ${label}`);
  const parts = h('fieldset', null, h('legend', null, 'Basic'), h('p', null, 'Outlook Express can show or hide its parts to suit you.'), h('div', { class: 'ly-boxes' }, box('mailContacts', 'Contacts'), box('mailFolders', 'Folder List'), box('mailTools', 'Toolbar'), box('mailStatus', 'Status Bar')));
  const preview = box('mailPreview', 'Show preview pane'), ways = h('fieldset', null, h('legend', null, 'Preview Pane'), h('p', null, 'Use the preview pane to read a message without opening a window for it.'), preview, h('div', { class: 'ly-ways' }, way(false, 'Below messages'), way(true, 'Beside messages'), box('mailHead', 'Show preview pane header'))), sync = () => ways.querySelectorAll('.ly-ways input').forEach((i) => { i.disabled = !preview.firstChild.checked; }); preview.addEventListener('change', sync); sync();
  parts.querySelector('input').dataset.autofocus = '';
  win.body.append(h('div', { class: 'tool-pad display-tab' }, parts, ways), h('div', { class: 'button-row' }, os.dialogs.button('OK', () => { win.body.querySelectorAll('[data-k]').forEach((c) => settings.set(c.dataset.k, c.checked)); settings.set('mailBeside', win.body.querySelector(`[name="${name}"]:checked`).value === 'true'); done(true); }), os.dialogs.button('Cancel', () => done(null))));
} });

register({
  id: 'mailopt', name: 'Outlook Express Options', icon: 'mail', category: null, width: 440, height: 430, minWidth: 300, minHeight: 330, resizable: false, sheet: true, single: true, keywords: 'signature reply read outlook',
  open(win, args) {
    const t = sheet(win, ['mailInbox', 'mailReadOn', 'mailReadAfter', 'mailQuote', 'mailSpell', 'mailSigOn', 'mailSigReplies', 'mailSig'], ({ draft, set, check }) => {
      const group = (legend, ...kids) => h('fieldset', null, h('legend', null, legend), kids);
      return [
        { id: 'general', label: 'General', build: () => h('div', { class: 'display-tab' }, group('General', check('mailInbox', 'When starting, go directly to my Inbox')), group('Sending', h('p', null, 'Send opens the message as a draft in your own email app. A copy waits in the Outbox until you say that you sent it.'))) },
        { id: 'read', label: 'Read', build: () => {
          const secs = h('input', { class: 'field', id: `mo-s-${win.id}`, type: 'number', min: 0, max: 60, value: draft.mailReadAfter }), on = check('mailReadOn', 'Mark message read after displaying it'), sync = () => { secs.disabled = !draft.mailReadOn; };
          secs.addEventListener('input', () => { const n = Number(secs.value); if (secs.value !== '' && Number.isInteger(n) && n >= 0 && n <= 60) set('mailReadAfter', n); }); secs.addEventListener('change', () => { secs.value = draft.mailReadAfter; }); on.addEventListener('change', sync); sync();
          return h('div', { class: 'display-tab' }, group('Reading Messages', on, h('div', { class: 'mo-secs' }, h('label', { for: secs.id }, 'Seconds to wait:'), secs)));
        } },
        { id: 'send', label: 'Send', build: () => h('div', { class: 'display-tab' }, group('Sending', check('mailQuote', 'Include message in reply'), check('mailSpell', 'Underline spelling mistakes while I write'))) },
        { id: 'sign', label: 'Signatures', build: () => {
          const area = h('textarea', { class: 'field', rows: 6, maxLength: 400, 'aria-label': 'Signature text' }); area.value = draft.mailSig; area.addEventListener('input', () => set('mailSig', area.value)); const reps = check('mailSigReplies', 'Also add it to Replies and Forwards'), on = check('mailSigOn', 'Add signature to all outgoing messages'), sync = () => { reps.querySelector('input').disabled = !draft.mailSigOn; }; on.addEventListener('change', sync); sync();
          return h('div', { class: 'display-tab' }, group('Signature settings', on, reps), group('Edit Signature', h('p', null, 'These lines go at the end of what you write. They stay in this browser.'), area));
        } },
      ];
    });
    if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});

register({
  id: 'mailread', name: 'Message', icon: 'mail', category: null, width: 560, height: 430, minWidth: 300, minHeight: 280, exts: ['eml'],
  open(win, args, os) {
    const node = args.file && os.vfs.get(args.file); let m = node ? readEml(node.content) : byId(args.id), id = args.id;
    const head = h('div', { class: 'ox-head' }), body = h('div', { class: 'ox-body scroll ox-text', tabIndex: 0, role: 'region', 'aria-label': 'Message', 'data-autofocus': '' }), near = (d) => { if (node) return null; const l = args.order?.().map((x) => x.id) || [], i = l.indexOf(id); return i < 0 ? null : l[i + d] || null; };
    const write = (extra) => { launch('compose', extra, { force: true }); }, reply = () => write(replyTo(m)), forward = () => write(forwardOf(m)), print = () => os.printText(title(m), printed(m)), saveAs = () => saveMessage(os, win, m), own = () => !node && m !== WELCOME;
    const remove = async () => { if (!own()) return; const next = near(1) || near(-1); if (await removeMessage(os, win, m)) { if (next && !win.closed) show(next); else win.close(); } }, turn = (d) => { const to = near(d); if (to) show(to); };
    const bPrev = tool('Previous', 'back', () => turn(-1)), bNext = tool('Next', 'go', () => turn(1)), bDel = tool('Delete', 'delete', remove);
    function show(to) { id = to; m = byId(id); paint(); body.scrollTop = 0; }
    function paint() {
      if (!m) { head.replaceChildren(); body.textContent = 'This message cannot be read. The file may be damaged.'; win.setTitle('Message'); return; }
      if (m === WELCOME) settings.set('mailRead', true);
      head.replaceChildren(...[['From:', m.from], ['Date:', m.at ? formatDate(m.at) : ''], ['To:', m === WELCOME ? '' : m.to ?? TO], ['Cc:', m.cc], ['Subject:', title(m)]].filter(([, v]) => v).map(([k, v]) => h('div', null, h('b', null, `${k} `), v))); body.textContent = m.body; win.setTitle(title(m));
      bPrev.disabled = !near(-1); bNext.disabled = !near(1); bDel.disabled = !own(); if (document.activeElement?.disabled && win.el.contains(document.activeElement)) body.focus(); // a button that is off hears no keys
    }
    if (!node) win.scope.on(settings, 'mailItems', () => { m = byId(id); if (m) paint(); else win.close(); });
    win.setMenu(() => [
      { label: '&File', items: [{ label: 'Save &As...', shortcut: 'Ctrl+S', disabled: !m, action: saveAs }, { sep: true }, { label: '&Print...', shortcut: 'Ctrl+P', icon: 'print', disabled: !m, action: print }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Copy', shortcut: 'Ctrl+C', icon: 'copy', disabled: !String(getSelection()), action: () => navigator.clipboard?.writeText(String(getSelection())).catch(() => os.dialogs.error('Your browser did not allow it.', NAME, win)) }, { label: 'Select &All', shortcut: 'Ctrl+A', action: selectAll }] },
      { label: '&View', items: [{ label: '&Previous Message', disabled: !near(-1), action: () => turn(-1) }, { label: '&Next Message', disabled: !near(1), action: () => turn(1) }] },
      { label: '&Message', items: [{ label: '&Reply to Sender', shortcut: 'Ctrl+R', disabled: !m, action: reply }, { label: '&Forward', shortcut: 'Ctrl+F', disabled: !m, action: forward }, { sep: true }, { label: '&Edit and Send Again', disabled: !own(), action: () => { write({ id }); win.close(); } }, { label: 'F&lag Message', checked: !node && flagged(m), disabled: !!node || !m, action: () => { setFlag(m, !flagged(m)); m = byId(id); } }, { sep: true }, { label: '&Delete', disabled: !own(), action: remove }] },
    ]);
    function selectAll() { const r = document.createRange(), q = getSelection(); r.selectNodeContents(body); q.removeAllRanges(); q.addRange(r); }
    win.keys({ Escape: () => win.close(), 'Mod+S': () => m && saveAs(), 'Mod+P': () => m && print(), 'Mod+R': () => m && reply(), 'Mod+F': () => m && forward(), 'Mod+A': selectAll, Delete: remove });
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Message' }, tool('Reply', 'chat', () => m && reply()), tool('Forward', 'forward', () => m && forward()), gap(), tool('Print', 'print', () => m && print()), bDel, gap(), bPrev, bNext), head, body); paint();
  },
});
