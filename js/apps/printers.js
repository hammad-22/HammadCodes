// Printers and Faxes. One printer is the visitor's own, through the browser's
// print window. The other writes plain text files, as XP's Generic / Text Only
// printer did when it was connected to FILE:.
import { dateTimeText } from '../core/region.js';
import { register, launch } from '../core/registry.js';
import { h, formatBytes } from '../core/util.js';
import { pageSetup } from '../shell/paper.js';
import { panelBars } from '../shell/navbars.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { wizard, radio } from '../core/wizard.js';

const get = () => settings.get('printers'), put = (part) => settings.set('printers', { ...get(), ...part });
const test = (os, name) => h('article', { class: 'print-text' }, h('h1', null, 'Windows XP Printer Test Page'), h('p', null, 'If you can read this, the printer works.'), h('p', null, `Printer: ${name}`), h('p', null, `Printed: ${dateTimeText(Date.now())}`));

register({
  id: 'printers', name: 'Printers and Faxes', icon: 'print', category: 'System', width: 640, height: 460, minWidth: 300, minHeight: 280, single: true, keywords: 'print paper pdf',
  open(win, args, os) {
    let sel = get().def, view = 'tiles'; win.branded = true;
    const viewItems = () => [['tiles', 'Tile&s'], ['icons', 'Ico&ns']].map(([k, label]) => ({ label, radio: view === k, action: () => { view = k; draw(); } }));
    const pane = h('nav', { class: 'task-pane', 'aria-label': 'Task pane' }), list = h('div', { class: 'drives', role: 'listbox', 'aria-label': 'Printers', tabIndex: 0, 'data-autofocus': '' });
    const all = () => [{ id: 'web', name: 'Your printer', port: 'Opens the print window of your browser' }, ...(get().text ? [{ id: 'text', name: get().text, port: 'Saves a text file in My Documents' }] : [])];
    const one = () => all().find((p) => p.id === sel) || all()[0];
    const setDefault = () => put({ def: one().id }), testPage = () => os.print(test(os, one().name), 'Test Page', one().id);
    async function remove() { if (queue.of('text').length) { os.dialogs.error('This printer still has documents to print. Cancel them first, or wait until they are done.', 'Printers', win); return; } if (await os.dialogs.confirm({ title: 'Printers', owner: win, icon: 'question', text: `Are you sure you want to delete the printer "${get().text}"?` })) { sel = 'web'; settings.set('printers', { text: '', def: 'web' }); } }
    async function rename() { const n = await os.dialogs.prompt({ title: 'Rename Printer', owner: win, text: 'Printer name:', value: get().text }); if (n?.trim()) put({ text: n.trim().slice(0, 40) }); }
    const queue = os.printQueue, open = () => launch('printqueue', { printer: one().id }), held = () => queue.paused(one().id);
    const state = (id) => { const n = queue.of(id).length; return [queue.paused(id) ? 'Paused' : id === get().def ? 'Default printer' : 'Ready', n ? `${n} waiting` : ''].filter(Boolean).join(', '); };
    const items = () => [{ label: '&Open', bold: true, action: open }, { sep: true }, { label: held() ? 'R&esume Printing' : 'P&ause Printing', action: () => queue.pause(one().id) }, { label: '&Cancel All Documents', disabled: !queue.of(one().id).length, action: () => queue.clear(one().id) }, { sep: true }, { label: 'Set as De&fault Printer', checked: get().def === one().id, action: setDefault }, { label: 'Print &Test Page', icon: 'print', action: testPage }, { sep: true }, { label: '&Delete', disabled: one().id === 'web', action: remove }, { label: 'Rena&me', disabled: one().id === 'web', action: rename }];
    const link = (label, ic, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, label));
    const box = (title, ...kids) => h('details', { class: 'pane-box', open: true }, h('summary', null, title), h('div', null, kids));
    function draw() {
      sel = one().id; const p = one(), def = get().def;
      list.replaceChildren(h('section', null, h('div', null, all().map((x) => h('div', { class: 'drive', role: 'option', id: `pr${win.id}-${x.id}`, 'aria-selected': String(x.id === sel), dataset: { id: x.id } }, h('span', { class: 'printer-icon' }, icon('print', 48), x.id === def ? icon('success', 16) : ''), h('span', null, h('b', null, x.name), h('small', null, state(x.id))))))));
      list.setAttribute('aria-activedescendant', `pr${win.id}-${sel}`); list.dataset.view = view; status.firstChild.textContent = `${all().length} object${all().length === 1 ? '' : 's'}`;
      pane.replaceChildren(box('Printer Tasks', link('Add a printer', 'print', () => launch('addprinter')), def === sel ? null : link('Set as default printer', 'success', setDefault), link('See what\'s printing', 'print', open), link(held() ? 'Resume printing' : 'Pause printing', 'print', () => queue.pause(one().id)), link('Print a test page', 'text', testPage), sel === 'web' ? null : [link('Rename this printer', 'text', rename), link('Delete this printer', 'delete', remove)]), box('See Also', link('Control Panel', 'control', () => launch('control'))), box('Details', h('p', { class: 'pane-info' }, h('b', null, p.name), h('br'), p.port)));
    }
    list.addEventListener('pointerdown', (e) => { const o = e.target.closest('.drive'); if (o && o.dataset.id !== sel) { sel = o.dataset.id; draw(); } });
    list.addEventListener('dblclick', (e) => { if (document.elementFromPoint(e.clientX, e.clientY)?.closest('.drive')) open(); });
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); os.menu(items(), { x: e.clientX, y: e.clientY }, { label: 'Printer' }); });
    list.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); open(); return; } if (e.key === 'Delete' && sel === 'text') { e.preventDefault(); remove(); return; } if (!e.key.startsWith('Arrow') && !['Home', 'End'].includes(e.key)) return; e.preventDefault(); const l = all(), first = ['ArrowUp', 'ArrowLeft', 'Home'].includes(e.key); sel = (first ? l[0] : l.at(-1)).id; draw(); });
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Add Printer...', action: () => launch('addprinter') }, { sep: true }, ...items(), { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&View', items: [...viewItems(), { sep: true }, { label: '&Refresh', shortcut: 'F5', action: draw }] },
      { label: '&Tools', items: [{ label: '&Search...', icon: 'search', action: () => launch('search') }, { sep: true }, { label: 'Folder &Options...', action: () => launch('folderopts') }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'print' }) }] },
    ]);
    const status = h('div', { class: 'statusbar', role: 'status' }, h('span')), bars = panelBars(os, win, viewItems);
    win.keys({ Backspace: (e) => { if (e.target !== list) return false; launch('control'); }, F5: draw });
    win.scope.add(settings.on('printers', draw)); win.scope.on(queue, 'change', draw);
    win.body.append(...bars, h('div', { class: 'explorer-main' }, pane, list), status); draw();
  },
});

register({
  id: 'printqueue', name: 'Print Queue', icon: 'print', category: null, width: 540, height: 240, minWidth: 300, minHeight: 200, single: true,
  open(win, args, os) {
    const queue = os.printQueue; let at = 'web', sel = null, bar = true; const list = h('div', { class: 'ox-list queue', role: 'listbox', 'aria-label': 'Documents', tabIndex: 0, 'data-autofocus': '' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const jobs = () => queue.of(at), one = () => jobs().find((j) => j.id === sel), named = () => (at === 'text' ? get().text : 'Your printer');
    function draw() {
      if (at === 'text' && !get().text) { win.close(); return; }
      if (!one()) sel = jobs()[0]?.id ?? null; win.setTitle(`${named()}${queue.paused(at) ? ' - Paused' : ''}`);
      list.replaceChildren(...jobs().map((j) => h('div', { role: 'option', class: 'ox-row', id: `pq${win.id}-${j.id}`, dataset: { id: j.id }, 'aria-selected': String(j.id === sel) }, icon('text', 16), [j.title, queue.status(j), j.owner, formatBytes(j.size), dateTimeText(j.at)].map((c) => h('span', { title: c }, c)))));
      if (sel) list.setAttribute('aria-activedescendant', `pq${win.id}-${sel}`); else list.removeAttribute('aria-activedescendant'); const n = jobs().length; status.hidden = !bar; status.firstChild.textContent = `${n} document${n === 1 ? '' : 's'} in queue`;
    }
    const job = () => { const j = one(), off = !j || j.printing; return [{ label: '&Pause', disabled: off || j.held, action: () => queue.hold(j.id, true) }, { label: 'R&esume', disabled: off || !j.held, action: () => queue.hold(j.id, false) }, { label: '&Cancel', shortcut: 'Del', disabled: !j, action: () => queue.cancel(j.id) }]; };
    const pick = (e) => { const o = e.target.closest('.ox-row'); if (o) { sel = +o.dataset.id; draw(); } return o; };
    list.addEventListener('click', pick); list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (pick(e)) os.menu(job(), { x: e.clientX, y: e.clientY }, { label: 'Document' }); });
    list.addEventListener('keydown', (e) => { const l = jobs(), i = l.findIndex((j) => j.id === sel), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: l.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (l[to]) { sel = l[to].id; draw(); } } else if (e.key === 'Delete' && one()) { e.preventDefault(); queue.cancel(sel); } });
    win.setMenu(() => [
      { label: '&Printer', items: [{ label: 'Set As De&fault Printer', checked: get().def === at, action: () => put({ def: at }) }, { label: 'Page Set&up...', action: () => pageSetup(os, win) }, { sep: true }, { label: 'P&ause Printing', checked: queue.paused(at), action: () => queue.pause(at) }, { label: 'Cance&l All Documents', disabled: !jobs().length, action: () => queue.clear(at) }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Document', items: job() },
      { label: '&View', items: [{ label: 'Status &Bar', checked: bar, action: () => { bar = !bar; draw(); } }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'print' }) }] },
    ]);
    const show = (a) => { at = a.printer === 'text' && get().text ? 'text' : 'web'; sel = null; draw(); };
    win.scope.on(queue, 'change', draw); win.scope.add(settings.on('printers', draw)); win.on('args', show);
    win.body.append(h('div', { class: 'ox-main' }, h('div', { class: 'ox-cols queue', 'aria-hidden': 'true' }, ['Document Name', 'Status', 'Owner', 'Size', 'Submitted'].map((t) => h('span', null, t))), list), status); show(args);
  },
});

register({
  id: 'addprinter', name: 'Add Printer Wizard', icon: 'print', category: null, width: 480, height: 370, minWidth: 300, minHeight: 330, resizable: false, single: true,
  open(win, args, os) {
    let kind = 'text', def = 'no', page = 'no'; const name = h('input', { class: 'field', id: `ap-${win.id}`, type: 'text', maxLength: 40, autocomplete: 'off', value: get().text || 'Generic / Text Only' }), err = h('p', { class: 'hint', role: 'alert' });
    const title = () => (kind === 'text' ? name.value.trim() : 'Your printer');
    wizard(win, [
      () => [h('h2', null, 'Welcome to the Add Printer Wizard'), h('p', null, 'This wizard helps you choose where Windows prints.'), h('p', null, 'To continue, click Next.')],
      () => [h('h2', null, 'Local or connected printer'), h('p', null, 'Which printer do you want to use?'), radio('kind', 'text', 'Generic / Text Only, which saves text files in My Documents', kind === 'text', (v) => { kind = v; }), radio('kind', 'web', 'The printer connected to your real computer', kind === 'web', (v) => { kind = v; })],
      () => ({ body: [h('h2', null, 'Name your printer'), kind === 'text' ? [h('label', { for: name.id }, 'Printer name:'), name, err] : h('p', null, 'This one is called "Your printer".'), h('fieldset', { class: 'plain' }, h('legend', null, 'Do you want to use it as the default printer?'), radio('def', 'yes', 'Yes', def === 'yes', (v) => { def = v; }), radio('def', 'no', 'No', def === 'no', (v) => { def = v; }))].flat(), ok: () => { if (title()) return true; err.textContent = 'Type a name for the printer.'; name.focus(); return false; } }),
      () => [h('h2', null, 'Print test page'), h('p', null, 'Do you want to print a test page?'), radio('page', 'yes', 'Yes', page === 'yes', (v) => { page = v; }), radio('page', 'no', 'No', page === 'no', (v) => { page = v; })],
      () => [h('h2', null, 'Completing the Add Printer Wizard'), h('dl', { class: 'wizard-sum' }, [['Name', title()], ['Default', def === 'yes' ? 'Yes' : 'No'], ['Test page', page === 'yes' ? 'Yes' : 'No']].flatMap(([a, b]) => [h('dt', null, `${a}:`), h('dd', null, b)])), h('p', null, 'To close this wizard, click Finish.')],
    ], () => {
      put({ ...(kind === 'text' ? { text: title() } : {}), ...(def === 'yes' ? { def: kind } : {}) });
      launch('printers'); if (page === 'yes') os.print(test(os, title()), 'Test Page', kind);
    });
  },
});
