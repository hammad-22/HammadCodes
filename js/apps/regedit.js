// Registry Editor over the real settings of this Windows. A change takes effect
// at once, and a value the setting cannot hold is refused.
import { launch } from '../core/registry.js';
import { h, download } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { openMenu } from '../core/menu.js';
import { filed, typeOf, show, edit, parse, readReg, regFile, sortReg } from '../core/regkeys.js';
import { person } from '../content.js';

const machine = () => ({
  'HKEY_LOCAL_MACHINE\\HARDWARE\\Browser': { Identifier: navigator.userAgent, Language: navigator.language || '', Processors: navigator.hardwareConcurrency || 1, TouchPoints: navigator.maxTouchPoints || 0 },
  'HKEY_LOCAL_MACHINE\\HARDWARE\\Display': { Width: screen.width, Height: screen.height, ColorDepth: screen.colorDepth },
  'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion': { CurrentVersion: '5.1', ProductName: 'Microsoft Windows XP', RegisteredOwner: person.name },
});

export const app = {
  open(win, args, os) {
    const user = filed(settings.keys()), local = machine(), fixed = (path) => path in local;
    const paths = [...user.keys(), ...Object.keys(local)], opened = new Set(['', 'HKEY_CURRENT_USER', 'HKEY_CURRENT_USER\\Control Panel']);
    const values = (path) => (user.has(path) ? [...user.get(path)].sort((a, b) => a.localeCompare(b)).map((n) => [n, settings.get(n)]) : Object.entries(local[path] || {}));
    const below = (path) => [...new Set(paths.filter((p) => !path || p.startsWith(`${path}\\`)).map((p) => p.slice(path ? path.length + 1 : 0).split('\\')[0]))].sort().map((n) => (path ? `${path}\\${n}` : n));
    let at = 'HKEY_CURRENT_USER\\Control Panel\\Desktop', pick = '', query = '', rows = [];
    const tree = h('div', { class: 'folder-tree', role: 'tree', 'aria-label': 'Keys', tabIndex: 0, 'data-autofocus': '' });
    const grid = h('div', { class: 'reg-values', role: 'listbox', 'aria-label': 'Values', tabIndex: 0 }), status = h('div', { class: 'statusbar' }, h('span'));

    function drawTree() {
      rows = [];
      const add = (path, level) => {
        const kids = below(path), wide = opened.has(path);
        rows.push({ path, kids, wide, el: h('div', { class: 'tree-row', role: 'treeitem', id: `reg${win.id}-${rows.length}`, 'aria-level': level, 'aria-selected': String(path === at), 'aria-expanded': kids.length ? String(wide) : null, style: { paddingLeft: `${(level - 1) * 17 + 3}px` }, dataset: { path } }, h('span', { class: `twist${kids.length ? '' : ' none'}`, 'aria-hidden': 'true' }, kids.length ? (wide ? '−' : '+') : ''), icon(path ? (path === at ? 'folder-open' : 'folder') : 'computer', 16), h('span', null, path.split('\\').pop() || 'My Computer')) });
        if (wide) for (const k of kids) add(k, level + 1);
      };
      add('', 1); tree.replaceChildren(...rows.map((r) => r.el));
      const on = rows.find((r) => r.path === at)?.el; if (on) { tree.setAttribute('aria-activedescendant', on.id); on.scrollIntoView({ block: 'nearest' }); }
    }
    function drawValues() {
      const list = values(at); if (!list.some(([n]) => n === pick)) pick = '';
      grid.replaceChildren(h('div', { class: 'reg-row head', role: 'presentation' }, h('span', null, 'Name'), h('span', null, 'Type'), h('span', null, 'Data')),
        h('div', { class: 'reg-row', role: 'option', id: `rv${win.id}-d`, 'aria-selected': String(pick === ''), dataset: { name: '' } }, h('span', null, icon('text', 16), '(Default)'), h('span', null, 'REG_SZ'), h('span', null, '(value not set)')),
        ...list.map(([n, v]) => h('div', { class: 'reg-row', role: 'option', id: `rv${win.id}-${n}`, 'aria-selected': String(pick === n), dataset: { name: n } }, h('span', null, icon(typeOf(v) === 'REG_DWORD' ? 'calculator' : 'text', 16), n), h('span', null, typeOf(v)), h('span', null, show(v).slice(0, 300)))));
      grid.setAttribute('aria-activedescendant', `rv${win.id}-${pick || 'd'}`); grid.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
      status.firstChild.textContent = at ? `My Computer\\${at}` : 'My Computer';
    }
    const draw = () => { drawTree(); drawValues(); };
    const go = (path) => { at = path; pick = ''; draw(); };
    const flip = (path, open = !opened.has(path)) => { if (open) opened.add(path); else { opened.delete(path); if (at.startsWith(path ? `${path}\\` : '') && at !== path) at = path; } draw(); };
    const locked = () => !pick || fixed(at);

    async function modify() {
      if (locked()) return;
      const name = pick, now = settings.get(name);
      const text = await os.dialogs.prompt({ title: typeof now === 'boolean' || Number.isInteger(now) ? 'Edit DWORD Value' : 'Edit String', owner: win, text: `Value data for "${name}":`, value: edit(now), validate: (t) => { try { const v = parse(t, now); return settings.accepts(name, v) ? '' : 'This setting cannot hold that value.'; } catch (e) { return e.message; } } });
      if (text !== null && !win.closed) { settings.set(name, parse(text, now)); os.announce(`${name} changed.`); }
    }
    async function remove() {
      if (locked()) return; const name = pick;
      if (await os.dialogs.confirm({ title: 'Confirm Value Delete', owner: win, icon: 'warning', text: `Are you sure you want to delete "${name}"?\n\nWindows will go back to its standard value: ${show(settings.default(name)) || 'empty'}` })) settings.set(name, settings.default(name));
    }
    const copyName = () => navigator.clipboard?.writeText(at).then(() => os.announce('Key name copied.'), () => os.dialogs.error('Your browser did not allow copying.', 'Registry Editor', win));
    const branch = () => regFile(paths.filter((p) => !at || p === at || p.startsWith(`${at}\\`)).sort().map((p) => [p, values(p)])), nameHere = () => at.split('\\').pop() || 'Registry', REG = [{ label: 'Registration Files (*.reg)', exts: ['reg'] }];
    const save = () => download(`${nameHere()}.reg`, new Blob([branch()], { type: 'text/plain' }));
    async function put() { const to = await os.dialogs.file({ mode: 'save', title: 'Export Registry File', owner: win, folder: 'documents', name: `${nameHere()}.reg`, filters: REG, defaultExt: 'reg' }); if (!to || win.closed) return; try { os.vfs.write(to.parent, to.name, branch()); } catch (e) { os.dialogs.error(e.message, 'Registry Editor', win); } }
    /** Adds what a .reg file holds, after asking. Lines this Windows has no setting for are counted, never guessed at. */
    async function take(node) {
      const say = (text, ic = 'info') => os.dialogs.alert({ title: 'Registry Editor', owner: win, icon: ic, text }), found = readReg(node.content || ''); if (!found) { say(`Cannot import ${node.name}: The specified file is not a registration file.\n\nYou can only import registration files.`, 'error'); return; }
      if (!(await os.dialogs.confirm({ title: 'Registry Editor', owner: win, icon: 'question', text: `Are you sure you want to add the information in ${node.name} to the registry?`, buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) || win.closed) return;
      const { good, left } = sortReg(found, user, settings); for (const [n, v] of good) settings.set(n, v); draw();
      if (left) say(`${good.length ? `${good.length} value${good.length === 1 ? ' was' : 's were'} entered. ` : `Cannot import ${node.name}. `}${left} ${left === 1 ? 'value is' : 'values are'} not in this registry or cannot be held by it.`, 'warning'); else say(`Information in ${node.name} has been successfully entered into the registry.`);
    }
    const bring = async () => { const r = await os.dialogs.file({ mode: 'open', title: 'Import Registry File', owner: win, folder: 'documents', filters: [...REG, { label: 'All Files', exts: null }] }); if (r?.node && !win.closed) take(r.node); };
    // ---- Favorites: keys worth coming back to ----
    const favs = () => settings.get('regFavorites'), exists = (p) => p === '' || paths.some((x) => x === p || x.startsWith(`${p}\\`));
    const visit = (p) => { if (!exists(p)) { os.dialogs.error('Registry Editor cannot find this key. It may have been removed.', 'Registry Editor', win); return; } const parts = p.split('\\'); opened.add(''); parts.slice(0, -1).forEach((_, i) => opened.add(parts.slice(0, i + 1).join('\\'))); go(p); tree.focus(); };
    async function addFav() { const here = at, t = await os.dialogs.prompt({ title: 'Add to Favorites', owner: win, text: 'Favorite name:', value: here.split('\\').pop() || 'My Computer', validate: (v) => (!v.trim() ? 'Type a name.' : favs().some(([n]) => n.toLowerCase() === v.trim().toLowerCase()) ? 'There is already a favorite with that name.' : '') }); if (t?.trim()) settings.set('regFavorites', [...favs(), [t.trim().slice(0, 60), here]]); }
    async function dropFav() { const list = h('select', { class: 'field', size: 8, multiple: true, 'aria-label': 'Favorites', 'data-autofocus': '' }, favs().map(([n], i) => h('option', { value: i }, n))); await os.dialogs.modal({ title: 'Remove Favorites', owner: win, width: 300, build(w, done) { w.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'Select Favorite(s):'), list), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { const gone = new Set([...list.selectedOptions].map((o) => +o.value)); settings.set('regFavorites', favs().filter((_, i) => !gone.has(i))); done(true); } }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(false) }, 'Cancel'))); } }); }
    /** Goes through keys, then names and data, starting after the place we are at. */
    function next() {
      if (!query) { find(); return; }
      const all = [...paths].sort().flatMap((p) => [[p, ''], ...values(p).map(([n]) => [p, n])]), start = all.findIndex(([p, n]) => p === at && n === pick), has = (s) => s.toLowerCase().includes(query);
      const hit = [...all.slice(start + 1), ...all.slice(0, start + 1)].find(([p, n]) => (n ? has(n) || has(show(values(p).find(([x]) => x === n)[1])) : has(p.split('\\').pop())));
      if (!hit) { os.dialogs.alert({ title: 'Registry Editor', owner: win, text: 'Finished searching through the registry.' }); return; }
      const parts = hit[0].split('\\'); parts.slice(0, -1).forEach((_, i) => opened.add(parts.slice(0, i + 1).join('\\'))); opened.add('');
      [at, pick] = hit; draw(); (pick ? grid : tree).focus();
    }
    async function find() { const t = await os.dialogs.prompt({ title: 'Find', owner: win, text: 'Find what:', value: query, ok: 'Find Next' }); if (t?.trim() && !win.closed) { query = t.trim().toLowerCase(); next(); } }

    win.scope.on(tree, 'click', (e) => { const r = e.target.closest('.tree-row'); if (!r) return; if (e.target.closest('.twist:not(.none)')) flip(r.dataset.path); else if (r.dataset.path !== at) go(r.dataset.path); });
    win.scope.on(tree, 'dblclick', (e) => { const el = document.elementFromPoint(e.clientX, e.clientY), r = el?.closest('.twist:not(.none)') ? null : rows.find((x) => x.el === el?.closest('.tree-row')); if (r?.kids.length) flip(r.path); });
    win.scope.on(tree, 'keydown', (e) => {
      const i = rows.findIndex((r) => r.path === at), r = rows[i], to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); if (rows[to]) go(rows[to].path); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (r.kids.length && !r.wide) flip(at, true); else if (r.kids.length) go(r.kids[0]); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (r.wide && r.kids.length) flip(at, false); else if (at) go(at.split('\\').slice(0, -1).join('\\')); }
    });
    // Marked in place: drawing the rows again between two clicks would lose the double click.
    const choose = (n) => { pick = n; for (const r of grid.querySelectorAll('[role=option]')) { const on = r.dataset.name === n; r.setAttribute('aria-selected', String(on)); if (on) { grid.setAttribute('aria-activedescendant', r.id); r.scrollIntoView({ block: 'nearest' }); } } };
    win.scope.on(grid, 'pointerdown', (e) => { const r = e.target.closest('[role=option]'); if (r) choose(r.dataset.name); });
    win.scope.on(grid, 'dblclick', (e) => { if (e.target.closest('[role=option]')) modify(); });
    win.scope.on(grid, 'keydown', (e) => {
      const names = ['', ...values(at).map(([n]) => n)], i = names.indexOf(pick), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: names.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); if (names[to] !== undefined) choose(names[to]); } else if (e.key === 'Enter') { e.preventDefault(); modify(); } else if (e.key === 'Delete') { e.preventDefault(); remove(); }
    });
    const items = () => [{ label: '&Modify', bold: true, disabled: locked(), shortcut: 'Enter', action: modify }, { label: '&Delete', disabled: locked(), shortcut: 'Del', action: remove }];
    win.scope.on(grid, 'contextmenu', (e) => { e.preventDefault(); const r = e.target.closest('[role=option]') || grid.querySelector('[aria-selected=true]'), b = r.getBoundingClientRect(); choose(r.dataset.name); openMenu(items(), { x: e.clientX || b.left + 20, y: e.clientY || b.bottom }, { label: 'Value menu' }); });
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Import...', action: bring }, { label: '&Export...', action: put }, { label: '&Download a copy', action: save }, { sep: true }, { label: '&Print...', icon: 'print', shortcut: 'Ctrl+P', action: () => os.printText('Registry', regFile([[at, values(at)]])) }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [...items(), { sep: true }, { label: '&Copy Key Name', disabled: !at, action: copyName }, { sep: true }, { label: '&Find...', shortcut: 'Ctrl+F', action: find }, { label: 'Find Ne&xt', shortcut: 'F3', action: next }] },
      { label: '&View', items: [{ label: '&Status Bar', checked: !status.hidden, action: () => { status.hidden = !status.hidden; } }, { sep: true }, { label: '&Refresh', shortcut: 'F5', action: draw }] },
      { label: 'F&avorites', items: [{ label: '&Add to Favorites...', disabled: favs().length >= 20, action: addFav }, { label: '&Remove Favorite...', disabled: !favs().length, action: dropFav }, ...(favs().length ? [{ sep: true }] : []), ...favs().map(([n, p]) => ({ label: n.replace(/&/g, '&&'), action: () => visit(p) }))] },
      { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'undo' }) }, { sep: true }, { label: '&About Registry Editor', action: () => launch('winver') }] },
    ]);
    win.keys({ 'Mod+F': find, F3: next, F5: draw, 'Mod+P': () => os.printText('Registry', regFile([[at, values(at)]])) });
    for (const n of settings.keys()) win.scope.add(settings.on(n, () => { if (values(at).some(([x]) => x === n)) drawValues(); }));
    win.body.append(h('div', { class: 'reg-main' }, tree, grid), status); draw();
    const given = (a) => { const n = a.file && os.vfs.get(a.file); if (n) take(n); }; given(args); win.on('args', given);
  },
};
