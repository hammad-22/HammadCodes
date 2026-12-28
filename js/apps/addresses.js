// Address Book: Hammad's card, and contacts and groups the visitor keeps in
// this browser. Outlook Express looks people up here.
import { register, launch } from '../core/registry.js';
import { h, download, pickFiles } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { tabs } from '../core/tabs.js';
import { person, links } from '../content.js';
import { FIELDS, LONG, MOST, NOTES, fromCards, isEmail, matches, nameOf, toCard, written } from '../core/contacts.js';

const [first, ...last] = person.name.split(' ');
export const HAMMAD = { id: 'hammad', first, last: last.join(' '), email: person.email, title: person.title, company: person.company };
const own = () => settings.get('contacts');
/** Hammad first, then everyone the visitor added. */
export const everyone = () => [HAMMAD, ...own()];
const newId = () => `c${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
const keep = (c) => settings.set('contacts', own().some((x) => x.id === c.id) ? own().map((x) => (x.id === c.id ? c : x)) : [...own(), c]);
const card = (c) => toCard(c, c === HAMMAD ? links.filter((l) => l.id !== 'email').map((l) => l.url) : []);
const byName = (a, b) => nameOf(a).localeCompare(nameOf(b));
const tool = (label, ic, fn, props = {}) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn, ...props }, icon(ic, 24), h('span', null, label));
const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const picture = (c) => (c.group ? 'people' : 'contact');
const full = (os, win) => { if (own().length < MOST) return false; os.dialogs.alert({ title: 'Address Book', owner: win, icon: 'warning', text: `The Address Book holds ${MOST} contacts and groups. Delete one first.` }); return true; };

/** The window behind To, Cc and Select Members. Resolves { [box]: contacts } or null. */
export function choosePeople(os, owner, { title, boxes, chosen = {}, groups = true }) {
  const picked = Object.fromEntries(boxes.map(([id]) => [id, [...(chosen[id] || [])]]));
  return os.dialogs.modal({ title, owner, width: 480, build(win, done) {
    const list = everyone().filter((c) => (groups || !c.group)).sort(byName), id = `people-${win.id}`;
    const find = h('input', { class: 'field', type: 'text', id: `${id}-find`, autocomplete: 'off', 'data-autofocus': '' }), from = h('select', { class: 'field', size: 9, multiple: true, 'aria-label': 'Contacts' });
    const fill = () => { const q = find.value.trim().toLowerCase(), l = list.filter((c) => nameOf(c).toLowerCase().includes(q)); from.replaceChildren(...l.map((c, i) => h('option', { value: c.id, selected: !!q && !i, disabled: !c.group && !c.email }, nameOf(c)))); };
    find.addEventListener('input', fill); fill();
    const outs = boxes.map(([k, label]) => {
      const out = h('select', { class: 'field', size: boxes.length > 1 ? 4 : 9, multiple: true, 'aria-label': label.replace(/\W+$/, '') }), draw = () => out.replaceChildren(...picked[k].map((c) => h('option', { value: c.id }, nameOf(c))));
      const add = () => { for (const o of from.selectedOptions) { const c = list.find((x) => x.id === o.value); if (!picked[k].some((x) => x.id === c.id)) picked[k].push(c); } draw(); };
      const drop = () => { const gone = new Set([...out.selectedOptions].map((o) => o.value)); picked[k] = picked[k].filter((c) => !gone.has(c.id)); draw(); };
      out.addEventListener('dblclick', drop); out.addEventListener('keydown', (e) => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); drop(); } }); draw();
      return { add, row: h('div', { class: 'people-row' }, btn(`${label} ->`, add, { 'aria-label': `Add to ${label.replace(/\W+$/, '')}` }), out) };
    });
    from.addEventListener('dblclick', () => outs[0].add()); from.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); outs[0].add(); } });
    win.body.append(h('div', { class: 'people' }, h('div', { class: 'people-from' }, h('label', { for: find.id }, 'Type a name or select from the list:'), find, from), h('div', { class: 'people-to' }, h('span', null, boxes.length > 1 ? 'Message recipients:' : 'Members:'), outs.map((o) => o.row))),
      h('div', { class: 'button-row' }, btn('OK', () => done(picked)), btn('Cancel', () => done(null))));
  } });
}

register({
  id: 'addresses', name: 'Address Book', icon: 'contact', category: 'Accessories', width: 620, height: 400, minWidth: 300, minHeight: 320, single: true, keywords: 'contacts people vcard email linkedin github group birthday',
  open(win, args, os) {
    let group = null, sel = null, query = null, sort = { by: 'name', down: false };
    const COLS = [['name', 'Name', nameOf], ['email', 'E-Mail Address', (c) => c.email || ''], ['work', 'Business Phone', (c) => c.workPhone || ''], ['home', 'Home Phone', (c) => c.phone || '']];
    const order = { ...Object.fromEntries(COLS.map(([k, , f]) => [k, f])), first: (c) => c.first || nameOf(c), last: (c) => c.last || nameOf(c) };
    const groups = () => own().filter((c) => c.group).sort(byName);
    const shown = () => { const g = group && own().find((c) => c.id === group), all = g ? everyone().filter((c) => g.members.includes(c.id)) : everyone(); return all.filter((c) => !query || matches(c, query)).sort((a, b) => (order[sort.by](a).localeCompare(order[sort.by](b)) || byName(a, b)) * (sort.down ? -1 : 1)); };
    const current = () => shown().find((c) => c.id === sel) || null;
    const say = (title, text, ic = 'info') => os.dialogs.alert({ title, owner: win, icon: ic, text });

    const properties = (c = current()) => { if (c) launch('contactprops', { id: c.id }); };
    const add = (kind) => { if (!full(os, win)) launch('contactprops', { group: kind === 'group', into: group }); };
    const write = () => { const c = current(); if (!c) return; if (!c.group && !isEmail(c.email || '')) { say('Address Book', `${nameOf(c)} has no e-mail address. Open Properties to add one.`); return; } launch('compose', { to: written(c) }, { force: true }); };
    async function remove() {
      const c = current(); if (!c || c === HAMMAD) return; const g = group && own().find((x) => x.id === group);
      if (g) { if (await os.dialogs.confirm({ title: 'Address Book', owner: win, text: `Take ${nameOf(c)} out of the group ${g.name}? The contact stays in your Address Book.` })) keep({ ...g, members: g.members.filter((m) => m !== c.id) }); return; }
      if (await os.dialogs.confirm({ title: 'Address Book', owner: win, icon: 'recycle', text: `Are you sure you want to permanently delete ${c.group ? `the group ${c.name}` : nameOf(c)}?` })) settings.set('contacts', own().filter((x) => x.id !== c.id).map((x) => (x.group ? { ...x, members: x.members.filter((m) => m !== c.id) } : x)));
    }
    async function copy() {
      const c = current(); if (!c) return; const text = [nameOf(c), ...Object.values(FIELDS).flat().filter(([k]) => c[k] && !['first', 'last'].includes(k)).map(([k, label]) => `${label}: ${c[k]}`)].join('\n');
      try { await navigator.clipboard.writeText(text); os.announce('Copied'); } catch { os.dialogs.prompt({ title: 'Copy', owner: win, text: 'Press Ctrl+C or Command+C to copy:', value: c.email || nameOf(c) }); }
    }
    async function find() { const v = await os.dialogs.prompt({ title: 'Find People', owner: win, icon: 'search', text: 'Look for these words in names, addresses, phone numbers and notes:', value: query || '' }); if (v === null || win.closed) return; query = v.trim() || null; group = null; draw(); if (query && !shown().length) say('Find People', `There are no entries in the Address Book that match "${query}".`); }
    async function bring() {
      const files = await pickFiles('.vcf,text/vcard', true); if (!files.length || win.closed) return; const got = []; for (const f of files) if (f.size < 2e6) got.push(...fromCards(await f.text()));
      if (!got.length) { say('Import', 'There are no business cards in that file.', 'warning'); return; }
      const have = new Set(own().map((c) => `${nameOf(c)}|${c.email || ''}`)), fresh = got.filter((c) => { const k = `${nameOf(c)}|${c.email || ''}`; return !have.has(k) && have.add(k); }), fit = fresh.slice(0, MOST - own().length).map((c) => ({ id: newId(), ...c })), before = own().length;
      settings.set('contacts', [...own(), ...fit]); const n = own().length - before; say('Import', `${n} contact${n === 1 ? ' was' : 's were'} added.${fresh.length < got.length ? ' People who were already here were left as they are.' : ''}${fit.length < fresh.length ? ' The Address Book is full.' : ''}`);
    }
    const send = (name, list) => download(`${name.replace(/[\\/:*?"<>|]/g, '_')}.vcf`, new Blob([list.map(card).join('')], { type: 'text/vcard' }));
    const saveCard = () => { const c = current(); if (c && !c.group) send(nameOf(c), [c]); };
    const print = () => { const list = current() ? [current()] : shown(); os.printText('Address Book', list.map((c) => [nameOf(c), ...(c.group ? c.members.map((m) => everyone().find((x) => x.id === m)).filter(Boolean).map((x) => `  ${written(x)}`) : Object.values(FIELDS).flat().filter(([k]) => c[k] && !['first', 'last'].includes(k)).map(([k, label]) => `  ${label}: ${c[k]}`))].join('\n')).join('\n\n')); };

    const quick = h('input', { class: 'field', type: 'text', id: `ab-${win.id}`, autocomplete: 'off', maxLength: 60, oninput: () => { const q = quick.value.trim().toLowerCase(), hit = q && (shown().find((c) => nameOf(c).toLowerCase().startsWith(q)) || shown().find((c) => nameOf(c).toLowerCase().includes(q))); if (hit) { sel = hit.id; draw(); list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); } } });
    quick.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); properties(); } else if (e.key === 'ArrowDown') { e.preventDefault(); list.focus(); } });
    const tree = h('div', { class: 'ox-side ab-tree', role: 'listbox', 'aria-label': 'Folders and Groups', tabIndex: 0 }), list = h('div', { class: 'ox-list ab-list', role: 'listbox', 'aria-label': 'Contacts', tabIndex: 0, 'data-autofocus': '' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const heads = COLS.map(([by, label]) => h('button', { type: 'button', dataset: { by }, 'aria-label': `Sort by ${label}`, onclick: () => { sort = { by, down: sort.by === by && !sort.down }; draw(); } }, label));
    const bNew = tool('New', 'contact', () => os.menu(news(), { anchor: bNew, side: 'below' }, { label: 'New' }), { 'aria-haspopup': 'menu' }), bProps = tool('Properties', 'file', () => properties()), bDelete = tool('Delete', 'delete', remove), bFind = tool('Find People', 'search', find), bPrint = tool('Print', 'print', print), bSend = tool('Send Mail', 'mail', write);
    function draw() {
      if (group && !own().some((c) => c.id === group)) group = null;
      const items = shown(), g = groups(); if (!items.some((c) => c.id === sel)) sel = items[0]?.id || null; const c = current();
      tree.replaceChildren(...[[null, 'Main Identity\'s Contacts', 'contact', 0], ...g.map((x) => [x.id, x.name, 'people', 1])].map(([id, name, ic, deep]) => h('div', { role: 'option', id: `ab${win.id}-g${id || ''}`, class: 'ox-folder', style: `--deep:${deep}`, 'aria-selected': String(id === group), dataset: { id: id || '' } }, icon(ic, 16), h('span', null, name)))); tree.setAttribute('aria-activedescendant', `ab${win.id}-g${group || ''}`);
      heads.forEach((b) => { b.dataset.sort = sort.by === b.dataset.by ? (sort.down ? 'down' : 'up') : ''; });
      list.replaceChildren(...(items.length ? items.map((x) => h('div', { role: 'option', id: `ab${win.id}-${x.id}`, class: `ox-row ab-row${x.group ? ' unread' : ''}`, 'aria-selected': String(x.id === sel), dataset: { id: x.id } }, icon(picture(x), 16), COLS.map(([, , f]) => h('span', null, f(x))))) : [h('p', { class: 'empty-note' }, 'There are no items in this view.')]));
      if (c) list.setAttribute('aria-activedescendant', `ab${win.id}-${c.id}`); else list.removeAttribute('aria-activedescendant');
      tree.hidden = !settings.get('contactTree'); bProps.disabled = bSend.disabled = !c; bDelete.disabled = !c || c === HAMMAD;
      status.firstChild.textContent = query ? `${items.length} item${items.length === 1 ? '' : 's'} with "${query}"` : `${items.length} item${items.length === 1 ? '' : 's'}`;
      win.setTitle(group ? `Address Book - ${own().find((x) => x.id === group).name}` : 'Address Book - Main Identity');
    }
    const walk = (ids, id, k) => { const i = ids.indexOf(id), to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: ids.length - 1 }[k]; return to === undefined || !ids.length ? undefined : ids[Math.max(0, Math.min(ids.length - 1, to))]; };
    tree.addEventListener('click', (e) => { const o = e.target.closest('[role="option"]'); if (o) { group = o.dataset.id || null; query = null; draw(); } }); tree.addEventListener('dblclick', () => group && launch('contactprops', { id: group }));
    tree.addEventListener('keydown', (e) => { const to = walk([null, ...groups().map((g) => g.id)], group, e.key); if (to !== undefined) { e.preventDefault(); group = to; query = null; draw(); } });
    list.addEventListener('click', (e) => { const o = e.target.closest('[role="option"]'); if (o && o.dataset.id !== sel) { sel = o.dataset.id; draw(); } }); list.addEventListener('dblclick', (e) => { if (e.target.closest('[role="option"]')) properties(); });
    list.addEventListener('keydown', (e) => { const to = walk(shown().map((c) => c.id), sel, e.key); if (to) { e.preventDefault(); sel = to; draw(); list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); } else if (e.key === 'Enter') { e.preventDefault(); properties(); } else if (e.key === 'Delete') { e.preventDefault(); remove(); } });
    const news = () => [{ label: 'New &Contact...', shortcut: 'Ctrl+N', icon: 'contact', action: () => add('contact') }, { label: 'New &Group...', shortcut: 'Ctrl+G', icon: 'people', action: () => add('group') }];
    const itemMenu = () => { const c = current(); return [...news(), { sep: true }, { label: '&Send Mail', icon: 'mail', disabled: !c, action: write }, { label: '&Copy', shortcut: 'Ctrl+C', disabled: !c, action: copy }, { label: 'Save as &business card (.vcf)', icon: 'save', disabled: !c || c.group, action: saveCard }, { sep: true }, { label: '&Delete', shortcut: 'Del', disabled: !c || c === HAMMAD, action: remove }, { sep: true }, { label: 'P&roperties', disabled: !c, action: () => properties() }]; };
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); const o = e.target.closest('[role="option"]'); if (o) { sel = o.dataset.id; draw(); } os.menu(itemMenu(), { x: e.clientX, y: e.clientY }, { label: 'Contact' }); });
    win.setMenu(() => { const c = current(); return [
      { label: '&File', items: [...news(), { sep: true }, { label: '&Properties', shortcut: 'Alt+Enter', disabled: !c, action: () => properties() }, { label: '&Delete', shortcut: 'Del', disabled: !c || c === HAMMAD, action: remove }, { sep: true }, { label: '&Import', items: [{ label: '&Business Card (vCard)...', action: bring }] }, { label: '&Export', items: [{ label: '&Business Card (vCard)...', disabled: !c || c.group, action: saveCard }, { label: '&All Contacts (vCard)...', action: () => send('Address Book', everyone().filter((x) => !x.group)) }] }, { sep: true }, { label: 'P&rint...', shortcut: 'Ctrl+P', icon: 'print', action: print }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Copy', shortcut: 'Ctrl+C', icon: 'copy', disabled: !c, action: copy }, { sep: true }, { label: '&Find People...', shortcut: 'Ctrl+F', icon: 'search', action: find }, { label: '&Show All Contacts', disabled: !query, action: () => { query = null; draw(); } }] },
      { label: '&View', items: [{ label: '&Folders and Groups', checked: settings.get('contactTree'), action: () => settings.set('contactTree', !settings.get('contactTree')) }, { sep: true }, { label: '&Sort By', items: [...COLS.map(([id, label]) => ({ label, radio: sort.by === id, action: () => { sort.by = id; draw(); } })), { sep: true }, { label: 'First Name', radio: sort.by === 'first', action: () => { sort.by = 'first'; draw(); } }, { label: 'Last Name', radio: sort.by === 'last', action: () => { sort.by = 'last'; draw(); } }, { sep: true }, { label: '&Ascending', radio: !sort.down, action: () => { sort.down = false; draw(); } }, { label: '&Descending', radio: sort.down, action: () => { sort.down = true; draw(); } }] }] },
      { label: '&Tools', items: [{ label: '&Action', items: [{ label: '&Send Mail', icon: 'mail', disabled: !c, action: write }] }, { sep: true }, { label: '&Outlook Express', icon: 'mail', action: () => launch('mail') }] },
      { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'mail' }) }, { sep: true }, { label: '&About Address Book', icon: 'contact', action: () => say('Address Book', 'People and groups you add stay in this browser. Nothing is sent from this page.') }] },
    ]; });
    win.keys({ 'Mod+N': () => add('contact'), 'Mod+G': () => add('group'), 'Mod+F': find, 'Mod+P': print, 'Alt+Enter': () => properties(), 'Mod+C': () => { if (document.activeElement === list) copy(); else document.execCommand('copy'); } });
    for (const k of ['contacts', 'contactTree']) win.scope.on(settings, k, draw);
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Address Book' }, bNew, bProps, bDelete, h('span', { class: 'tool-sep' }), bFind, bPrint, bSend),
      h('div', { class: 'ox ab' }, tree, h('div', { class: 'ab-main' }, h('div', { class: 'ab-quick' }, h('label', { for: quick.id }, 'Type name or select from list:'), quick), h('div', { class: 'ox-main' }, h('div', { class: 'ox-cols ab-cols sortable' }, heads), list))), status);
    draw(); if (args.id) properties(everyone().find((c) => c.id === args.id)); win.on('args', (a) => { if (a.id) properties(everyone().find((c) => c.id === a.id)); });
  },
});

register({
  id: 'contactprops', name: 'Contact Properties', icon: 'contact', category: null, width: 440, height: 430, minWidth: 300, minHeight: 360, resizable: false,
  open(win, args, os) {
    const saved = args.id ? everyone().find((c) => c.id === args.id) : null, mine = saved !== HAMMAD, c = saved ? structuredClone(saved) : args.group ? { id: newId(), group: true, name: '', members: [] } : { id: newId() };
    let mail = saved ? null : 'name'; const title = () => { win.setTitle(nameOf(c) ? `${nameOf(c)} Properties` : c.group ? 'Group Properties' : 'Properties'); };
    const input = ([k, label], i) => {
      const id = `cp-${k}-${win.id}`, el = k === 'notes' ? h('textarea', { class: 'field', id, maxLength: NOTES, rows: 8 }) : h('input', { class: 'field', id, type: k === 'birthday' ? 'date' : 'text', maxLength: k === 'birthday' ? null : LONG, autocomplete: 'off', readOnly: !mine, 'data-autofocus': mail && !i ? '' : null });
      el.value = c[k] || ''; el.addEventListener('input', () => { if (el.value.trim()) c[k] = k === 'notes' ? el.value : el.value.trim(); else delete c[k]; title(); }); return [h('label', { for: id }, `${label}:`), el];
    };
    const page = (id, intro) => h('div', { class: 'display-tab' }, h('p', null, intro), h('div', { class: 'cp-fields' }, FIELDS[id].flatMap(input)));
    const summary = () => h('div', { class: 'ox-card' }, icon('about', 48), h('div', null, h('h2', null, person.name), h('p', null, `${person.title}, ${person.company}`), h('dl', null, links.flatMap((l) => [h('dt', null, l.label), h('dd', null, l.id === 'email' ? h('button', { type: 'button', class: 'text-link', onclick: () => launch('compose', {}, { force: true }) }, l.text) : h('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.text))])), btn('Save card', () => download(`${person.name}.vcf`, new Blob([card(HAMMAD)], { type: 'text/vcard' })))));
    function groupPage() {
      const id = `cp-group-${win.id}`, name = h('input', { class: 'field', id, type: 'text', maxLength: LONG, autocomplete: 'off', value: c.name, 'data-autofocus': '' }), box = h('select', { class: 'field', size: 9, multiple: true, 'aria-label': 'Group Members' });
      const people = () => c.members.map((m) => everyone().find((x) => x.id === m)).filter(Boolean), draw = () => { box.replaceChildren(...people().sort(byName).map((p) => h('option', { value: p.id }, nameOf(p)))); count.textContent = `${people().length} member${people().length === 1 ? '' : 's'}`; }, count = h('p');
      name.addEventListener('input', () => { c.name = name.value.trim(); title(); });
      const choose = async () => { const r = await choosePeople(os, win, { title: 'Select Group Members', boxes: [['members', 'Members:']], chosen: { members: people() }, groups: false }); if (r) { c.members = r.members.map((p) => p.id); draw(); } };
      const drop = () => { const gone = new Set([...box.selectedOptions].map((o) => o.value)); c.members = c.members.filter((m) => !gone.has(m)); draw(); }; draw();
      return h('div', { class: 'display-tab' }, h('p', null, 'Type a name for the group, and then add members. Writing the group\'s name in To sends to all of them.'), h('div', { class: 'cp-fields' }, h('label', { for: id }, 'Group Name:'), name), h('div', { class: 'cp-group' }, box, h('div', null, btn('Select Members', choose), btn('Remove', drop), btn('Properties', () => { const o = box.selectedOptions[0]; if (o) launch('contactprops', { id: o.value }, { force: true }); }))), count);
    }
    const t = tabs(c.group ? [{ id: 'group', label: 'Group', build: groupPage }, { id: 'other', label: 'Group Details', build: () => page('other', 'Notes about this group.') }] : !mine ? [{ id: 'summary', label: 'Summary', build: summary }] : [
      { id: 'name', label: 'Name', build: () => page('name', 'Enter name and e-mail information about this contact here.') }, { id: 'home', label: 'Home', build: () => page('home', 'Enter home-related information about this contact here.') }, { id: 'business', label: 'Business', build: () => page('business', 'Enter business-related information about this contact here.') },
      { id: 'personal', label: 'Personal', build: () => page('personal', 'Enter personal information about this contact here.') }, { id: 'other', label: 'Other', build: () => page('other', 'Enter other information about this contact here.') }], { label: 'Properties' });
    async function ok() {
      if (!mine) { win.close(); return; } const bad = (text, tab) => { t.show(tab); return os.dialogs.alert({ title: 'Address Book', owner: win, icon: 'warning', text }); };
      if (!nameOf(c)) { bad(c.group ? 'Type a name for this group.' : 'Type a name or an e-mail address for this contact.', c.group ? 'group' : 'name'); return; }
      for (const k of ['email', 'email2']) if (c[k] && !isEmail(c[k])) { bad(`"${c[k]}" is not an e-mail address. It should look like someone@example.com.`, 'name'); return; }
      if (c.group && own().some((x) => x.group && x.id !== c.id && x.name.toLowerCase() === c.name.toLowerCase())) { bad('There is already a group with that name.', 'group'); return; }
      if (!own().some((x) => x.id === c.id) && full(os, win)) return;
      keep(c); const g = !saved && !c.group && args.into && own().find((x) => x.id === args.into); if (g) keep({ ...g, members: [...g.members, c.id] }); win.close();
    }
    win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, btn('OK', ok), mine ? btn('Cancel', () => win.close()) : null)); win.keys({ Escape: () => win.close() }); t.panel.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); ok(); } }); title(); t.show(c.group ? 'group' : mine ? 'name' : 'summary'); mail = null;
  },
});
