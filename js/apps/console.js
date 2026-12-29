// Computer Management: XP's console, with the other tools opened inside it.
import { person } from '../content.js';
import { register, launch, getApp } from '../core/registry.js';
import { h, formatBytes } from '../core/util.js';
import { icon } from '../core/icons.js';
import { ROOT, TRASH } from '../core/vfs.js';
import { ROOM } from '../shell/properties.js';
import { guestIsOn, isAdmin, isOwner, shortName } from '../core/account.js';
import { LIST, accounts, user as signedIn } from '../core/storage.js';
import { TYPES, badName, create, change } from '../core/accounts.js';
import { settings } from '../core/settings.js';
import { badShareName, serving, setShare, shares, uses } from '../core/shares.js';
import { neighbors } from '../core/neighbors.js';
import { services } from '../core/services.js';

/** The tree: [id, parent, name, icon, what the right side shows (a program and its arguments, or a page below)]. */
const NODES = [
  ['root', null, 'Computer Management (Local)', 'admintools'],
  ['tools', 'root', 'System Tools', 'system'],
  ['events', 'tools', 'Event Viewer', 'eventvwr'],
  ['application', 'events', 'Application', 'eventvwr', { app: 'eventvwr', args: { log: 'application' } }], ['security', 'events', 'Security', 'eventvwr', { app: 'eventvwr', args: { log: 'security' } }], ['system', 'events', 'System', 'eventvwr', { app: 'eventvwr', args: { log: 'system' } }],
  ['sharing', 'tools', 'Shared Folders', 'folder-shared'], ['shares', 'sharing', 'Shares', 'folder-shared', { page: 'shares' }], ['sessions', 'sharing', 'Sessions', 'folder-shared', { page: 'sessions' }], ['openfiles', 'sharing', 'Open Files', 'folder-shared', { page: 'openfiles' }],
  ['people', 'tools', 'Local Users and Groups', 'users'], ['users', 'people', 'Users', 'folder', { page: 'users' }], ['groups', 'people', 'Groups', 'folder', { page: 'groups' }],
  ['perf', 'tools', 'Performance', 'perfmon', { app: 'perfmon' }], ['devices', 'tools', 'Device Manager', 'system', { app: 'devmgr' }],
  ['storage', 'root', 'Storage', 'drive'],
  ['defrag', 'storage', 'Disk Defragmenter', 'defrag', { app: 'defrag' }], ['disks', 'storage', 'Disk Management', 'drive', { page: 'disks' }],
  ['services', 'root', 'Services and Applications', 'services'], ['service', 'services', 'Services', 'services', { app: 'services' }],
].map(([id, up, name, ic, show]) => ({ id, up, name, ic, show }));
const node = (id) => NODES.find((n) => n.id === id), kids = (id) => NODES.filter((n) => n.up === id), depth = (n) => (n.up ? depth(node(n.up)) + 1 : 1);

const USERS = () => [{ id: null, name: person.name.split(' ')[0], full: person.name, about: 'Computer administrator', groups: ['Administrators', 'Users'] }, { name: 'Guest', full: '', about: 'Built-in account for guest access to the computer', groups: ['Guests'], off: !guestIsOn(settings) }, ...accounts().map((a) => ({ id: a.id, name: a.name, full: a.name, about: TYPES[a.type], type: a.type, pass: !!a.pass, groups: a.type === 'admin' ? ['Administrators', 'Users'] : ['Users'] }))];
const GROUPS = () => [['Administrators', 'Administrators have complete access to the computer'], ['Guests', 'Guests have the same access as members of the Users group by default'], ['Users', 'Users can run most programs']].map(([name, about]) => ({ name, about, members: USERS().filter((u) => u.groups.includes(name)).map((u) => u.name) }));

/** A list with columns. open(row) answers Enter and a double click, menu(row) a right click. */
function listing(win, os, { label, heads, rows, widths, open, menu, none = () => [], start = 0 }) {
  let at = Math.min(start, Math.max(0, rows.length - 1)); const grid = h('div', { class: 'reg-values mmc-list', role: 'listbox', tabIndex: 0, 'aria-label': label, style: { '--cols': widths } });
  const items = rows.map((r, i) => h('div', { class: 'reg-row', role: 'option', id: `mm${win.id}-${label.replace(/\W/g, '')}-${i}`, dataset: { i } }, r.cells.map((c, k) => h('span', { title: c }, k ? null : icon(r.icon, 16), c))));
  const mark = (i) => { at = i; items.forEach((e, k) => e.setAttribute('aria-selected', String(k === i))); if (items[i]) grid.setAttribute('aria-activedescendant', items[i].id); };
  grid.append(h('div', { class: 'reg-row head', role: 'presentation' }, heads.map((t) => h('span', null, t))), ...items); if (rows.length) mark(at);
  const from = (e) => e.target.closest('[role=option]');
  grid.addEventListener('pointerdown', (e) => { if (from(e)) mark(+from(e).dataset.i); });
  grid.addEventListener('dblclick', (e) => { if (from(e)) open(rows[at]); });
  grid.addEventListener('contextmenu', (e) => { if (e.button === 2 && !from(e) && !none().length) return; e.preventDefault(); e.stopPropagation(); if (!items[at] || (e.button === 2 && !from(e))) { const g = grid.getBoundingClientRect(); if (none().length) os.menu(none(), e.button === 2 ? { x: e.clientX, y: e.clientY } : { x: g.left + 20, y: g.top + 24 }, { label }); return; } const r = items[at].getBoundingClientRect(); os.menu(menu(rows[at]), e.button === 2 ? { x: e.clientX, y: e.clientY } : { x: r.left + 20, y: r.bottom }, { label }); });
  grid.addEventListener('keydown', (e) => { const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (rows[to]) { mark(to); items[to].scrollIntoView({ block: 'nearest' }); } } else if (e.key === 'Enter') { e.preventDefault(); if (rows[at]) open(rows[at]); } });
  return { grid, get at() { return at; }, actions: () => (rows[at] ? menu(rows[at]) : none()) };
}

register({
  id: 'compmgmt', name: 'Computer Management', icon: 'admintools', category: null, width: 800, height: 500, minWidth: 310, minHeight: 320, single: true, keywords: 'compmgmt.msc mmc console disk management users groups manage',
  open(win, args, os) {
    const { vfs } = os, opened = new Set(['root', 'tools', 'storage', 'services']), trail = []; let at = 'root', step = -1, rows = [], pane = null, menus = {}, keys = [];
    const tree = h('div', { class: 'folder-tree', role: 'tree', 'aria-label': 'Console tree', tabIndex: 0, 'data-autofocus': '' }), side = h('div', { class: 'mmc-pane' });
    const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 16));
    const back = tool('Back', 'back', () => walk(-1)), next = tool('Forward', 'forward', () => walk(1)), up = tool('Up One Level', 'up', () => node(at).up && go(node(at).up)), alone = tool('Open in its own window', 'run', () => launch(node(at).show.app, node(at).show.args));

    // ---- The pages this console has of its own ----
    const facts = (title, ic, name, list) => os.dialogs.modal({ title: `${title} Properties`, owner: win, width: 360, build(w, done) { w.body.append(h('div', { class: 'prop-sheet tool-pad' }, h('div', { class: 'prop-head' }, icon(ic, 32), h('strong', null, name)), h('dl', null, list.map(([k, v]) => h('div', { class: 'prop-row' }, h('dt', null, k), h('dd', null, v))))), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, 'OK'))); } });
    const user = shortName, ago = (t) => { const n = Math.max(0, Math.floor((Date.now() - t) / 1000)); return [n / 3600, n / 60 % 60, n % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':'); }, again = { label: 'Re&fresh', shortcut: 'F5', action: () => redo() };
    /** A share's own sheet: its description, and what others may do in it. */
    const shareSheet = (of) => os.dialogs.modal({ title: `${of.name} Properties`, owner: win, width: 360, build(w, done) {
      const id = (k) => `sh-${w.id}-${k}`, name = h('input', { class: 'field', id: id('n'), type: 'text', value: of.name, maxLength: 80, autocomplete: 'off', spellcheck: false }), note = h('input', { class: 'field', id: id('d'), type: 'text', value: of.note, maxLength: 48, autocomplete: 'off' }), may = h('input', { type: 'checkbox', checked: of.change }), err = h('p', { class: 'field-error', role: 'alert', style: { whiteSpace: 'pre-line' } });
      const form = h('form', { class: 'share-form' }, h('div', { class: 'prop-sheet tool-pad' }, h('div', { class: 'prop-head' }, icon('folder-shared', 32), h('strong', null, of.name)), h('label', { for: id('n') }, 'Share name:'), name, h('label', { for: id('d') }, 'Description:'), note, h('dl', null, h('div', { class: 'prop-row' }, h('dt', null, 'Folder path:'), h('dd', null, of.path))), h('label', { class: 'check-row' }, may, ' Allow network users to change my files'), err), h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel')));
      form.addEventListener('submit', (e) => { e.preventDefault(); const bad = badShareName(vfs, name.value, of.id); if (bad) { err.textContent = bad; name.focus(); return; } setShare(vfs, of.id, { name: name.value, note: note.value, change: may.checked }); done(true); }); name.dataset.autofocus = ''; w.body.append(form);
    } });
    const tried = (fn) => { try { fn(); } catch (e) { os.dialogs.error(e.message, 'Local Users and Groups', win); } }, sure = (text) => os.dialogs.confirm({ title: 'Shared Folders', owner: win, icon: 'warning', text });
    const PAGES = {
      shares(start) {
        const open = ({ of }) => shareSheet(of), fresh = { label: '&New File Share...', action: () => launch('shrpubw') }, using = uses().list();
        return listing(win, os, { label: 'Shares', start, heads: ['Shared Folder', 'Shared Path', 'Type', '# Client Connections', 'Comment'], widths: 'minmax(96px, 1fr) minmax(150px, 2fr) 60px 120px minmax(90px, 1fr)', open, none: () => [fresh, { sep: true }, again], rows: shares(vfs).map((x) => ({ of: x, icon: 'folder-shared', cells: [x.name, x.path, 'Windows', String(new Set(using.filter((u) => u.share.toLowerCase() === x.name.toLowerCase()).map((u) => u.from)).size), x.note] })),
          menu: (r) => [{ label: '&Open', action: () => launch('explorer', { folder: r.of.id }) }, { label: '&Stop Sharing', action: async () => { if (await sure(`Are you sure you wish to stop sharing ${r.of.name}?`) && vfs.has(r.of.id)) setShare(vfs, r.of.id, null); } }, { sep: true }, fresh, again, { sep: true }, { label: 'P&roperties', bold: true, shortcut: 'Enter', action: () => open(r) }] });
      },
      sessions(start) {
        const close = async ({ of }) => { if (await sure(`Are you sure you wish to close the session of ${of.computer}? What it has open here will be closed.`)) uses().closeAll(of.from); }, every = { label: '&Disconnect All Sessions', disabled: !uses().sessions().length, action: async () => { if (await sure('Are you sure you wish to close all sessions?')) uses().closeAll(); } };
        return listing(win, os, { label: 'Sessions', start, heads: ['User', 'Computer', 'Type', 'Open Files', 'Connected Time', 'Guest'], widths: 'minmax(80px, 1fr) minmax(110px, 1fr) 64px 70px 100px 50px', open: close, none: () => [every, again], rows: uses().sessions().map((x) => ({ of: x, icon: 'users', at: x.at, cells: [user, x.computer, 'Windows', String(x.open), ago(x.at), 'No'] })), menu: (r) => [{ label: '&Close Session', bold: true, action: () => close(r) }, { sep: true }, every, again] });
      },
      openfiles(start) {
        const close = async ({ of }) => { if (await sure(`Are you sure you wish to close ${of.path}?`)) uses().close(of); }, every = { label: '&Disconnect All Open Files', disabled: !uses().list().length, action: async () => { if (await sure('Are you sure you wish to close all open files?')) uses().closeAll(); } };
        return listing(win, os, { label: 'Open Files', start, heads: ['Open File', 'Accessed By', 'Type', '# Locks', 'Open Mode'], widths: 'minmax(170px, 2fr) minmax(80px, 1fr) 64px 56px 90px', open: close, none: () => [every, again], rows: uses().list().map((x) => ({ of: x, icon: x.file ? 'file' : 'folder', cells: [x.path, user, 'Windows', x.file && x.write ? '1' : '0', x.file && x.write ? 'Write+Read' : 'Read'] })), menu: (r) => [{ label: '&Close Open File', bold: true, action: () => close(r) }, { sep: true }, every, again] });
      },
      users(start) {
        const open = ({ of }) => facts(of.name, 'users', of.name, [['Full name:', of.full || 'None'], ['Description:', of.about], ['Account is disabled:', of.off ? 'Yes' : 'No'], ['Password:', of.pass ? 'Set' : 'None'], ['Member of:', of.groups.join(', ')]]), made = (r) => !!r.of.id && isAdmin;
        const fresh = { label: '&New User...', disabled: !isAdmin, action: async () => { const name = await os.dialogs.prompt({ title: 'New User', owner: win, icon: 'users', text: 'User name:', value: '', ok: 'Create', validate: (v) => badName(v) }); if (name) tried(() => create(name, 'limited')); } }, rename = async ({ of }) => { const name = await os.dialogs.prompt({ title: 'Rename', owner: win, icon: 'users', text: `New name for ${of.name}:`, value: of.name, ok: 'OK', validate: (v) => badName(v, of.id) }); if (name) tried(() => change(of.id, { name })); };
        return listing(win, os, { label: 'Users', start, heads: ['Name', 'Full Name', 'Description'], widths: 'minmax(90px, 1fr) minmax(90px, 1fr) minmax(120px, 2fr)', open, none: () => [fresh, { sep: true }, again], rows: USERS().map((u) => ({ of: u, icon: 'users', cells: [u.name, u.full, u.about] })), menu: (r) => [{ label: '&Set Password...', disabled: !made(r), action: () => launch('users', { page: 'password', id: r.of.id }) }, { label: '&Change Picture...', disabled: !(made(r) || (r.of.id === null && isOwner)), action: () => launch('users', { page: 'picture', ...(r.of.id ? { id: r.of.id } : {}) }) }, { sep: true }, { label: '&Delete', disabled: !made(r) || r.of.id === signedIn?.id, action: () => launch('users', { page: 'delete', id: r.of.id }) }, { label: 'Rena&me', disabled: !made(r), action: () => rename(r) }, { sep: true }, fresh, again, { sep: true }, { label: 'P&roperties', bold: true, shortcut: 'Enter', action: () => open(r) }] });
      },
      groups(start) {
        const open = ({ of }) => facts(of.name, 'users', of.name, [['Description:', of.about], ['Members:', of.members.join(', ') || 'None']]);
        return listing(win, os, { label: 'Groups', start, heads: ['Name', 'Description'], widths: 'minmax(110px, 1fr) minmax(150px, 2.5fr)', open, rows: GROUPS().map((g) => ({ of: g, icon: 'users', cells: [g.name, g.about] })), menu: (r) => [{ label: 'P&roperties', bold: true, shortcut: 'Enter', action: () => open(r) }] });
      },
      disks() {
        const used = Math.min(ROOM, vfs.size(ROOT) + vfs.size(TRASH)), free = ROOM - used, open = () => launch('explorer', { folder: ROOT }), props = () => os.files.properties(ROOT);
        const menu = () => [{ label: '&Open', bold: true, action: open }, { label: '&Properties', action: props }, { sep: true }, { label: '&Defragment...', action: () => go('defrag') }, { label: 'Clean &Up...', action: () => launch('cleanup') }];
        const l = listing(win, os, { label: 'Volumes', heads: ['Volume', 'Layout', 'Type', 'File System', 'Status', 'Capacity', 'Free Space', '% Free'], widths: 'minmax(64px, 1fr) 68px 50px minmax(96px, 1fr) minmax(112px, 1fr) 66px 72px 52px', open, menu, rows: [{ icon: 'drive', cells: ['(C:)', 'Partition', 'Basic', 'Browser storage', 'Healthy (System)', formatBytes(ROOM), formatBytes(free), `${Math.round(free / ROOM * 100)} %`] }] });
        const part = h('button', { type: 'button', class: 'dm-part', onclick: () => l.grid.focus(), ondblclick: open, oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); os.menu(menu(), { x: e.clientX, y: e.clientY }, { label: 'Volume (C:)' }); } }, h('b', null, '(C:)'), h('span', null, `${formatBytes(ROOM)} Browser storage`), h('span', null, 'Healthy (System)'), h('span', { class: 'dm-used', style: { width: `${Math.max(1, used / ROOM * 100)}%` }, title: `${formatBytes(used)} used` }));
        const disk = (ic, name, lines, body) => h('div', { class: 'dm-disk' }, h('div', { class: 'dm-name' }, h('b', null, icon(ic, 16), name), lines.map((t) => h('span', null, t))), body);
        l.grid.classList.add('dm-vols'); return { ...l, grid: h('div', { class: 'dm' }, l.grid, h('div', { class: 'dm-disks scroll' }, disk('drive', 'Disk 0', ['Basic', formatBytes(ROOM), 'Online'], part), disk('disc', 'CD-ROM 0', ['DVD (D:)', '', 'No Media'], h('div', { class: 'dm-none' }))), h('p', { class: 'dm-key' }, h('i'), 'Primary partition')), focus: l.grid };
      },
    };

    /** Runs a program with this pane as its window. What it asks of the window itself is kept to the pane. */
    function host(id, more) {
      const scope = pane, body = side, mine = { body, scope, setTitle() {}, setMenu(fn) { menus = { of: fn }; }, keys(map) { keys.push(...Object.keys(map)); win.keys(map); }, on: (t, fn) => scope.on(win, t, fn) };
      getApp(id).open(new Proxy(win, { get: (w, k) => { if (Object.hasOwn(mine, k)) return mine[k]; const v = w[k]; return typeof v === 'function' ? v.bind(w) : v; }, set: (w, k, v) => { w[k] = v; return true; } }), { ...more, inside: true }, os);
    }
    let page = null; const PEOPLE = ['users', 'groups'], LIVE = ['shares', 'sessions', 'openfiles', ...PEOPLE];
    /** Draws the open list again, and keeps the place in it. */
    function redo() { if (!LIVE.includes(at)) return; const mine = side.contains(document.activeElement); show(page?.at); if (mine) side.querySelector('[role=listbox]').focus(); }
    function show(start = 0) {
      const n = node(at); pane?.dispose(); pane = win.scope.child('pane'); menus = {}; win.keys(Object.fromEntries(keys.map((k) => [k, null]))); keys = []; side.className = 'mmc-pane'; side.replaceChildren();
      if (n.show?.app) host(n.show.app, n.show.args);
      else {
        const l = n.show ? PAGES[n.show.page](start) : listing(win, os, { label: n.name, heads: ['Name'], widths: '1fr', rows: kids(at).map((k) => ({ id: k.id, icon: k.ic, cells: [k.name] })), open: (r) => { go(r.id); side.querySelector('[role=listbox]')?.focus(); }, menu: (r) => [{ label: '&Open', bold: true, action: () => go(r.id) }] });
        page = l; side.append(l.grid); menus = { list: l.actions };
        if (PEOPLE.includes(at)) { pane.on(window, 'xp-accounts', redo); pane.on(window, 'storage', (e) => e.key === LIST && redo()); pane.on(settings, 'guestAccount', redo); keys.push('F5'); win.keys({ F5: redo }); } else if (LIVE.includes(at)) {
          for (const [from, what] of [[vfs, 'change'], [uses(), 'change'], [neighbors(), 'change'], [settings, 'netSharing'], [services, 'server']]) pane.on(from, what, redo); keys.push('F5'); win.keys({ F5: redo });
          if (!serving()) side.prepend(h('p', { class: 'mmc-note' }, 'File sharing is off on this computer, so nobody can open these folders.'));
          if (at === 'sessions') { const rows = uses().sessions(); pane.interval(() => [...side.querySelectorAll('[role=option]')].forEach((e, i) => { if (rows[i]) e.children[4].textContent = ago(rows[i].at); }), 1000); }
        }
      }
      for (const e of side.querySelectorAll('[data-autofocus]')) delete e.dataset.autofocus;
      if (n.show?.page === 'disks') pane.on(vfs, 'change', () => { if (!side.contains(document.activeElement)) show(); });
      back.disabled = step <= 0; next.disabled = step >= trail.length - 1; up.disabled = !n.up; alone.disabled = !n.show?.app;
    }
    function draw() {
      const list = []; const add = (n) => { list.push(n); if (opened.has(n.id)) kids(n.id).forEach(add); }; add(node('root')); rows = list;
      tree.replaceChildren(...list.map((n) => h('div', { class: 'tree-row', role: 'treeitem', id: `cm${win.id}-${n.id}`, 'aria-level': depth(n), 'aria-selected': String(n.id === at), 'aria-expanded': kids(n.id).length ? String(opened.has(n.id)) : null, dataset: { key: n.id }, style: { paddingLeft: `${(depth(n) - 1) * 17 + 3}px` } }, h('span', { class: `twist${kids(n.id).length ? '' : ' none'}`, 'aria-hidden': 'true' }, opened.has(n.id) ? '−' : '+'), icon(n.ic, 16), h('span', null, n.name))));
      tree.setAttribute('aria-activedescendant', `cm${win.id}-${at}`); tree.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    }
    function go(id, keep) {
      if (!node(id) || (id === at && pane)) return; at = id; for (let n = node(id); n.up; n = node(n.up)) opened.add(n.up);
      if (!keep) { trail.splice(step + 1); trail.push(id); step = trail.length - 1; } draw(); show();
    }
    const walk = (d) => { if (trail[step + d]) { step += d; go(trail[step], true); } };
    const flip = (id, on = !opened.has(id)) => { if (on) opened.add(id); else { opened.delete(id); for (let n = node(at); n; n = node(n.up)) if (n.id === id && at !== id) { go(id); return; } } draw(); };
    win.scope.on(tree, 'click', (e) => { const r = e.target.closest('.tree-row'); if (!r) return; if (e.target.closest('.twist:not(.none)')) flip(r.dataset.key); else go(r.dataset.key); });
    win.scope.on(tree, 'dblclick', (e) => { const r = e.target.closest('.tree-row'); if (r && !e.target.closest('.twist') && kids(r.dataset.key).length) flip(r.dataset.key); });
    win.scope.on(tree, 'keydown', (e) => {
      const i = rows.findIndex((n) => n.id === at), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key], more = kids(at).length > 0;
      if (to !== undefined) { if (rows[to]) go(rows[to].id); } else if (e.key === 'ArrowRight') { if (more && !opened.has(at)) flip(at, true); else if (more) go(kids(at)[0].id); } else if (e.key === 'ArrowLeft') { if (more && opened.has(at)) flip(at, false); else if (node(at).up) go(node(at).up); } else if (e.key === 'Enter' && more) flip(at); else return;
      e.preventDefault(); e.stopPropagation();
    });
    win.setMenu(() => {
      const from = menus.of?.() || [], find = (l) => { const m = from.find((x) => x.label === l); return m ? (typeof m.items === 'function' ? m.items() : m.items) : []; }, save = find('&File').filter((x) => x.label && !/E&xit|Close/.test(x.label)), own = [...find('&Action').filter((x) => !/E&xit/.test(x.label || '')), ...(menus.list?.() || [])], trim = (l) => l.filter((x, i) => !x.sep || (i && i < l.length - 1));
      return [
        { label: '&File', items: [{ label: '&Disk Cleanup...', action: () => launch('cleanup') }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
        { label: '&Action', items: [...trim(own), ...(own.length ? [{ sep: true }] : []), ...save, ...(save.length ? [{ sep: true }] : []), { label: 'Open in its own &window', disabled: !node(at).show?.app, action: () => alone.click() }] },
        { label: '&View', items: [...trim(find('&View')), ...(find('&View').length ? [{ sep: true }] : []), { label: 'Console &Tree', checked: !tree.hidden, action: () => { tree.hidden = !tree.hidden; } }] },
        { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'manage' }) }] },
      ];
    });
    win.on('args', (a) => { if (a.show) go(a.show); });
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Console' }, back, next, up, h('span', { class: 'tool-sep' }), alone), h('div', { class: 'reg-main mmc' }, tree, side)); go(node(args.show) ? args.show : 'root');
    win.scope.add(() => pane?.dispose());
  },
});
