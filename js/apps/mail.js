// Outlook Express and the Address Book. This page cannot send mail: messages
// are handed to the visitor's own email app as a draft addressed to Hammad.
import { register, launch } from '../core/registry.js';
import { h, formatDate, download } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { person, links } from '../content.js';

const LIMIT = 50, BODY = 1500, SUBJECT = 150;
const FOLDERS = [['inbox', 'Inbox', 'mail'], ['outbox', 'Outbox', 'forward'], ['sent', 'Sent Items', 'success'], ['drafts', 'Drafts', 'file'], ['trash', 'Deleted Items', 'recycle']];
const PLACES = [['start', 'Outlook Express', 'mail', 0], ['local', 'Local Folders', 'folder', 1], ...FOLDERS.map((f) => [...f, 2])];
const TIPS = ['Drag the edge of a column of text to select it, then press Ctrl+C to copy it.', 'Press F3 to look for a message by any word in it.', 'Click a column heading to sort your messages by it. Click it again to turn the order around.', 'A message you closed by mistake is in Drafts if you chose Yes when asked to save it.', 'Deleted messages wait in Deleted Items until you empty it.'];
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
    let folder = settings.get('mailInbox') || args.folder ? args.folder || 'inbox' : 'start', sel = 'welcome', sort = { by: 'at', down: true }, wanted = '', reading = null;
    const tree = h('div', { class: 'ox-folders', role: 'listbox', 'aria-label': 'Folders', tabIndex: 0 }), list = h('div', { class: 'ox-list', role: 'listbox', 'aria-label': 'Messages', tabIndex: 0, 'data-autofocus': '' }), read = h('div', { class: 'ox-read scroll', tabIndex: 0, role: 'region', 'aria-label': 'Message' });
    const status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span', null, 'Working on this computer'));
    const who = (m) => (m === WELCOME ? m.from : person.name), order = (a, b) => (sort.by === 'at' ? (a.at || 0) - (b.at || 0) : sort.by === 'who' ? who(a).localeCompare(who(b)) : a.subject.localeCompare(b.subject)) * (sort.down ? -1 : 1);
    const inFolder = (f) => (f === 'inbox' ? [WELCOME] : all().filter((m) => m.folder === f).sort(order)), unread = (m) => m === WELCOME && !settings.get('mailRead');
    const current = () => inFolder(folder).find((m) => m.id === sel) || null;
    const write = (extra = {}) => launch('compose', extra, { force: true });
    const open = () => { const m = current(); if (m && m !== WELCOME) write({ id: m.id }); };
    const reply = () => { const m = current(); if (m) write({ subject: `${/^re:/i.test(m.subject) ? '' : 'Re: '}${m.subject}`.slice(0, SUBJECT) }); };
    const forward = () => { const m = current(); if (m) write({ subject: `${/^fw:/i.test(m.subject) ? '' : 'Fw: '}${m.subject}`.slice(0, SUBJECT), body: `\n\n----- Original Message -----\nFrom: ${m === WELCOME ? m.from : 'me'}\nSubject: ${m.subject}\n\n${m.body}`.slice(0, BODY) }); };
    const print = () => { const m = current(); if (m) os.printText(m.subject || '(no subject)', `${m === WELCOME ? `From: ${m.from}` : `To: ${TO}`}\n${m.at ? `Date: ${formatDate(m.at)}\n` : ''}Subject: ${m.subject || '(no subject)'}\n\n${m.body}`); };
    const sent = () => { const m = current(); if (m?.folder === 'outbox') store(all().map((x) => (x.id === m.id ? { ...x, folder: 'sent' } : x))); };
    async function find(again) {
      if (!again || !wanted) { const v = await os.dialogs.prompt({ title: 'Find Message', owner: win, icon: 'search', text: 'Look for messages with these words:', value: wanted }); if (!v?.trim() || win.closed) return; wanted = v.trim(); }
      const list_ = FOLDERS.flatMap(([f]) => inFolder(f).map((m) => ({ f, m }))), from = list_.findIndex((x) => x.f === folder && x.m.id === sel), q = wanted.toLowerCase();
      const hit = list_.map((_, i) => list_[(from + 1 + i) % list_.length]).find(({ m }) => `${who(m)} ${m.subject} ${m.body}`.toLowerCase().includes(q));
      if (!hit) { os.dialogs.alert({ title: 'Find Message', owner: win, icon: 'info', text: `No messages contain "${wanted}".` }); return; }
      folder = hit.f; sel = hit.m.id; draw(); list.focus();
    }
    async function remove() {
      const m = current(); if (!m || m === WELCOME) return;
      if (folder !== 'trash') { store(all().map((x) => (x.id === m.id ? { ...x, was: x.folder, folder: 'trash' } : x))); return; }
      if (await os.dialogs.confirm({ title: 'Outlook Express', owner: win, icon: 'question', text: 'Are you sure you want to permanently delete this message?' })) store(all().filter((x) => x.id !== m.id));
    }
    const restore = () => { const m = current(); if (m) store(all().map((x) => (x.id === m.id ? { ...x, folder: ['outbox', 'sent'].includes(x.was) ? x.was : 'drafts' } : x))); };
    async function empty() { if (await os.dialogs.confirm({ title: 'Outlook Express', owner: win, icon: 'question', text: 'Are you sure you want to permanently delete everything in Deleted Items?' })) store(all().filter((x) => x.folder !== 'trash')); }
    const bNew = tool('Create Mail', 'mail', () => write()), bReply = tool('Reply', 'chat', reply), bForward = tool('Forward', 'forward', forward), bPrint = tool('Print', 'print', print), bFind = tool('Find', 'search', () => find()), bDelete = tool('Delete', 'delete', remove), bBook = tool('Addresses', 'contact', () => launch('addresses'));
    const page = h('div', { class: 'ox-start scroll', hidden: true }), side = h('div', { class: 'ox-side' }), link = (text, ic, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, text));
    const heads = [['who', 'From'], ['subject', 'Subject'], ['at', 'Received']].map(([by, label]) => h('button', { type: 'button', dataset: { by }, onclick: () => { sort = { by, down: sort.by === by ? !sort.down : by === 'at' }; draw(); } }, label));
    function special() {
      const n = settings.get('mailRead') ? 0 : 1; page.setAttribute('role', 'region'); page.setAttribute('aria-label', folder === 'start' ? 'Outlook Express' : 'Local Folders');
      if (folder === 'local') { page.replaceChildren(h('table', { class: 'ox-table' }, h('thead', null, h('tr', null, ['Folder', 'Unread', 'Total'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, FOLDERS.map(([id, name, ic]) => h('tr', null, h('td', null, link(name, ic, () => goto(id))), h('td', null, String(id === 'inbox' ? n : 0)), h('td', null, String(inFolder(id).length))))))); return; }
      const box = h('input', { type: 'checkbox', checked: settings.get('mailInbox'), onchange: () => settings.set('mailInbox', box.checked) });
      page.replaceChildren(h('h2', null, icon('mail', 32), 'Outlook Express'), h('div', { class: 'ox-start-cols' },
        h('section', null, h('h3', null, 'E-mail'), link(n ? 'There is 1 unread message in your Inbox' : 'There are no unread messages in your Inbox', 'mail', () => goto('inbox')), link('Create a new message', 'mail', () => write()), h('h3', null, 'Contacts'), link('Open the Address Book', 'contact', () => launch('addresses')), link('Find a message', 'search', () => find())),
        h('section', null, h('h3', null, 'Tip of the day'), h('p', null, TIPS[new Date().getDate() % TIPS.length]))), h('label', { class: 'check-row' }, box, 'When Outlook Express starts, go directly to my Inbox.'));
    }
    function draw() {
      const away = folder === 'start' || folder === 'local'; page.hidden = !away; cols.hidden = list.hidden = away; read.hidden = away || !settings.get('mailPreview'); side.hidden = !settings.get('mailFolders') && !settings.get('mailContacts'); tree.hidden = side.firstChild.hidden = !settings.get('mailFolders'); people.hidden = !settings.get('mailContacts');
      const second = ['inbox', 'start', 'local'].includes(folder) ? ['From', 'Received'] : ['To', folder === 'drafts' ? 'Saved' : 'Sent']; heads.forEach((b, i) => { b.textContent = [second[0], 'Subject', second[1]][i]; b.setAttribute('aria-label', `Sort by ${b.textContent}`); b.dataset.sort = sort.by === b.dataset.by ? (sort.down ? 'down' : 'up') : ''; });
      if (away) special();
      const items = inFolder(folder); if (!items.some((m) => m.id === sel)) sel = items[0]?.id || null;
      const m = current(), title = PLACES.find((f) => f[0] === folder)[1];
      tree.replaceChildren(...PLACES.map(([id, name, ic, deep]) => { const n = deep < 2 ? 0 : id === 'inbox' ? +!settings.get('mailRead') : ['drafts', 'outbox'].includes(id) ? inFolder(id).length : 0; return h('div', { role: 'option', id: `ox${win.id}-${id}`, class: `ox-folder${n ? ' unread' : ''}`, style: `--deep:${deep}`, 'aria-selected': String(id === folder), dataset: { id } }, icon(ic, 16), h('span', null, name), n ? h('small', null, `(${n})`) : ''); }));
      tree.setAttribute('aria-activedescendant', `ox${win.id}-${folder}`);
      list.replaceChildren(...(items.length ? items.map((x) => h('div', { role: 'option', id: `ox${win.id}-${x.id}`, class: `ox-row${unread(x) ? ' unread' : ''}`, 'aria-selected': String(x.id === sel), dataset: { id: x.id } }, icon('mail', 16), h('span', null, who(x)), h('span', null, x.subject || '(no subject)'), h('span', null, x.at ? formatDate(x.at) : ''))) : [h('p', { class: 'empty-note' }, 'There are no items in this view.')]));
      if (m) list.setAttribute('aria-activedescendant', `ox${win.id}-${m.id}`); else list.removeAttribute('aria-activedescendant');
      read.replaceChildren(...(m ? [h('div', { class: 'ox-head' }, h('div', null, h('b', null, m === WELCOME ? 'From: ' : 'To: '), m === WELCOME ? m.from : TO), h('div', null, h('b', null, 'Subject: '), m.subject || '(no subject)')), h('div', { class: 'ox-body' }, m.body), m.folder === 'outbox' ? h('p', { class: 'hint' }, 'This was opened in your email app. This page cannot see whether you sent it. ', h('button', { type: 'button', class: 'btn small', onclick: sent }, 'I sent it')) : ''] : [h('p', { class: 'empty-note' }, 'There is no message selected.')]));
      bReply.disabled = folder !== 'inbox' || !m; bDelete.disabled = !m || m === WELCOME; bForward.disabled = bPrint.disabled = !m;
      if (!m || !unread(m)) reading?.(); else if (!reading && settings.get('mailPreview')) reading = win.scope.timeout(() => { reading = null; if (current() === WELCOME) settings.set('mailRead', true); }, 5000);
      if (!m || !unread(m)) reading = null;
      status.firstChild.textContent = away ? '' : `${items.length} message${items.length === 1 ? '' : 's'}, ${items.filter(unread).length} unread`; win.setTitle(folder === 'start' ? title : `${title} - Outlook Express`);
    }
    const goto = (f) => { folder = f; sel = null; draw(); };
    const pick = (el, e, fn) => { const o = e.target.closest('[role="option"]'); if (o) fn(o.dataset.id); };
    const walk = (ids, id, key) => { const i = ids.indexOf(id), to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: ids.length - 1 }[key]; return to === undefined ? undefined : ids[Math.max(0, Math.min(ids.length - 1, to))]; };
    tree.addEventListener('click', (e) => pick(tree, e, goto)); list.addEventListener('click', (e) => pick(list, e, (id) => { if (id === sel) return; sel = id; draw(); })); list.addEventListener('dblclick', open);
    tree.addEventListener('keydown', (e) => { const to = walk(PLACES.map((f) => f[0]), folder, e.key); if (to) { e.preventDefault(); goto(to); } });
    list.addEventListener('keydown', (e) => { const to = walk(inFolder(folder).map((m) => m.id), sel, e.key); if (to) { e.preventDefault(); sel = to; draw(); } else if (e.key === 'Enter') { e.preventDefault(); open(); } else if (e.key === 'Delete') { e.preventDefault(); remove(); } });
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); pick(list, e, (id) => { sel = id; draw(); os.menu(messageItems(), { x: e.clientX, y: e.clientY }, { label: 'Message' }); }); });
    const messageItems = () => { const m = current(), own = !!m && m !== WELCOME; return [{ label: '&New Message', shortcut: 'Ctrl+N', icon: 'mail', action: () => write() }, { label: '&Open', disabled: !own, action: open }, { label: '&Reply to Sender', shortcut: 'Ctrl+R', disabled: folder !== 'inbox', action: reply }, { label: '&Forward', shortcut: 'Ctrl+F', disabled: !m, action: forward }, { sep: true }, { label: '&Move to Sent Items', disabled: m?.folder !== 'outbox', action: sent }, { label: 'Re&store', disabled: folder !== 'trash' || !own, action: restore }, { label: '&Delete', shortcut: 'Del', disabled: !own, action: remove }]; };
    win.branded = true;
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Message', shortcut: 'Ctrl+N', action: () => write() }, { sep: true }, { label: '&Empty Deleted Items', disabled: !inFolder('trash').length, action: empty }, { sep: true }, { label: '&Print...', shortcut: 'Ctrl+P', icon: 'print', disabled: !current(), action: print }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Find Message...', shortcut: 'Ctrl+Shift+F', icon: 'search', action: () => find() }, { label: 'Find &Next', shortcut: 'F3', action: () => find(true) }, { sep: true }, { label: 'Mark as &Read', disabled: !current() || !unread(current()), action: () => settings.set('mailRead', true) }, { label: 'Mark as &Unread', disabled: current() !== WELCOME || unread(WELCOME), action: () => settings.set('mailRead', false) }] },
      { label: '&View', items: [...[['mailPreview', '&Preview Pane'], ['mailFolders', '&Folder List'], ['mailContacts', '&Contacts']].map(([k, label]) => ({ label, checked: settings.get(k), action: () => settings.set(k, !settings.get(k)) })), { sep: true }, { label: '&Go to Folder', items: PLACES.map(([id, name]) => ({ label: name, radio: folder === id, action: () => goto(id) })) }] },
      { label: '&Tools', items: [{ label: '&Address Book...', shortcut: 'Ctrl+Shift+B', icon: 'contact', action: () => launch('addresses') }] },
      { label: '&Message', items: messageItems() },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }, { sep: true }, { label: '&About Outlook Express', action: () => os.dialogs.alert({ title: 'Outlook Express', owner: win, text: 'Send opens a draft in your own email app. Nothing is sent from this page, and your drafts stay in this browser.' }) }] },
    ]);
    win.keys({ 'Mod+N': () => write(), 'Mod+R': () => { if (folder === 'inbox') reply(); }, 'Mod+Shift+B': () => launch('addresses'), 'Mod+F': forward, 'Mod+P': print, 'Mod+Shift+F': () => find(), F3: () => find(true) });
    for (const k of ['mailRead', 'mailPreview', 'mailFolders', 'mailContacts']) win.scope.add(settings.on(k, draw));
    win.scope.add(settings.on('mailItems', draw));
    const people = h('div', { class: 'ox-people' }, h('h3', null, 'Contacts'), h('button', { type: 'button', class: 'pane-link', title: `Write to ${person.name}`, onclick: () => write() }, icon('contact', 16), h('span', null, person.name)));
    side.append(h('h3', null, 'Folders'), tree, people); const cols = h('div', { class: 'ox-cols sortable' }, heads);
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Mail' }, bNew, gap(), bReply, bForward, gap(), bPrint, bDelete, gap(), bBook, bFind), h('div', { class: 'ox' }, side, h('div', { class: 'ox-main' }, cols, list, read, page)), status);
    draw();
  },
});

register({
  id: 'compose', name: 'New Message', icon: 'mail', category: null, width: 520, height: 420, minWidth: 300, minHeight: 300,
  open(win, args, os) {
    let saved = args.id ? all().find((m) => m.id === args.id) : null, id = saved?.id || newId(), done = false;
    const to = h('input', { class: 'field', id: `ox-to-${win.id}`, type: 'text', readOnly: true, value: TO }), subject = h('input', { class: 'field', id: `ox-su-${win.id}`, type: 'text', maxLength: SUBJECT, autocomplete: 'off', value: saved?.subject ?? args.subject ?? '', 'data-autofocus': '' }), body = h('textarea', { class: 'field ox-write', 'aria-label': 'Message', maxLength: BODY });
    body.value = saved?.body ?? args.body ?? ''; const status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span'));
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
