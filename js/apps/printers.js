// Printers and Faxes. One printer is the visitor's own, through the browser's
// print window. The other writes plain text files, as XP's Generic / Text Only
// printer did when it was connected to FILE:.
import { dateTimeText } from '../core/region.js';
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { wizard, radio } from '../core/wizard.js';

const get = () => settings.get('printers'), put = (part) => settings.set('printers', { ...get(), ...part });
const test = (os, name) => h('article', { class: 'print-text' }, h('h1', null, 'Windows XP Printer Test Page'), h('p', null, 'If you can read this, the printer works.'), h('p', null, `Printer: ${name}`), h('p', null, `Printed: ${dateTimeText(Date.now())}`));

register({
  id: 'printers', name: 'Printers and Faxes', icon: 'print', category: 'System', width: 560, height: 380, minWidth: 300, minHeight: 280, single: true, keywords: 'print paper pdf',
  open(win, args, os) {
    let sel = get().def;
    const pane = h('nav', { class: 'task-pane', 'aria-label': 'Task pane' }), list = h('div', { class: 'drives', role: 'listbox', 'aria-label': 'Printers', tabIndex: 0, 'data-autofocus': '' });
    const all = () => [{ id: 'web', name: 'Your printer', port: 'Opens the print window of your browser' }, ...(get().text ? [{ id: 'text', name: get().text, port: 'Saves a text file in My Documents' }] : [])];
    const one = () => all().find((p) => p.id === sel) || all()[0];
    const setDefault = () => put({ def: one().id }), testPage = () => os.print(test(os, one().name), 'Test Page', one().id);
    async function remove() { if (await os.dialogs.confirm({ title: 'Printers', owner: win, icon: 'question', text: `Are you sure you want to delete the printer "${get().text}"?` })) { sel = 'web'; settings.set('printers', { text: '', def: 'web' }); } }
    async function rename() { const n = await os.dialogs.prompt({ title: 'Rename Printer', owner: win, text: 'Printer name:', value: get().text }); if (n?.trim()) put({ text: n.trim().slice(0, 40) }); }
    const items = () => [{ label: 'Set as De&fault Printer', checked: get().def === one().id, action: setDefault }, { label: 'Print &Test Page', icon: 'print', action: testPage }, { sep: true }, { label: '&Delete', disabled: one().id === 'web', action: remove }, { label: 'Rena&me', disabled: one().id === 'web', action: rename }];
    const link = (label, ic, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, label));
    const box = (title, ...kids) => h('details', { class: 'pane-box', open: true }, h('summary', null, title), h('div', null, kids));
    function draw() {
      sel = one().id; const p = one(), def = get().def;
      list.replaceChildren(h('section', null, h('div', null, all().map((x) => h('div', { class: 'drive', role: 'option', id: `pr${win.id}-${x.id}`, 'aria-selected': String(x.id === sel), dataset: { id: x.id } }, h('span', { class: 'printer-icon' }, icon('print', 48), x.id === def ? icon('success', 16) : ''), h('span', null, h('b', null, x.name), h('small', null, x.id === def ? 'Default printer' : 'Ready')))))));
      list.setAttribute('aria-activedescendant', `pr${win.id}-${sel}`);
      pane.replaceChildren(box('Printer Tasks', link('Add a printer', 'print', () => launch('addprinter')), def === sel ? null : link('Set as default printer', 'success', setDefault), link('Print a test page', 'text', testPage), sel === 'web' ? null : [link('Rename this printer', 'text', rename), link('Delete this printer', 'delete', remove)]), box('See Also', link('Control Panel', 'control', () => launch('control'))), box('Details', h('p', { class: 'pane-info' }, h('b', null, p.name), h('br'), p.port)));
    }
    list.addEventListener('pointerdown', (e) => { const o = e.target.closest('.drive'); if (o && o.dataset.id !== sel) { sel = o.dataset.id; draw(); } });
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); os.menu(items(), { x: e.clientX, y: e.clientY }, { label: 'Printer' }); });
    list.addEventListener('keydown', (e) => { if (e.key === 'Delete' && sel === 'text') { e.preventDefault(); remove(); return; } if (!e.key.startsWith('Arrow') && !['Home', 'End'].includes(e.key)) return; e.preventDefault(); const l = all(), first = ['ArrowUp', 'ArrowLeft', 'Home'].includes(e.key); sel = (first ? l[0] : l.at(-1)).id; draw(); });
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Add Printer...', action: () => launch('addprinter') }, { sep: true }, ...items(), { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    win.scope.add(settings.on('printers', draw)); win.body.append(h('div', { class: 'explorer-main' }, pane, list)); draw();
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
