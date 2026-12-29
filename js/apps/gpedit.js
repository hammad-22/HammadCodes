// Group Policy (gpedit.msc): XP's console for limits on this computer. What each
// setting does is asked for in js/core/policy.js wherever it applies.
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { launch } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { tabs } from '../core/tabs.js';

const TREE = [
  ['root', null, 'Local Computer Policy', 'admintools'],
  ['computer', 'root', 'Computer Configuration', 'computer'], ['cwin', 'computer', 'Windows Settings', 'folder'], ['csec', 'cwin', 'Security Settings', 'shield'], ['clocal', 'csec', 'Local Policies', 'folder'], ['options', 'clocal', 'Security Options', 'folder'],
  ['user', 'root', 'User Configuration', 'users'], ['uadm', 'user', 'Administrative Templates', 'folder'],
  ['parts', 'uadm', 'Windows Components', 'folder'], ['ie', 'parts', 'Internet Explorer', 'folder'],
  ['start', 'uadm', 'Start Menu and Taskbar', 'folder'], ['desk', 'uadm', 'Desktop', 'folder'], ['panel', 'uadm', 'Control Panel', 'folder'], ['display', 'panel', 'Display', 'folder'],
  ['system', 'uadm', 'System', 'folder'], ['keys', 'system', 'Ctrl+Alt+Del Options', 'folder'],
].map(([id, up, name, ic]) => ({ id, up, name, ic }));
const node = (id) => TREE.find((n) => n.id === id), kids = (id) => TREE.filter((n) => n.up === id), depth = (n) => (n.up ? depth(node(n.up)) + 1 : 1);

/** { id, at, name, text } and, when it needs words too, `ask` with the name of the box, and `long` for a large one. */
export const POLICIES = [
  ['logonTitle', 'options', 'Interactive logon: Message title for users attempting to log on', 'The title of the message that people see after they choose their name.', { ask: 'Message title:' }],
  ['logonText', 'options', 'Interactive logon: Message text for users attempting to log on', 'A message that people have to close before the desktop appears, such as the rules for this computer.', { ask: 'Message text:', long: true }],
  ['ieTitle', 'ie', 'Browser Title', 'Adds "provided by" and a name of yours to the title bar of Internet Explorer.', { ask: 'Title Bar Text:' }],
  ['noRecent', 'start', 'Remove Documents menu from Start Menu', 'Takes the list of documents you opened last off the Start menu.'],
  ['noSearch', 'start', 'Remove Search menu from Start Menu', 'Takes Search off the Start menu. It can still be opened from a folder window.'],
  ['noHelp', 'start', 'Remove Help menu from Start Menu', 'Takes Help and Support off the Start menu. F1 still opens it.'],
  ['noRun', 'start', 'Remove Run menu from Start Menu', 'Takes Run off the Start menu. Its shortcut and New Task in Task Manager stop working too.'],
  ['noLogOff', 'start', 'Remove Logoff on the Start Menu', 'Takes Log Off off the Start menu.'],
  ['noClose', 'start', 'Remove and prevent access to the Shut Down command', 'Takes Turn Off Computer off the Start menu, and nobody can turn the computer off, restart it or put it on standby from the desktop.'],
  ['noClock', 'start', 'Remove Clock from the system notification area', 'Hides the clock in the corner of the taskbar, whatever Taskbar Properties say.'],
  ['noIcons', 'desk', 'Hide and disable all items on the desktop', 'Hides every icon on the desktop. The files stay in the Desktop folder.'],
  ['noBin', 'desk', 'Remove Recycle Bin icon from desktop', 'Hides the Recycle Bin on the desktop. Deleted files still go there, and My Computer and folder windows still lead to it.'],
  ['noControl', 'panel', 'Prohibit access to the Control Panel', 'Control Panel and the windows it holds do not open.'],
  ['noDisplay', 'display', 'Remove Display in Control Panel', 'Display Properties does not open, from Control Panel or from the desktop.'],
  ['noWallpaper', 'display', 'Prevent changing wallpaper', 'The background stays as it is. Display Properties shows it, but does not change it.'],
  ['noCmd', 'system', 'Prevent access to the command prompt', 'The Command Prompt does not open, and batch files do not run.'],
  ['noRegedit', 'system', 'Prevent access to registry editing tools', 'Registry Editor does not open.'],
  ['noPrograms', 'system', 'Don\'t run specified Windows applications', 'The programs you name do not open. Use the file names that Task Manager shows, such as winmine.exe, with a space or a comma between them.', { ask: 'List of disallowed applications:', long: true }],
  ['noTaskMgr', 'keys', 'Remove Task Manager', 'Task Manager does not open, not even with Ctrl+Alt+Del.'],
].map(([id, at, name, text, more]) => ({ id, at, name, text, ...more }));

const STATE = { on: 'Enabled', off: 'Disabled' }, stateOf = (id) => settings.get('policies')[id] || {}, said = (p) => STATE[stateOf(p.id).state] || 'Not configured';
function put(id, state, value) { const all = { ...settings.get('policies') }; delete all[id]; if (state) all[id] = { state, ...(state === 'on' && value ? { value } : {}) }; settings.set('policies', all); }

export const app = {
  open(win, args, os) {
    const open = new Set(TREE.map((n) => n.id)), trail = []; let at = 'root', step = -1, rows = [], pick = 0, shown = [], extended = true;
    const tree = h('div', { class: 'folder-tree', role: 'tree', 'aria-label': 'Console tree', tabIndex: 0, 'data-autofocus': '' }), side = h('div', { class: 'gp-side', 'aria-live': 'polite' }), grid = h('div', { class: 'reg-values mmc-list', role: 'listbox', tabIndex: 0, 'aria-label': 'Settings', style: { '--cols': 'minmax(150px, 1fr) 8.6em' } }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 16)), back = tool('Back', 'back', () => walk(-1)), next = tool('Forward', 'forward', () => walk(1)), up = tool('Up One Level', 'up', () => go(node(at).up)), props = tool('Properties', 'settings', () => act());

    function list(keep) {
      if (!keep) pick = 0; shown = [...kids(at).map((n) => ({ node: n })), ...POLICIES.filter((p) => p.at === at).map((p) => ({ policy: p }))];
      grid.replaceChildren(h('div', { class: 'reg-row head', role: 'presentation' }, h('span', null, shown.some((x) => x.policy) ? 'Setting' : 'Name'), h('span', null, shown.some((x) => x.policy) ? 'State' : '')), ...shown.map((x, i) => h('div', { class: 'reg-row', role: 'option', id: `gp${win.id}-${i}`, 'aria-selected': String(i === pick), dataset: { i } }, h('span', { title: (x.policy || x.node).name }, icon(x.node ? x.node.ic : 'text', 16), (x.policy || x.node).name), h('span', null, x.policy ? said(x.policy) : ''))));
      grid.setAttribute('aria-activedescendant', `gp${win.id}-${pick}`); const n = POLICIES.filter((p) => p.at === at).length; status.firstChild.textContent = n ? `${n} setting${n === 1 ? '' : 's'}` : `${shown.length} item${shown.length === 1 ? '' : 's'}`; tell();
    }
    function tell() {
      const x = shown[pick]; side.hidden = !extended; props.disabled = !x?.policy; grid.querySelector('.reg-row[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
      side.replaceChildren(...(x?.policy ? [h('h2', null, x.policy.name), h('div', null, 'Display ', h('button', { type: 'button', class: 'text-link', onclick: () => edit(x.policy) }, 'Properties')), h('p', null, 'Requirements:\nAt least Microsoft Windows XP'), h('p', null, `Description:\n${x.policy.text}`)] : [h('h2', null, node(at).name), h('p', null, 'Select an item to view its description.')]));
    }
    const mark = (i) => { pick = i; [...grid.querySelectorAll('[role=option]')].forEach((e, k) => e.setAttribute('aria-selected', String(k === i))); grid.setAttribute('aria-activedescendant', `gp${win.id}-${i}`); tell(); };
    const act = () => { const x = shown[pick]; if (x?.policy) edit(x.policy); else if (x) { go(x.node.id); grid.focus(); } };

    /** The sheet of one setting. Previous and Next keep what was chosen, as Apply does. */
    function edit(first) {
      os.dialogs.modal({ title: `${first.name} Properties`, owner: win, width: 440, build(w, done) {
        const all = POLICIES.filter((p) => p.at === first.at); let p = first, draft, t; const body = h('div');
        const load = () => { const s = stateOf(p.id); draft = { state: s.state || '', value: s.value || '' }; }, dirty = () => { const s = stateOf(p.id); return draft.state !== (s.state || '') || (draft.state === 'on' && draft.value !== (s.value || '')); };
        const apply = h('button', { type: 'button', class: 'btn', onclick: () => { save(); } }, 'Apply'), changed = () => { apply.disabled = !dirty(); };
        const save = () => { if (p.ask && draft.state === 'on' && !draft.value.trim()) { os.dialogs.error(`Type something in "${p.ask.replace(':', '')}" first.`, 'Group Policy', w); return false; } if (dirty()) put(p.id, draft.state, draft.value.trim()); load(); changed(); return true; };
        const setting = () => {
          const words = p.ask && h(p.long ? 'textarea' : 'input', { class: 'field', id: `gpv-${w.id}`, maxLength: p.long ? 1000 : 120, autocomplete: 'off', spellcheck: false, disabled: draft.state !== 'on', oninput: () => { draft.value = words.value; changed(); } }); if (words) words.value = draft.value;
          return h('div', { class: 'prop-sheet gp-sheet' }, h('h3', null, icon('text', 32), p.name), h('div', null, [['', 'Not Configured'], ['on', 'Enabled'], ['off', 'Disabled']].map(([v, label]) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name: `gp-${w.id}`, checked: draft.state === v, onchange: () => { draft.state = v; if (words) words.disabled = v !== 'on'; changed(); } }), ` ${label}`))),
            words ? h('div', null, h('label', { for: words.id }, p.ask), words) : null, h('p', { class: 'hint' }, 'Supported on: At least Microsoft Windows XP'), steps());
        };
        const move = (d) => { if (!save()) return; p = all[all.indexOf(p) + d]; load(); draw(); body.querySelector('input:checked')?.focus(); };
        const steps = () => h('div', { class: 'gp-steps' }, h('button', { type: 'button', class: 'btn', disabled: all[0] === p, onclick: () => move(-1) }, 'Previous Setting'), h('button', { type: 'button', class: 'btn', disabled: all.at(-1) === p, onclick: () => move(1) }, 'Next Setting'));
        const draw = () => { w.setTitle(`${p.name} Properties`); t = tabs([{ id: 'setting', label: 'Setting', build: setting }, { id: 'explain', label: 'Explain', build: () => h('div', { class: 'prop-sheet gp-sheet' }, h('h3', null, icon('help', 32), p.name), h('p', null, `${p.text}\n\nIf you turn this setting off or do not configure it, Windows works as usual.\n\nIt does not count in Safe Mode.`), steps()) }], { label: 'Setting' }); body.replaceChildren(t.strip, t.panel); changed(); };
        load(); draw(); w.body.append(body, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => { if (save()) done(true); } }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel'), apply));
      } });
    }

    // ---- The tree ----
    function draw() {
      const l = []; const add = (n) => { l.push(n); if (open.has(n.id)) kids(n.id).forEach(add); }; add(node('root')); rows = l;
      tree.replaceChildren(...l.map((n) => h('div', { class: 'tree-row', role: 'treeitem', id: `gt${win.id}-${n.id}`, 'aria-level': depth(n), 'aria-selected': String(n.id === at), 'aria-expanded': kids(n.id).length ? String(open.has(n.id)) : null, dataset: { key: n.id }, style: { paddingLeft: `${(depth(n) - 1) * 17 + 3}px` } }, h('span', { class: `twist${kids(n.id).length ? '' : ' none'}`, 'aria-hidden': 'true' }, open.has(n.id) ? '−' : '+'), icon(n.ic, 16), h('span', null, n.name))));
      tree.setAttribute('aria-activedescendant', `gt${win.id}-${at}`); tree.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); back.disabled = step <= 0; next.disabled = step >= trail.length - 1; up.disabled = !node(at).up;
    }
    function go(id, keep) { if (!node(id) || (id === at && trail.length)) return; at = id; for (let n = node(id); n.up; n = node(n.up)) open.add(n.up); if (!keep) { trail.splice(step + 1); trail.push(id); step = trail.length - 1; } draw(); list(); }
    const walk = (d) => { if (trail[step + d]) { step += d; go(trail[step], true); } }, flip = (id, on = !open.has(id)) => { if (on) open.add(id); else { open.delete(id); for (let n = node(at); n; n = node(n.up)) if (n.id === id && at !== id) { go(id); return; } } draw(); };
    win.scope.on(tree, 'click', (e) => { const r = e.target.closest('.tree-row'); if (!r) return; if (e.target.closest('.twist:not(.none)')) flip(r.dataset.key); else go(r.dataset.key); });
    win.scope.on(tree, 'keydown', (e) => {
      const i = rows.findIndex((n) => n.id === at), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key], more = kids(at).length > 0;
      if (to !== undefined) { if (rows[to]) go(rows[to].id); } else if (e.key === 'ArrowRight' && more) { if (open.has(at)) go(kids(at)[0].id); else flip(at, true); } else if (e.key === 'ArrowLeft') { if (more && open.has(at)) flip(at, false); else if (node(at).up) go(node(at).up); } else return;
      e.preventDefault(); e.stopPropagation();
    });
    const from = (e) => e.target.closest('[role=option]'), actions = () => { const x = shown[pick]; if (!x) return []; return x.node ? [{ label: '&Open', bold: true, action: act }] : [...[['', '&Not Configured'], ...(x.policy.ask ? [] : [['on', '&Enabled']]), ['off', '&Disabled']].map(([v, label]) => ({ label, radio: (stateOf(x.policy.id).state || '') === v, action: () => put(x.policy.id, v) })), { sep: true }, { label: 'P&roperties', bold: true, shortcut: 'Enter', action: act }]; };
    win.scope.on(grid, 'pointerdown', (e) => { if (from(e)) mark(+from(e).dataset.i); }); win.scope.on(grid, 'dblclick', (e) => { if (from(e)) act(); });
    win.scope.on(grid, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (e.button === 2 && !from(e)) return; const r = grid.querySelector('[aria-selected="true"]')?.getBoundingClientRect(); if (r) os.menu(actions(), e.button === 2 ? { x: e.clientX, y: e.clientY } : { x: r.left + 20, y: r.bottom }, { label: 'Setting' }); });
    win.scope.on(grid, 'keydown', (e) => { const to = { ArrowDown: pick + 1, ArrowUp: pick - 1, Home: 0, End: shown.length - 1 }[e.key]; if (to !== undefined) { if (shown[to]) mark(to); } else if (e.key === 'Enter') act(); else if (e.key === 'Backspace' && node(at).up) go(node(at).up); else return; e.preventDefault(); });
    win.scope.on(settings, 'policies', () => list(true));

    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Turn Off All Policies...', disabled: !Object.keys(settings.get('policies')).length, action: async () => { if (await os.dialogs.confirm({ title: 'Group Policy', owner: win, icon: 'question', text: 'Every setting goes back to Not Configured. Do you want to continue?' })) settings.set('policies', {}); } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Action', items: () => actions() },
      { label: '&View', items: [{ label: '&Extended', radio: extended, action: () => { extended = true; tell(); } }, { label: '&Standard', radio: !extended, action: () => { extended = false; tell(); } }, { sep: true }, { label: 'Console &Tree', checked: !tree.hidden, action: () => { tree.hidden = !tree.hidden; } }] },
      { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'policy' }) }] },
    ]);
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Console' }, back, next, up, h('span', { class: 'tool-sep' }), props), h('div', { class: 'reg-main mmc' }, tree, h('div', { class: 'gp-pane' }, side, grid)), status); go(args.show || 'root'); win.on('args', (a) => a.show && go(a.show));
  },
};
