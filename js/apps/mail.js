// Outlook Express and the Address Book. This page cannot send mail: messages
// are handed to the visitor's own email app as a draft addressed to Hammad.
import { register, launch } from '../core/registry.js';
import { h, formatDate, download } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { person, links } from '../content.js';

const LIMIT = 50, BODY = 1500, SUBJECT = 150;
const FOLDERS = [['inbox', 'Inbox', 'mail'], ['outbox', 'Outbox', 'forward'], ['drafts', 'Drafts', 'file'], ['trash', 'Deleted Items', 'recycle']];
const TO = `${person.name} <${person.email}>`;
const WELCOME = { id: 'welcome', folder: 'inbox', from: 'Windows XP', subject: 'Welcome to Outlook Express', body: `This is the mail window on ${person.name}'s desktop.\n\nPress Create Mail to write to Hammad. When you press Send, the message opens as a draft in your own email app, and you send it from there. Nothing is sent from this page.\n\nMessages you save stay in this browser, in Drafts.` };
const all = () => settings.get('mailItems');
const store = (list) => settings.set('mailItems', list.slice(0, LIMIT));
const save = (m) => store([m, ...all().filter((x) => x.id !== m.id)]);
const newId = () => `m${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 24), h('span', null, label));
const gap = () => h('span', { class: 'tool-sep' });

export function mailLink(subject, body) {
  const q = [subject.trim() && `subject=${encodeURIComponent(subject.trim())}`, body.trim() && `body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`].filter(Boolean).join('&');
  return `mailto:${person.email}${q ? `?${q}` : ''}`;
}

register({
  id: 'mail', name: 'Outlook Express', icon: 'mail', category: 'Accessories', width: 700, height: 500, minWidth: 300, minHeight: 320, single: true, keywords: 'email inbox outlook message write contact',
  open(win, args, os) {
    let folder = 'inbox', sel = 'welcome';
    const tree = h('div', { class: 'ox-folders', role: 'listbox', 'aria-label': 'Folders', tabIndex: 0 }), list = h('div', { class: 'ox-list', role: 'listbox', 'aria-label': 'Messages', tabIndex: 0, 'data-autofocus': '' }), read = h('div', { class: 'ox-read scroll', tabIndex: 0, role: 'region', 'aria-label': 'Message' });
    const status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span', null, 'Working on this computer'));
    const inFolder = (f) => (f === 'inbox' ? [WELCOME] : all().filter((m) => m.folder === f));
    const current = () => inFolder(folder).find((m) => m.id === sel) || null;
    const write = (extra = {}) => launch('compose', extra, { force: true });
    const open = () => { const m = current(); if (m && m !== WELCOME) write({ id: m.id }); };
    const reply = () => { const m = current(); if (m) write({ subject: `${/^re:/i.test(m.subject) ? '' : 'Re: '}${m.subject}`.slice(0, SUBJECT) }); };
    async function remove() {
      const m = current(); if (!m || m === WELCOME) return;
      if (folder !== 'trash') { store(all().map((x) => (x.id === m.id ? { ...x, was: x.folder, folder: 'trash' } : x))); return; }
      if (await os.dialogs.confirm({ title: 'Outlook Express', owner: win, icon: 'question', text: 'Are you sure you want to permanently delete this message?' })) store(all().filter((x) => x.id !== m.id));
    }
    const restore = () => { const m = current(); if (m) store(all().map((x) => (x.id === m.id ? { ...x, folder: x.was === 'outbox' ? 'outbox' : 'drafts' } : x))); };
    async function empty() { if (await os.dialogs.confirm({ title: 'Outlook Express', owner: win, icon: 'question', text: 'Are you sure you want to permanently delete everything in Deleted Items?' })) store(all().filter((x) => x.folder !== 'trash')); }
    const bNew = tool('Create Mail', 'mail', () => write()), bReply = tool('Reply', 'chat', reply), bDelete = tool('Delete', 'delete', remove), bBook = tool('Addresses', 'contact', () => launch('addresses'));
    function draw() {
      const items = inFolder(folder); if (!items.some((m) => m.id === sel)) sel = items[0]?.id || null;
      const m = current(), title = FOLDERS.find((f) => f[0] === folder)[1];
      tree.replaceChildren(...FOLDERS.map(([id, name, ic]) => { const n = id === 'inbox' ? 0 : inFolder(id).length; return h('div', { role: 'option', id: `ox${win.id}-${id}`, class: 'ox-folder', 'aria-selected': String(id === folder), dataset: { id } }, icon(ic, 16), h('span', null, name), n ? h('small', null, `(${n})`) : ''); }));
      tree.setAttribute('aria-activedescendant', `ox${win.id}-${folder}`);
      list.replaceChildren(...(items.length ? items.map((x) => h('div', { role: 'option', id: `ox${win.id}-${x.id}`, class: 'ox-row', 'aria-selected': String(x.id === sel), dataset: { id: x.id } }, icon('mail', 16), h('span', null, x === WELCOME ? x.from : person.name), h('span', null, x.subject || '(no subject)'), h('span', null, x.at ? formatDate(x.at) : ''))) : [h('p', { class: 'empty-note' }, 'There are no items in this view.')]));
      if (m) list.setAttribute('aria-activedescendant', `ox${win.id}-${m.id}`); else list.removeAttribute('aria-activedescendant');
      read.replaceChildren(...(m ? [h('div', { class: 'ox-head' }, h('div', null, h('b', null, m === WELCOME ? 'From: ' : 'To: '), m === WELCOME ? m.from : TO), h('div', null, h('b', null, 'Subject: '), m.subject || '(no subject)')), h('div', { class: 'ox-body' }, m.body), m.folder === 'outbox' ? h('p', { class: 'hint' }, 'This was opened in your email app. This page cannot see whether you sent it.') : ''] : [h('p', { class: 'empty-note' }, 'There is no message selected.')]));
      bReply.disabled = folder !== 'inbox' || !m; bDelete.disabled = !m || m === WELCOME;
      status.firstChild.textContent = `${items.length} message${items.length === 1 ? '' : 's'}`; win.setTitle(`${title} - Outlook Express`);
    }
    const goto = (f) => { folder = f; sel = null; draw(); };
    const pick = (el, e, fn) => { const o = e.target.closest('[role="option"]'); if (o) fn(o.dataset.id); };
    const walk = (ids, id, key) => { const i = ids.indexOf(id), to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: ids.length - 1 }[key]; return to === undefined ? undefined : ids[Math.max(0, Math.min(ids.length - 1, to))]; };
    tree.addEventListener('click', (e) => pick(tree, e, goto)); list.addEventListener('click', (e) => pick(list, e, (id) => { if (id === sel) return; sel = id; draw(); })); list.addEventListener('dblclick', open);
    tree.addEventListener('keydown', (e) => { const to = walk(FOLDERS.map((f) => f[0]), folder, e.key); if (to) { e.preventDefault(); goto(to); } });
    list.addEventListener('keydown', (e) => { const to = walk(inFolder(folder).map((m) => m.id), sel, e.key); if (to) { e.preventDefault(); sel = to; draw(); } else if (e.key === 'Enter') { e.preventDefault(); open(); } else if (e.key === 'Delete') { e.preventDefault(); remove(); } });
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); pick(list, e, (id) => { sel = id; draw(); os.menu(messageItems(), { x: e.clientX, y: e.clientY }, { label: 'Message' }); }); });
    const messageItems = () => { const m = current(), own = !!m && m !== WELCOME; return [{ label: '&New Message', shortcut: 'Ctrl+N', icon: 'mail', action: () => write() }, { label: '&Open', disabled: !own, action: open }, { label: '&Reply to Sender', shortcut: 'Ctrl+R', disabled: folder !== 'inbox', action: reply }, { sep: true }, { label: 'Re&store', disabled: folder !== 'trash' || !own, action: restore }, { label: '&Delete', shortcut: 'Del', disabled: !own, action: remove }]; };
    win.branded = true;
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Message', shortcut: 'Ctrl+N', action: () => write() }, { sep: true }, { label: '&Empty Deleted Items', disabled: !inFolder('trash').length, action: empty }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&View', items: FOLDERS.map(([id, name]) => ({ label: name, radio: folder === id, action: () => goto(id) })) },
      { label: '&Tools', items: [{ label: '&Address Book...', shortcut: 'Ctrl+Shift+B', icon: 'contact', action: () => launch('addresses') }] },
      { label: '&Message', items: messageItems() },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }, { sep: true }, { label: '&About Outlook Express', action: () => os.dialogs.alert({ title: 'Outlook Express', owner: win, text: 'Send opens a draft in your own email app. Nothing is sent from this page, and your drafts stay in this browser.' }) }] },
    ]);
    win.keys({ 'Mod+N': () => write(), 'Mod+R': () => { if (folder === 'inbox') reply(); }, 'Mod+Shift+B': () => launch('addresses') });
    win.scope.add(settings.on('mailItems', draw));
    const people = h('div', { class: 'ox-people' }, h('h3', null, 'Contacts'), h('button', { type: 'button', class: 'pane-link', title: `Write to ${person.name}`, onclick: () => write() }, icon('contact', 16), h('span', null, person.name)));
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Mail' }, bNew, bReply, gap(), bDelete, gap(), bBook), h('div', { class: 'ox' }, h('div', { class: 'ox-side' }, h('h3', null, 'Folders'), tree, people), h('div', { class: 'ox-main' }, h('div', { class: 'ox-cols', 'aria-hidden': 'true' }, h('span', null, 'Person'), h('span', null, 'Subject'), h('span', null, 'Date')), list, read)), status);
    draw();
  },
});

register({
  id: 'compose', name: 'New Message', icon: 'mail', category: null, width: 520, height: 420, minWidth: 300, minHeight: 300,
  open(win, args, os) {
    let saved = args.id ? all().find((m) => m.id === args.id) : null, id = saved?.id || newId(), done = false;
    const to = h('input', { class: 'field', id: `ox-to-${win.id}`, type: 'text', readOnly: true, value: TO }), subject = h('input', { class: 'field', id: `ox-su-${win.id}`, type: 'text', maxLength: SUBJECT, autocomplete: 'off', value: saved?.subject ?? args.subject ?? '', 'data-autofocus': '' }), body = h('textarea', { class: 'field ox-write', 'aria-label': 'Message', maxLength: BODY });
    body.value = saved?.body ?? ''; const status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span'));
    let base = [subject.value, body.value]; const dirty = () => !done && (subject.value !== base[0] || body.value !== base[1]);
    const sync = () => { win.setTitle(subject.value.trim() || 'New Message'); status.lastChild.textContent = `${body.value.length} of ${BODY} characters`; };
    const item = (folder) => ({ id, folder, subject: subject.value.trim(), body: body.value, at: Date.now() });
    function keep() { save(item('drafts')); base = [subject.value, body.value]; status.firstChild.textContent = 'Saved in Drafts'; return true; }
    function send() {
      if (!subject.value.trim() && !body.value.trim()) { status.firstChild.textContent = 'Write something first.'; body.focus(); return; }
      h('a', { href: mailLink(subject.value, body.value) }).click();
      save(item('outbox')); done = true;
      os.notify({ title: 'Opening your email app', icon: 'mail', text: `Send it from there. If nothing opens, write to ${person.email}.` }); win.close();
    }
    subject.addEventListener('input', sync); body.addEventListener('input', sync);
    win.unsaved = dirty;
    win.beforeClose = async () => {
      if (!dirty()) return true;
      const a = await os.dialogs.confirm({ title: 'Outlook Express', owner: win, icon: 'question', text: 'Do you want to save changes to this message?', buttons: [{ label: '&Yes', value: 'yes' }, { label: '&No', value: 'no' }, { label: 'Cancel', value: null }] });
      return a === 'yes' ? keep() : a === 'no';
    };
    const run = (cmd) => { body.focus(); document.execCommand(cmd); };
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Send Message', shortcut: 'Alt+S', icon: 'mail', action: send }, { label: 'Sa&ve', shortcut: 'Ctrl+S', icon: 'save', action: keep }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', action: () => run('undo') }, { sep: true }, { label: 'Select &All', shortcut: 'Ctrl+A', action: () => { body.focus(); body.select(); } }] },
      { label: '&Tools', items: [{ label: '&Address Book...', icon: 'contact', action: () => launch('addresses') }] },
    ]);
    win.keys({ 'Alt+S': send, 'Mod+Enter': send, 'Mod+S': keep });
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Message' }, tool('Send', 'mail', send), tool('Save', 'save', keep), gap(), tool('Addresses', 'contact', () => launch('addresses'))),
      h('div', { class: 'ox-fields' }, h('label', { for: to.id }, 'To:'), to, h('label', { for: subject.id }, 'Subject:'), subject), body, status);
    status.firstChild.textContent = 'Send opens this as a draft in your own email app.'; sync();
  },
});

const vcard = () => ['BEGIN:VCARD', 'VERSION:3.0', `FN:${person.name}`, `N:${person.name.split(' ').slice(1).join(' ')};${person.name.split(' ')[0]};;;`, `TITLE:${person.title}`, `ORG:${person.company}`, `EMAIL;TYPE=INTERNET:${person.email}`, ...links.filter((l) => l.id !== 'email').map((l) => `URL:${l.url}`), 'END:VCARD', ''].join('\r\n');
register({
  id: 'addresses', name: 'Address Book', icon: 'contact', category: 'Accessories', width: 460, height: 340, minWidth: 300, minHeight: 300, single: true, keywords: 'contacts people vcard email linkedin github',
  open(win, args, os) {
    const write = () => launch('compose', {}, { force: true }), card = () => download(`${person.name}.vcf`, new Blob([vcard()], { type: 'text/vcard' }));
    const copy = async () => { try { await navigator.clipboard.writeText(person.email); os.notify({ title: 'Copied', icon: 'success', text: 'The email address is on the clipboard.', ms: 4000 }); } catch { os.dialogs.prompt({ title: 'Copy the email address', owner: win, text: 'Press Ctrl+C or Command+C to copy:', value: person.email }); } };
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Send Mail', icon: 'mail', action: write }, { label: 'Save as business &card (.vcf)', icon: 'save', action: card }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Copy email address', icon: 'copy', shortcut: 'Ctrl+C', action: copy }] },
      { label: '&Tools', items: [{ label: '&Outlook Express', icon: 'mail', action: () => launch('mail') }] },
    ]);
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Address Book' }, tool('Send Mail', 'mail', write), tool('Copy', 'copy', copy), tool('Save card', 'save', card)),
      h('div', { class: 'ox-card scroll' }, icon('about', 48), h('div', null, h('h2', null, person.name), h('p', null, `${person.title}, ${person.company}`), h('dl', null, links.flatMap((l) => [h('dt', null, l.label), h('dd', null, l.id === 'email' ? h('button', { type: 'button', class: 'text-link', onclick: write }, l.text) : h('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.text))])))),
      h('div', { class: 'statusbar', role: 'status' }, h('span', null, '1 item')));
  },
});
