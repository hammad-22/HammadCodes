// Outlook Express. This page cannot send mail: messages are handed to the
// visitor's own email app as a draft, addressed to Hammad unless they say otherwise.
import { register, launch } from '../core/registry.js';
import { h, svg, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { person } from '../content.js';
import { BODY, SUBJECT, TO, WELCOME, WHO, all, flagged, folders, forwardOf, isOwn, moveTo, newId, printed, replyTo, save, setFlag, store, title as titleOf } from '../core/mailbox.js';
import { chooseFolder, gap, layout, nameFolder, removeFolder, removeMessage, saveMessage, tool } from './mail-parts.js';
import { nameOf, resolve, written } from '../core/contacts.js';
import { choosePeople, everyone } from './addresses.js';

const placesNow = () => [['start', 'Outlook Express', 'mail', 0], ['local', 'Local Folders', 'folder', 1], ...folders().map((f) => [...f, 2])];
const flagSign = () => svg('<svg viewBox="0 0 12 14" width="11" height="13" aria-hidden="true"><path d="M2 1v12" stroke="currentColor" stroke-width="1.500"/><path d="M3 2h7L8 4.500 10 7H3z" fill="#d8301a" stroke="#8d1408" stroke-width=".7"/></svg>');
const TIPS = ['Drag the edge of a column of text to select it, then press Ctrl+C to copy it.', 'Press F3 to look for a message by any word in it.', 'Click a column heading to sort your messages by it. Click it again to turn the order around.', 'A message you closed by mistake is in Drafts if you chose Yes when asked to save it.', 'Deleted messages wait in Deleted Items until you empty it.'];
export function mailLink(subject, body, to = [person.email], cc = []) {
  const mail = (list) => list.map((e) => encodeURIComponent(e).replace('%40', '@')).join(',');
  const q = [cc.length && `cc=${mail(cc)}`, subject.trim() && `subject=${encodeURIComponent(subject.trim())}`, body.trim() && `body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`].filter(Boolean).join('&');
  return `mailto:${mail(to)}${q ? `?${q}` : ''}`;
}

register({
  id: 'mail', name: 'Outlook Express', icon: 'mail', category: 'Accessories', width: 700, height: 500, minWidth: 300, minHeight: 320, single: true, keywords: 'email inbox outlook message write contact',
  open(win, args, os) {
    let folder = settings.get('mailInbox') || args.folder ? args.folder || 'inbox' : 'start', sel = 'welcome', sort = { by: 'at', down: true }, wanted = '', reading = null;
    const tree = h('div', { class: 'ox-folders', role: 'listbox', 'aria-label': 'Folders', tabIndex: 0 }), list = h('div', { class: 'ox-list mail', role: 'listbox', 'aria-label': 'Messages', tabIndex: 0, 'data-autofocus': '' }), read = h('div', { class: 'ox-read scroll', tabIndex: 0, role: 'region', 'aria-label': 'Message' });
    const status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span', null, 'Working on this computer'));
    const who = (m) => (m.from ? m.from : (m.to ?? TO).split(/[;,]/).map((x) => x.replace(/<.*>/, '').trim() || x.trim()).filter(Boolean).join('; ')), order = (a, b) => (sort.by === 'flag' ? flagged(a) - flagged(b) || (a.at || 0) - (b.at || 0) : sort.by === 'at' ? (a.at || 0) - (b.at || 0) : sort.by === 'who' ? who(a).localeCompare(who(b)) : a.subject.localeCompare(b.subject)) * (sort.down ? -1 : 1);
    const inFolder = (f) => (f === 'inbox' ? [WELCOME] : all().filter((m) => m.folder === f).sort(order)), unread = (m) => m === WELCOME && !settings.get('mailRead');
    const current = () => inFolder(folder).find((m) => m.id === sel) || null;
    const write = (extra = {}) => launch('compose', extra, { force: true });
    const open = () => { const m = current(); if (!m) return; if (m.folder === 'drafts') write({ id: m.id }); else launch('mailread', { id: m.id, order: () => inFolder(m.folder) }, { force: true }); };
    const reply = () => { const m = current(); if (m) write(replyTo(m)); }, forward = () => { const m = current(); if (m) write(forwardOf(m)); }, print = () => { const m = current(); if (m) os.printText(titleOf(m), printed(m)); };
    const flag = (m = current()) => { if (m) setFlag(m, !flagged(m)); }, box = () => settings.get('mailBoxes').find((b) => b.id === folder);
    const newFolder = async () => { const id = await nameFolder(os, win); if (id && !win.closed) goto(id); }, renameBox = () => { const b = box(); if (b) nameFolder(os, win, b); }, removeBox = async () => { const b = box(); if (b && await removeFolder(os, win, b.id, b.name) && !win.closed) goto('local'); };
    /** Moves the message, or puts a second one in the other folder. */
    async function put(copy) { const m = current(); if (!m || (m === WELCOME && !copy)) return; const to = await chooseFolder(os, win, copy ? 'Copy' : 'Move', folder); if (!to || win.closed) return; if (!copy) { moveTo(m.id, to); return; } if (all().length >= 50) { os.dialogs.error('Outlook Express is full. Delete some messages first.', 'Outlook Express', win); return; } save({ to: TO, at: Date.now(), ...m, id: newId(), folder: to, body: m.body.slice(0, BODY) }); }
    const sent = () => { const m = current(); if (m?.folder === 'outbox') store(all().map((x) => (x.id === m.id ? { ...x, folder: 'sent' } : x))); };
    async function find(again) {
      if (!again || !wanted) { const v = await os.dialogs.prompt({ title: 'Find Message', owner: win, icon: 'search', text: 'Look for messages with these words:', value: wanted }); if (!v?.trim() || win.closed) return; wanted = v.trim(); }
      const list_ = folders().flatMap(([f]) => inFolder(f).map((m) => ({ f, m }))), from = list_.findIndex((x) => x.f === folder && x.m.id === sel), q = wanted.toLowerCase();
      const hit = list_.map((_, i) => list_[(from + 1 + i) % list_.length]).find(({ m }) => `${who(m)} ${m.subject} ${m.body}`.toLowerCase().includes(q));
      if (!hit) { os.dialogs.alert({ title: 'Find Message', owner: win, icon: 'info', text: `No messages contain "${wanted}".` }); return; }
      folder = hit.f; sel = hit.m.id; draw(); list.focus();
    }
    const remove = async () => { const m = current(); if (m && m !== WELCOME) await removeMessage(os, win, m); };
    const restore = () => { const m = current(); if (m) store(all().map((x) => (x.id === m.id ? { ...x, folder: ['outbox', 'sent'].includes(x.was) || isOwn(x.was) ? x.was : 'drafts' } : x))); };
    async function empty() { if (await os.dialogs.confirm({ title: 'Outlook Express', owner: win, icon: 'question', text: 'Are you sure you want to permanently delete everything in Deleted Items?' })) store(all().filter((x) => x.folder !== 'trash')); }
    const bNew = tool('Create Mail', 'mail', () => write()), bReply = tool('Reply', 'chat', reply), bForward = tool('Forward', 'forward', forward), bPrint = tool('Print', 'print', print), bFind = tool('Find', 'search', () => find()), bDelete = tool('Delete', 'delete', remove), bBook = tool('Addresses', 'contact', () => launch('addresses'));
    const page = h('div', { class: 'ox-start scroll', hidden: true }), side = h('div', { class: 'ox-side' }), link = (text, ic, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, text));
    const heads = [['who', 'From'], ['subject', 'Subject'], ['at', 'Received']].map(([by, label]) => h('button', { type: 'button', dataset: { by }, onclick: () => { sort = { by, down: sort.by === by ? !sort.down : by === 'at' || by === 'flag' }; draw(); } }, label));
    const flagHead = h('button', { type: 'button', class: 'ox-flag-head', dataset: { by: 'flag' }, 'aria-label': 'Sort by Flag', title: 'Sort by flag', onclick: () => { sort = { by: 'flag', down: sort.by === 'flag' ? !sort.down : true }; draw(); } }, flagSign());
    function special() {
      const n = settings.get('mailRead') ? 0 : 1; page.setAttribute('role', 'region'); page.setAttribute('aria-label', folder === 'start' ? 'Outlook Express' : 'Local Folders');
      if (folder === 'local') { page.replaceChildren(h('table', { class: 'ox-table' }, h('thead', null, h('tr', null, ['Folder', 'Unread', 'Total'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, folders().map(([id, name, ic]) => h('tr', null, h('td', null, link(name, ic, () => goto(id))), h('td', null, String(id === 'inbox' ? n : 0)), h('td', null, String(inFolder(id).length))))))); return; }
      const box = h('input', { type: 'checkbox', checked: settings.get('mailInbox'), onchange: () => settings.set('mailInbox', box.checked) });
      page.replaceChildren(h('h2', null, icon('mail', 32), 'Outlook Express'), h('div', { class: 'ox-start-cols' },
        h('section', null, h('h3', null, 'E-mail'), link(n ? 'There is 1 unread message in your Inbox' : 'There are no unread messages in your Inbox', 'mail', () => goto('inbox')), link('Create a new message', 'mail', () => write()), h('h3', null, 'Contacts'), link('Open the Address Book', 'contact', () => launch('addresses')), link('Find a message', 'search', () => find())),
        h('section', null, h('h3', null, 'Tip of the day'), h('p', null, TIPS[new Date().getDate() % TIPS.length]))), h('label', { class: 'check-row' }, box, 'When Outlook Express starts, go directly to my Inbox.'));
    }
    function draw() {
      if (!placesNow().some((p) => p[0] === folder)) folder = 'local';
      flagHead.dataset.sort = sort.by === 'flag' ? (sort.down ? 'down' : 'up') : ''; bar.hidden = !settings.get('mailTools'); status.hidden = !settings.get('mailStatus'); mainBox.classList.toggle('beside', settings.get('mailBeside') && settings.get('mailPreview') && !['start', 'local'].includes(folder));
      const away = folder === 'start' || folder === 'local'; page.hidden = !away; cols.hidden = list.hidden = away; read.hidden = away || !settings.get('mailPreview'); side.hidden = !settings.get('mailFolders') && !settings.get('mailContacts'); tree.hidden = side.firstChild.hidden = !settings.get('mailFolders'); people.hidden = !settings.get('mailContacts');
      const second = ['inbox', 'start', 'local'].includes(folder) ? ['From', 'Received'] : ['To', folder === 'drafts' ? 'Saved' : 'Sent']; heads.forEach((b, i) => { b.textContent = [second[0], 'Subject', second[1]][i]; b.setAttribute('aria-label', `Sort by ${b.textContent}`); b.dataset.sort = sort.by === b.dataset.by ? (sort.down ? 'down' : 'up') : ''; });
      if (away) special();
      const items = inFolder(folder); if (!items.some((m) => m.id === sel)) sel = items[0]?.id || null;
      const m = current(), title = placesNow().find((f) => f[0] === folder)[1];
      tree.replaceChildren(...placesNow().map(([id, name, ic, deep]) => { const n = deep < 2 ? 0 : id === 'inbox' ? +!settings.get('mailRead') : ['drafts', 'outbox'].includes(id) ? inFolder(id).length : 0; return h('div', { role: 'option', id: `ox${win.id}-${id}`, class: `ox-folder${n ? ' unread' : ''}`, style: `--deep:${deep}`, 'aria-selected': String(id === folder), dataset: { id } }, icon(ic, 16), h('span', null, name), n ? h('small', null, `(${n})`) : ''); }));
      tree.setAttribute('aria-activedescendant', `ox${win.id}-${folder}`);
      list.replaceChildren(...(items.length ? items.map((x) => h('div', { role: 'option', id: `ox${win.id}-${x.id}`, class: `ox-row${unread(x) ? ' unread' : ''}`, 'aria-selected': String(x.id === sel), draggable: x === WELCOME ? null : 'true', dataset: { id: x.id } }, h('span', { class: `ox-flag${flagged(x) ? ' on' : ''}`, title: flagged(x) ? 'Flagged' : 'Click to flag' }, flagSign(), flagged(x) ? h('span', { class: 'visually-hidden' }, 'Flagged') : null), icon('mail', 16), h('span', null, who(x)), h('span', null, x.subject || '(no subject)'), h('span', null, x.at ? formatDate(x.at) : ''))) : [h('p', { class: 'empty-note' }, 'There are no items in this view.')]));
      if (m) list.setAttribute('aria-activedescendant', `ox${win.id}-${m.id}`); else list.removeAttribute('aria-activedescendant');
      read.replaceChildren(...(m ? [settings.get('mailHead') ? h('div', { class: 'ox-head' }, h('div', null, h('b', null, m.from ? 'From: ' : 'To: '), m.from || (m.to ?? TO)), m.cc ? h('div', null, h('b', null, 'Cc: '), m.cc) : '', h('div', null, h('b', null, 'Subject: '), m.subject || '(no subject)')) : '', h('div', { class: 'ox-body' }, m.body), m.folder === 'outbox' ? h('p', { class: 'hint' }, 'This was opened in your email app. This page cannot see whether you sent it. ', h('button', { type: 'button', class: 'btn small', onclick: sent }, 'I sent it')) : ''] : [h('p', { class: 'empty-note' }, 'There is no message selected.')]));
      bReply.disabled = folder === 'drafts' || !m; bDelete.disabled = !m || m === WELCOME; bForward.disabled = bPrint.disabled = !m;
      if (!m || !unread(m)) reading?.(); else if (!reading && settings.get('mailPreview') && settings.get('mailReadOn')) reading = win.scope.timeout(() => { reading = null; if (current() === WELCOME) settings.set('mailRead', true); }, settings.get('mailReadAfter') * 1000);
      if (!m || !unread(m)) reading = null;
      status.firstChild.textContent = away ? '' : `${items.length} message${items.length === 1 ? '' : 's'}, ${items.filter(unread).length} unread`; win.setTitle(folder === 'start' ? title : `${title} - Outlook Express`);
    }
    const goto = (f) => { folder = f; sel = null; draw(); };
    const pick = (el, e, fn) => { const o = e.target.closest('[role="option"]'); if (o) fn(o.dataset.id); };
    const walk = (ids, id, key) => { const i = ids.indexOf(id), to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: ids.length - 1 }[key]; return to === undefined ? undefined : ids[Math.max(0, Math.min(ids.length - 1, to))]; };
    tree.addEventListener('click', (e) => pick(tree, e, goto)); list.addEventListener('click', (e) => pick(list, e, (id) => { if (e.target.closest('.ox-flag')) { sel = id; flag(); draw(); return; } if (id === sel) return; sel = id; draw(); })); list.addEventListener('dblclick', open);
    tree.addEventListener('keydown', (e) => { const to = walk(placesNow().map((f) => f[0]), folder, e.key); if (to) { e.preventDefault(); goto(to); } });
    list.addEventListener('keydown', (e) => { const to = walk(inFolder(folder).map((m) => m.id), sel, e.key); if (to) { e.preventDefault(); sel = to; draw(); } else if (e.key === 'Enter') { e.preventDefault(); open(); } else if (e.key === 'Delete') { e.preventDefault(); remove(); } });
    // A message can be dragged onto a folder. Nothing goes into the Inbox, because nothing arrives here.
    list.addEventListener('dragstart', (e) => { const o = e.target.closest?.('[data-id]'); if (!o) return; dragging = o.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', titleOf(all().find((m) => m.id === dragging) || WELCOME)); }); list.addEventListener('dragend', () => { dragging = null; over(null); });
    let dragging = null; const over = (el) => tree.querySelectorAll('.over').forEach((x) => x !== el && x.classList.remove('over')) || el?.classList.add('over'), target = (e) => { const o = dragging && e.target.closest?.('[data-id]'); return o && !['start', 'local', 'inbox'].includes(o.dataset.id) ? o : null; };
    tree.addEventListener('dragover', (e) => { if (!dragging) return; e.stopPropagation(); const o = target(e); over(o); if (o) e.preventDefault(); }); tree.addEventListener('drop', (e) => { const o = target(e); if (!o) return; e.preventDefault(); e.stopPropagation(); const id = dragging; dragging = null; moveTo(id, o.dataset.id); });
    const folderItems = () => [{ label: '&New...', action: newFolder }, { label: '&Rename...', disabled: !box(), action: renameBox }, { label: '&Delete', disabled: !box(), action: removeBox }];
    tree.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); pick(tree, e, (id) => { goto(id); os.menu([...folderItems(), { sep: true }, { label: '&Empty Deleted Items', disabled: folder !== 'trash' || !inFolder('trash').length, action: empty }], { x: e.clientX, y: e.clientY }, { label: 'Folder' }); }); });
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); pick(list, e, (id) => { sel = id; draw(); os.menu(messageItems(), { x: e.clientX, y: e.clientY }, { label: 'Message' }); }); });
    const messageItems = () => { const m = current(), own = !!m && m !== WELCOME; return [{ label: '&New Message', shortcut: 'Ctrl+N', icon: 'mail', action: () => write() }, { label: '&Open', shortcut: 'Enter', disabled: !m, action: open }, { label: '&Reply to Sender', shortcut: 'Ctrl+R', disabled: !m || folder === 'drafts', action: reply }, { label: '&Forward', shortcut: 'Ctrl+F', disabled: !m, action: forward }, { sep: true }, { label: 'Mo&ve to Folder...', shortcut: 'Ctrl+Shift+V', disabled: !own, action: () => put(false) }, { label: '&Copy to Folder...', disabled: !m, action: () => put(true) }, { label: 'F&lag Message', checked: !!m && flagged(m), disabled: !m, action: () => flag() }, { sep: true }, { label: '&Move to Sent Items', disabled: m?.folder !== 'outbox', action: sent }, { label: 'Re&store', disabled: folder !== 'trash' || !own, action: restore }, { label: '&Delete', shortcut: 'Del', disabled: !own, action: remove }]; };
    win.branded = true;
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Message', shortcut: 'Ctrl+N', action: () => write() }, { label: 'Save &As...', disabled: !current(), action: () => saveMessage(os, win, current()) }, { sep: true }, { label: '&Folder', items: folderItems() }, { label: '&Empty Deleted Items', disabled: !inFolder('trash').length, action: empty }, { sep: true }, { label: '&Print...', shortcut: 'Ctrl+P', icon: 'print', disabled: !current(), action: print }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Find Message...', shortcut: 'Ctrl+Shift+F', icon: 'search', action: () => find() }, { label: 'Find &Next', shortcut: 'F3', action: () => find(true) }, { sep: true }, { label: 'Mark as &Read', disabled: !current() || !unread(current()), action: () => settings.set('mailRead', true) }, { label: 'Mark as &Unread', disabled: current() !== WELCOME || unread(WELCOME), action: () => settings.set('mailRead', false) }] },
      { label: '&View', items: [...[['mailPreview', '&Preview Pane'], ['mailFolders', '&Folder List'], ['mailContacts', '&Contacts']].map(([k, label]) => ({ label, checked: settings.get(k), action: () => settings.set(k, !settings.get(k)) })), { sep: true }, { label: '&Layout...', action: () => layout(os, win) }, { sep: true }, { label: '&Sort By', items: [...[['flag', '&Flag'], ['who', '&From or To'], ['subject', '&Subject'], ['at', '&Received']].map(([by, label]) => ({ label, radio: sort.by === by, action: () => { sort = { ...sort, by }; draw(); } })), { sep: true }, ...[[false, 'Sort &Ascending'], [true, 'Sort &Descending']].map(([down, label]) => ({ label, radio: sort.down === down, action: () => { sort = { ...sort, down }; draw(); } }))] }, { label: '&Go to Folder', items: placesNow().map(([id, name]) => ({ label: name, radio: folder === id, action: () => goto(id) })) }] },
      { label: '&Tools', items: [{ label: '&Address Book...', shortcut: 'Ctrl+Shift+B', icon: 'contact', action: () => launch('addresses') }, { sep: true }, { label: '&Options...', action: () => launch('mailopt') }] },
      { label: '&Message', items: messageItems() },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }, { sep: true }, { label: '&About Outlook Express', action: () => os.dialogs.alert({ title: 'Outlook Express', owner: win, text: 'Send opens a draft in your own email app. Nothing is sent from this page, and your drafts stay in this browser.' }) }] },
    ]);
    win.keys({ 'Mod+N': () => write(), 'Mod+R': () => { if (folder !== 'drafts') reply(); }, 'Mod+Shift+B': () => launch('addresses'), 'Mod+F': forward, 'Mod+P': print, 'Mod+Shift+F': () => find(), 'Mod+Shift+V': () => put(false), F3: () => find(true) });
    for (const k of ['mailBoxes', 'mailFlag', 'mailBeside', 'mailHead', 'mailTools', 'mailStatus', 'mailRead', 'mailPreview', 'mailFolders', 'mailContacts']) win.scope.add(settings.on(k, draw));
    win.scope.add(settings.on('mailItems', draw));
    const people = h('div', { class: 'ox-people' }), contacts = () => people.replaceChildren(h('h3', null, 'Contacts'), ...everyone().sort((a, b) => nameOf(a).localeCompare(nameOf(b))).map((c) => h('button', { type: 'button', class: 'pane-link', title: `Write to ${nameOf(c)}`, onclick: () => write({ to: written(c) }) }, icon(c.group ? 'people' : 'contact', 16), h('span', null, nameOf(c))))); contacts(); win.scope.on(settings, 'contacts', contacts);
    side.append(h('h3', null, 'Folders'), tree, people); const cols = h('div', { class: 'ox-cols sortable mail' }, flagHead, heads), mainBox = h('div', { class: 'ox-main' }, cols, list, read, page), bar = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Mail' }, bNew, gap(), bReply, bForward, gap(), bPrint, bDelete, gap(), bBook, bFind);
    win.body.append(bar, h('div', { class: 'ox' }, side, mainBox), status);
    draw();
  },
});

register({
  id: 'compose', name: 'New Message', icon: 'mail', category: null, width: 520, height: 420, minWidth: 300, minHeight: 300,
  open(win, args, os) {
    let saved = args.id ? all().find((m) => m.id === args.id) : null, id = saved?.id || newId(), done = false;
    const line = (id, value) => h('input', { class: 'field', id: `ox-${id}-${win.id}`, type: 'text', maxLength: WHO, autocomplete: 'off', value, 'aria-label': id === 'to' ? 'To:' : 'Cc:' }), to = line('to', saved?.to ?? args.to ?? TO), cc = line('cc', saved?.cc ?? args.cc ?? ''), subject = h('input', { class: 'field', id: `ox-su-${win.id}`, type: 'text', maxLength: SUBJECT, autocomplete: 'off', value: saved?.subject ?? args.subject ?? '', 'data-autofocus': '' }), body = h('textarea', { class: 'field ox-write', 'aria-label': 'Message', maxLength: BODY });
    const sign = !saved && settings.get('mailSigOn') && settings.get('mailSig').trim() && (!args.answer || settings.get('mailSigReplies')) ? `\n\n-- \n${settings.get('mailSig').trimEnd()}` : ''; body.spellcheck = settings.get('mailSpell');
    body.value = saved?.body ?? `${sign}${args.body ?? ''}`.slice(0, BODY); const blank = args.answer ? null : body.value; const status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span'));
    const values = () => [subject, body, to, cc].map((x) => x.value).join('\0'); let base = values(); const dirty = () => !done && values() !== base;
    const sync = () => { win.setTitle(subject.value.trim() || 'New Message'); status.lastChild.textContent = `${body.value.length} of ${BODY} characters`; };
    const item = (folder) => ({ id, folder, to: to.value.trim(), ...(cc.value.trim() && { cc: cc.value.trim() }), subject: subject.value.trim(), body: body.value, at: Date.now() });
    function keep() { save(item(isOwn(saved?.folder) ? saved.folder : 'drafts')); base = values(); status.firstChild.textContent = 'Saved in Drafts'; return true; }
    function send() {
      if (!subject.value.trim() && (!body.value.trim() || body.value === blank)) { status.firstChild.textContent = 'Write something first.'; body.focus(); return; }
      const list = everyone(), a = resolve(to.value, list), b = resolve(cc.value, list), lost = [...a.unknown, ...b.unknown];
      if (lost.length) { os.dialogs.alert({ title: 'Check Names', owner: win, icon: 'warning', text: `There is no e-mail address for "${lost[0]}" in the Address Book. Choose someone else, or type the whole address.` }); return; }
      if (!a.emails.length) { status.firstChild.textContent = 'Say who it is for first.'; to.focus(); return; }
      h('a', { href: mailLink(subject.value, body.value, a.emails, b.emails) }).click();
      save(item('outbox')); done = true;
      os.notify({ title: 'Opening your email app', icon: 'mail', text: `Send it from there. If nothing opens, write to ${a.emails[0]}.` }); win.close();
    }
    subject.addEventListener('input', sync); body.addEventListener('input', sync);
    win.unsaved = dirty;
    win.beforeClose = async () => {
      if (!dirty()) return true;
      const a = await os.dialogs.confirm({ title: 'Outlook Express', owner: win, icon: 'question', text: 'Do you want to save changes to this message?', buttons: [{ label: '&Yes', value: 'yes' }, { label: '&No', value: 'no' }, { label: 'Cancel', value: null }] });
      return a === 'yes' ? keep() : a === 'no';
    };
    /** Puts the people chosen in the Address Book into To and Cc, and keeps addresses typed by hand. */
    async function choose() {
      const list = everyone(), read = (el) => { const known = [], typed = []; for (const p of el.value.split(/[;,]/).map((x) => x.trim()).filter(Boolean)) { const c = list.find((x) => written(x) === p || nameOf(x).toLowerCase() === p.toLowerCase()); if (c) known.push(c); else typed.push(p); } return { known, typed }; }, was = { to: read(to), cc: read(cc) };
      const r = await choosePeople(os, win, { title: 'Select Recipients', boxes: [['to', 'To:'], ['cc', 'Cc:']], chosen: { to: was.to.known, cc: was.cc.known } }); if (!r || win.closed) return;
      to.value = [...r.to.map(written), ...was.to.typed].join('; '); cc.value = [...r.cc.map(written), ...was.cc.typed].join('; '); subject.focus();
    }
    const check = () => { const bad = [to, cc].flatMap((x) => resolve(x.value, everyone()).unknown); status.firstChild.textContent = bad.length ? `Not in the Address Book: ${bad.join(', ')}` : 'Every name has an address.'; os.announce(status.firstChild.textContent); };
    const put = (text) => { body.focus(); if (!document.execCommand('insertText', false, text)) body.setRangeText(text, body.selectionStart, body.selectionEnd, 'end'); sync(); };
    const insertFile = async () => { const r = await os.dialogs.file({ mode: 'open', title: 'Insert Text File', owner: win, folder: 'documents', filters: [{ label: 'Text Files (*.txt)', exts: ['txt', 'md', 'log', 'csv'] }] }); if (!r || win.closed) return; const room = BODY - body.value.length + (body.selectionEnd - body.selectionStart), text = String(r.node.content); put(text.slice(0, room)); if (text.length > room) os.dialogs.alert({ title: 'Outlook Express', owner: win, icon: 'info', text: `Only the first ${room} characters fit in this message.` }); };
    const run = (cmd) => { body.focus(); document.execCommand(cmd); };
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Send Message', shortcut: 'Alt+S', icon: 'mail', action: send }, { label: 'Sa&ve', shortcut: 'Ctrl+S', icon: 'save', action: keep }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', action: () => run('undo') }, { sep: true }, { label: 'Cu&t', shortcut: 'Ctrl+X', icon: 'cut', action: () => run('cut') }, { label: '&Copy', shortcut: 'Ctrl+C', icon: 'copy', action: () => run('copy') }, { sep: true }, { label: 'Select &All', shortcut: 'Ctrl+A', action: () => { body.focus(); body.select(); } }] },
      { label: '&Insert', items: [{ label: '&Text from File...', action: insertFile }, { label: '&Signature', disabled: !settings.get('mailSig').trim(), action: () => put(`\n-- \n${settings.get('mailSig').trimEnd()}`) }] },
      { label: '&Tools', items: [{ label: '&Check Names', shortcut: 'Ctrl+K', action: check }, { label: 'Select &Recipients...', action: choose }, { sep: true }, { label: '&Address Book...', icon: 'contact', action: () => launch('addresses') }] },
    ]);
    win.keys({ 'Mod+K': check, 'Alt+S': send, 'Mod+Enter': send, 'Mod+S': keep });
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Message' }, tool('Send', 'mail', send), tool('Save', 'save', keep), gap(), tool('Check', 'success', check), tool('Addresses', 'contact', () => launch('addresses'))),
      h('div', { class: 'ox-fields' }, h('button', { type: 'button', class: 'btn small', 'aria-label': 'Choose who it is for', onclick: choose }, icon('contact', 16), 'To:'), to, h('button', { type: 'button', class: 'btn small', 'aria-label': 'Choose who gets a copy', onclick: choose }, icon('contact', 16), 'Cc:'), cc, h('label', { for: subject.id }, 'Subject:'), subject), body, status);
    status.firstChild.textContent = 'Send opens this as a draft in your own email app.'; sync();
  },
});
