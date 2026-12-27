// System Restore, Add or Remove Programs, and Fonts.
import { panelBars } from '../shell/navbars.js';
import { register, launch, everyApp, isRemovable } from '../core/registry.js';
import { h, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { dress, wizard } from '../core/wizard.js';
import { points, savePoint, applyPoint } from '../core/restore.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);

// ---- System Restore ----
register({
  id: 'restore', name: 'System Restore', icon: 'restore', category: 'System', width: 540, height: 400, minWidth: 300, minHeight: 340, resizable: false, single: true, keywords: 'undo changes backup checkpoint rstrui',
  open(win, args, os) {
    let page = settings.get('restoreOff') ? 'off' : 'welcome', mode = 'restore', chosen = null; const body = h('div', { class: 'wizard' });
    const back = btn('Back', () => { page = page === 'confirm' ? 'pick' : 'welcome'; draw(); }), next = btn('Next', () => forward(), { class: 'btn default', 'data-autofocus': '' }), cancel = btn('Cancel', () => win.close());
    const name = h('input', { class: 'field', id: `rp-${win.id}`, maxLength: 60, autocomplete: 'off' });
    const radio = (id, label) => { const r = h('input', { type: 'radio', name: `rm-${win.id}`, checked: mode === id }); r.addEventListener('change', () => { mode = id; }); return h('label', { class: 'check-row' }, r, ` ${label}`); };
    const pages = {
      off: () => [h('h2', null, 'System Restore is turned off'), h('p', null, 'Windows is not keeping restore points on this computer, so there is nothing to go back to.'), h('p', null, 'To turn it on, choose Settings and clear the box on the System Restore page.')],
      welcome: () => [h('h2', null, 'Welcome to System Restore'), h('p', null, 'System Restore can put your files, desktop and settings back the way they were at an earlier time.'), h('p', null, 'Windows makes a restore point the first time you sign in each day. You can also make your own.'), h('fieldset', { class: 'plain' }, h('legend', null, 'To begin, choose what you want to do:'), radio('restore', 'Put my computer back to an earlier time'), radio('create', 'Create a restore point'))],
      pick: () => { const list = points(); if (!list.some((p) => p.at === chosen?.at)) chosen = list[0] || null; return [h('h2', null, 'Select a restore point'), list.length ? h('div', { class: 'wizard-list scroll', role: 'radiogroup', 'aria-label': 'Restore points' }, list.map((p) => { const r = h('input', { type: 'radio', name: `rl-${win.id}`, checked: p.at === chosen.at }); r.addEventListener('change', () => { chosen = p; }); return h('label', { class: 'check-row' }, r, h('span', null, p.name), h('small', null, formatDate(p.at))); })) : h('p', null, 'There are no restore points yet. Go back and create one.')]; },
      create: () => [h('h2', null, 'Create a restore point'), h('p', null, 'The date and time are added for you.'), h('label', { for: name.id }, 'Describe this restore point:'), name],
      confirm: () => [h('h2', null, 'Confirm your choice'), h('p', null, h('strong', null, chosen.name), h('br'), formatDate(chosen.at)), h('p', null, 'Files and settings go back to how they were then. Anything you made since will be gone, but a new restore point is saved first so you can undo this.'), h('p', null, 'Save your work and close your programs. Windows will restart.')],
      made: () => [h('h2', null, 'Restore point created'), h('p', null, h('strong', null, chosen.name), h('br'), formatDate(chosen.at))],
    };
    async function forward() {
      if (page === 'off') { launch('system', { tab: 'restore' }); win.close(); return; }
      if (page === 'welcome') page = mode === 'create' ? 'create' : 'pick';
      else if (page === 'pick') page = 'confirm';
      else if (page === 'create') { const label = name.value.trim(); if (!label) { name.focus(); return; } if (!savePoint(label, os.vfs.toJSON())) { os.dialogs.error('This browser has no room for a restore point. Delete some files and try again.', 'System Restore', win); return; } [chosen] = points(); page = 'made'; } else if (page === 'made') { win.close(); return; } else {
        const target = chosen; next.disabled = true; if (!(await os.shell.closeAll(win))) { next.disabled = false; return; }
        savePoint('Before the last restore', os.vfs.toJSON()); if (!applyPoint(target)) { next.disabled = false; os.dialogs.error('This browser could not save the restored files. Nothing was changed.', 'System Restore', win); return; }
        os.reload(target.name); return;
      }
      draw();
    }
    function draw() { body.replaceChildren(...pages[page]()); back.disabled = ['off', 'welcome', 'made'].includes(page); cancel.hidden = page === 'made'; next.disabled = page === 'pick' && !chosen; next.textContent = { off: 'Settings', create: 'Create', confirm: 'Restore', made: 'Close' }[page] || 'Next'; dress(body, ['off', 'welcome', 'made', 'confirm'].includes(page), 'restore', back, next); (page === 'create' ? name : next.disabled ? back : next).focus(); }
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); forward(); } });
    win.keys({ Escape: () => { win.close(); } }); win.body.append(body, h('div', { class: 'button-row' }, back, next, cancel)); draw();
  },
});

// ---- Add or Remove Programs ----
register({
  id: 'programs', name: 'Add or Remove Programs', icon: 'addremove', category: null, width: 620, height: 420, minWidth: 300, minHeight: 280, single: true, keywords: 'uninstall install appwiz',
  open(win, args, os) {
    let view = 'remove', sel = null; const list = h('div', { class: 'prog-list scroll' }), title = h('h2'), note = h('p');
    const nav = h('div', { class: 'prog-nav', role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': 'Add or Remove Programs' }, [['remove', 'Change or Remove Programs', 'programs'], ['add', 'Add New Programs', 'run']].map(([id, t, ic]) => h('button', { type: 'button', role: 'tab', dataset: { view: id }, onclick: () => { view = id; sel = null; draw(); } }, icon(ic === 'programs' ? 'addremove' : ic, 32), h('span', null, t))));
    nav.addEventListener('keydown', (e) => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); const o = [...nav.children].find((b) => b !== document.activeElement); o.click(); o.focus(); });
    const gone = () => settings.get('removedApps'), last = () => settings.get('recentApps');
    async function remove(a) {
      const open = os.wm.windows.filter((w) => w.appId === a.id);
      if (!(await os.dialogs.confirm({ title: 'Add or Remove Programs', owner: win, icon: 'question', text: `Are you sure you want to remove ${a.name} from your computer?\n\nYou can add it back here at any time.`, buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) || win.closed) return;
      for (const w of open) if (!(await w.close())) return;
      settings.set('removedApps', [...gone(), a.id]); os.announce(`${a.name} was removed.`);
    }
    const add = (a) => { settings.set('removedApps', gone().filter((x) => x !== a.id)); os.announce(`${a.name} was added.`); };
    function draw() {
      for (const b of nav.children) { const on = b.dataset.view === view; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
      const apps = everyApp().filter((a) => isRemovable(a) && gone().includes(a.id) === (view === 'add')).sort((a, b) => a.name.localeCompare(b.name)); if (!apps.some((a) => a.id === sel)) sel = null;
      title.textContent = view === 'remove' ? 'Currently installed programs:' : 'Programs you can add:'; note.textContent = view === 'remove' ? 'Your resume, projects and the parts of Windows that open files always stay.' : 'Removed programs wait here.'; const focus = list.contains(document.activeElement);
      list.replaceChildren(...apps.map((a) => h('div', { class: `prog${a.id === sel ? ' on' : ''}` }, h('button', { type: 'button', class: 'prog-name', 'aria-expanded': String(a.id === sel), dataset: { app: a.id }, onclick: () => { sel = sel === a.id ? null : a.id; draw(); list.querySelector(`[data-app="${a.id}"]`)?.focus(); } }, icon(a.icon, 24), h('span', null, a.name), h('small', null, a.category === 'Games' ? 'Game' : 'Accessory')),
        a.id === sel ? h('div', { class: 'prog-more' }, h('span', null, view === 'remove' ? (last().includes(a.id) ? 'Used recently.' : 'Not used recently.') : 'Not installed.'), view === 'remove' ? btn('Remove', () => remove(a)) : btn('Add', () => add(a))) : null)));
      if (!apps.length) list.append(h('p', { class: 'empty-note' }, view === 'add' ? 'Every program is installed.' : 'There is nothing to remove.')); if (focus && !list.contains(document.activeElement)) (list.querySelector('button') || nav.querySelector('[tabindex="0"]')).focus();
    }
    win.scope.on(settings, 'removedApps', draw); win.body.append(h('div', { class: 'progs' }, h('div', { class: 'prog-side' }, nav, h('button', { type: 'button', onclick: () => launch('components') }, icon('logo', 32), h('span', null, 'Add/Remove Windows Components'))), h('div', { class: 'prog-main' }, title, note, list))); win.keys({ Escape: () => { win.close(); } }); draw();
  },
});

// ---- Windows Components Wizard ----
register({
  id: 'components', name: 'Windows Components Wizard', icon: 'logo', category: null, width: 480, height: 400, minWidth: 300, minHeight: 360, resizable: false, single: true,
  open(win, args, os) {
    const gone = new Set(settings.get('removedApps')), all = everyApp().filter(isRemovable).sort((a, b) => a.name.localeCompare(b.name)), about = h('p', { class: 'hint', role: 'status' }), err = h('p', { class: 'field-error', role: 'alert' }), groups = [['Games', 'Games'], ['Accessories', 'Accessories and Utilities']];
    const count = () => { const n = all.filter((a) => !gone.has(a.id)).length; about.textContent = `${n} of ${all.length} components installed`; };
    const group = ([cat, title]) => {
      const mine = all.filter((a) => a.category === cat), top = h('input', { type: 'checkbox' }), boxes = mine.map((a) => h('input', { type: 'checkbox', dataset: { app: a.id }, onchange: (e) => { if (e.target.checked) gone.delete(a.id); else gone.add(a.id); sync(); } }));
      const sync = () => { boxes.forEach((b, i) => { b.checked = !gone.has(mine[i].id); }); const on = boxes.filter((b) => b.checked).length; top.checked = on === mine.length; top.indeterminate = on > 0 && on < mine.length; count(); };
      top.addEventListener('change', () => { for (const a of mine) if (top.checked) gone.delete(a.id); else gone.add(a.id); sync(); }); sync();
      return h('div', { role: 'group', 'aria-label': title }, h('label', { class: 'check-row comp-top' }, top, h('b', null, title)), mine.map((a, i) => h('label', { class: 'check-row comp' }, boxes[i], icon(a.icon, 16), h('span', null, a.name))));
    };
    const list = h('div', { class: 'wizard-list scroll' }, groups.map(group));
    /** Closes a program before it goes, and stops if someone keeps it open. */
    async function apply() {
      const next = all.filter((a) => gone.has(a.id)).map((a) => a.id); err.textContent = '';
      for (const w of [...os.wm.windows]) if (next.includes(w.appId) && !(await w.close())) { err.textContent = 'A program is still open. Close it, then click Next.'; return false; }
      settings.set('removedApps', next); return !win.closed;
    }
    wizard(win, [
      () => ({ body: [h('h2', null, 'Windows Components'), h('p', null, 'To add or remove a component, click its check box. Your resume, projects and the parts of Windows that open files always stay.'), list, about, err], ok: apply }),
      () => [h('h2', null, 'Completing the Windows Components Wizard'), h('p', null, 'You have changed which components of Windows are installed.'), h('p', null, 'To close this wizard, click Finish.')],
    ], () => {});
  },
});

// ---- Fonts ----
const FONTS = ['Tahoma', 'Verdana', 'Trebuchet MS', 'Franklin Gothic Medium', 'Arial', 'Arial Black', 'Comic Sans MS', 'Courier New', 'Georgia', 'Impact', 'Lucida Console', 'Microsoft Sans Serif', 'Palatino Linotype', 'Sylfaen', 'Times New Roman', 'Helvetica', 'Helvetica Neue', 'Menlo', 'Monaco', 'Geneva', 'Lucida Grande', 'Futura', 'Gill Sans', 'Optima', 'Didot', 'Baskerville', 'Segoe UI', 'Calibri', 'Cambria', 'Consolas', 'DejaVu Sans', 'DejaVu Serif', 'DejaVu Sans Mono', 'Liberation Sans', 'Liberation Serif', 'Roboto', 'Noto Sans', 'Ubuntu'];
/** The width of each letter in a font, at one size. */
function letterWidths(f) { const g = document.createElement('canvas').getContext('2d'); g.font = `100px "${f}"`; return [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map((c) => g.measureText(c).width); }
/** A font is here if text set in it measures differently from every plain fallback. */
function installed() { const g = document.createElement('canvas').getContext('2d'), text = 'mmwwWQli10@&', size = (f) => { g.font = `72px ${f}`; return g.measureText(text).width; }, base = ['monospace', 'serif', 'sans-serif'].map((f) => [f, size(f)]); return FONTS.filter((n) => base.some(([f, w]) => size(`"${n}", ${f}`) !== w)); }
register({
  id: 'fonts', name: 'Fonts', icon: 'fonts', category: null, width: 600, height: 470, minWidth: 300, minHeight: 260, keywords: 'typeface text letters',
  open(win, args, os) {
    if (args.font) {
      const f = args.font; win.setTitle(`${f} (Font sample)`); const line = (n) => h('p', { style: { font: `${n}px "${f}"` } }, h('small', { 'aria-hidden': 'true' }, n), 'The quick brown fox jumps over the lazy dog. 1234567890');
      win.body.append(h('div', { class: 'font-sheet scroll', tabIndex: 0, 'data-autofocus': '' }, h('h2', { style: { fontFamily: `"${f}"` } }, f), h('p', { class: 'font-set', style: { fontFamily: `"${f}"` } }, 'abcdefghijklmnopqrstuvwxyz', h('br'), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', h('br'), '1234567890.:,;(\'"*!?\')'), [12, 18, 24, 36, 48, 60, 72].map(line)), h('div', { class: 'button-row' }, btn('Print', () => os.print(h('article', { class: 'print-text' }, win.body.querySelector('.font-sheet').cloneNode(true)), `${f} font sample`)), btn('Done', () => win.close()))); win.keys({ Escape: () => { win.close(); } }); return;
    }
    const all = installed().sort((a, b) => a.localeCompare(b)), s = win.scope, find = h('input', { type: 'search', class: 'field', 'aria-label': 'Find a font', placeholder: 'Find a font' }), grid = h('div', { role: 'listbox', tabIndex: 0, 'aria-label': 'Fonts', 'data-autofocus': '' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const like = h('select', { class: 'field', 'aria-label': 'List fonts by similarity to' }, all.map((f) => h('option', { value: f }, f))), likeRow = h('div', { class: 'font-like' }, h('span', { 'aria-hidden': 'true' }, 'List fonts by similarity to:'), like), shapes = new Map();
    let sel = all[0], shown = all; const view = () => settings.get('fontsView'), open = () => sel && launch('fonts', { font: sel });
    /** How far apart two fonts are: the mean difference between the widths of their letters. */
    const apart = (a, b) => { const x = shapeOf(a), y = shapeOf(b); return x.reduce((t, w, i) => t + Math.abs(w - y[i]), 0) / x.length; }, shapeOf = (f) => { if (!shapes.has(f)) shapes.set(f, letterWidths(f)); return shapes.get(f); };
    const words = (d) => (d < 1.5 ? 'Very similar' : d < 6 ? 'Fairly similar' : 'Not similar');
    const mark = (scroll) => { for (const o of grid.querySelectorAll('[role="option"]')) { const on = o.dataset.font === sel; o.setAttribute('aria-selected', String(on)); if (on) { grid.setAttribute('aria-activedescendant', o.id); if (scroll) o.scrollIntoView({ block: 'nearest' }); } } if (!sel) grid.removeAttribute('aria-activedescendant'); };
    const draw = () => {
      const v = view(), near = v === 'similar'; likeRow.hidden = !near; grid.className = `font-grid scroll ${v}`; shown = all.filter((f) => f.toLowerCase().includes(find.value.trim().toLowerCase())); if (near) shown.sort((a, b) => (b === like.value) - (a === like.value) || apart(a, like.value) - apart(b, like.value)); if (!shown.includes(sel)) sel = shown[0] || null;
      grid.replaceChildren(...shown.map((f) => h('div', { class: 'font-card', role: 'option', id: `fn${win.id}-${all.indexOf(f)}`, 'aria-selected': 'false', dataset: { font: f } }, h('span', { class: 'aa', 'aria-hidden': 'true', style: { fontFamily: `"${f}"` } }, 'Aa'), h('b', null, f), near ? h('small', null, words(apart(f, like.value))) : h('small', { 'aria-hidden': 'true', style: { fontFamily: `"${f}"` } }, 'The quick brown fox jumps over the lazy dog'))));
      if (!shown.length) grid.append(h('p', { class: 'empty-note' }, 'No font has that name.')); status.firstChild.textContent = `${shown.length} font${shown.length === 1 ? '' : 's'}`; mark();
    };
    const pick = (e) => { const o = e.target.closest('[role="option"]'); if (o) { sel = o.dataset.font; mark(); } return o; };
    s.on(grid, 'click', (e) => { if (pick(e) && (os.wm.compact || settings.get('singleClick'))) open(); }); s.on(grid, 'dblclick', (e) => { if (pick(e) && !os.wm.compact && !settings.get('singleClick')) open(); });
    s.on(grid, 'contextmenu', (e) => { if (!pick(e)) return; e.preventDefault(); e.stopPropagation(); os.menu([{ label: '&Open', bold: true, action: open }], { x: e.clientX, y: e.clientY }, { label: sel }); });
    s.on(grid, 'keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); open(); return; } if (!shown.length) return;
      const tiles = [...grid.querySelectorAll('[role="option"]')], row = Math.max(1, tiles.filter((o) => o.offsetTop === tiles[0].offsetTop).length), i = shown.indexOf(sel), to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + row, ArrowUp: i - row, Home: 0, End: shown.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); if (shown[to]) { sel = shown[to]; mark(true); } } else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { const next = [...shown.slice(i + 1), ...shown.slice(0, i + 1)].find((f) => f.toLowerCase().startsWith(e.key.toLowerCase())); if (next) { sel = next; mark(true); } }
    });
    const viewItems = () => [['icons', 'Lar&ge Icons'], ['list', '&List'], ['similar', 'List Fonts By &Similarity'], ['details', '&Details']].map(([id, label]) => ({ label, radio: view() === id, action: () => settings.set('fontsView', id) }));
    win.branded = true;
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Open', disabled: !sel, action: open }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&View', items: viewItems() },
      { label: '&Tools', items: [{ label: 'Folder &Options...', action: () => launch('folderopts') }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    s.on(settings, 'fontsView', draw); like.addEventListener('change', draw);
    find.addEventListener('input', draw); win.body.append(...panelBars(os, win, viewItems), h('div', { class: 'toolbar' }, find), likeRow, grid, status); draw();
  },
});
