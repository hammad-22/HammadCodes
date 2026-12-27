// Compatibility: a program can be told to show in 256 colors or start in a 640 by 480 window.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { getApp, hooks, launch, allApps, register } from '../core/registry.js';
import { icon } from '../core/icons.js';
import { radio, wizard } from '../core/wizard.js';

export const compatOf = (id) => settings.get('compat')[id] || {};
export function setCompat(id, { colors, small }) { const all = { ...settings.get('compat') }; if (colors || small) all[id] = { ...(colors ? { colors: true } : {}), ...(small ? { small: true } : {}) }; else delete all[id]; settings.set('compat', all); }

/** 256 colors the way old displays split them: 8 steps of red and green, 4 of blue. And 16 bits: 32, 64 and 32. */
function filter() {
  if (document.getElementById('colors-256')) return; const steps = (n) => Array.from({ length: n }, (_, i) => (i / (n - 1)).toFixed(3)).join(' ');
  const box = h('div', { 'aria-hidden': 'true', style: { position: 'absolute', width: 0, height: 0, overflow: 'hidden' } });
  const one = (id, r, g, b) => `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="discrete" tableValues="${steps(r)}"/><feFuncG type="discrete" tableValues="${steps(g)}"/><feFuncB type="discrete" tableValues="${steps(b)}"/></feComponentTransfer></filter>`;
  box.innerHTML = `<svg width="0" height="0">${one('colors-256', 8, 8, 4)}${one('colors-16', 32, 64, 32)}</svg>`; document.body.append(box);
}
export function dressWindow(win, { colors, small } = compatOf(win.appId), fresh = true) {
  if (colors) filter(); win.el.classList.toggle('colors-256', !!colors);
  if (small && fresh && win.resizable !== false && !win.maximized) win.setRect({ w: 640, h: 480 });
}
export const compatChecks = (draft, changed) => [['colors', 'Run in 256 colors'], ['small', 'Run in 640 x 480 screen resolution']].map(([k, label]) => { const c = h('input', { type: 'checkbox', checked: !!draft[k], onchange: () => { draft[k] = c.checked; changed?.(); } }); return h('label', { class: 'check-row' }, c, ` ${label}`); });

export function installCompat(os) {
  hooks.compat = dressWindow;
  const quality = () => { const q = settings.get('colorQuality'); if (q !== '32') filter(); document.documentElement.classList.toggle('all-16', q === '16'); document.documentElement.classList.toggle('all-256', q === '8'); }; settings.on('colorQuality', quality); quality();
  settings.on('compat', () => { for (const w of os.wm.windows) if (w.appId) dressWindow(w, undefined, false); });
}

register({
  id: 'compat', name: 'Program Compatibility Wizard', icon: 'run', category: 'Accessories', width: 480, height: 400, minWidth: 300, minHeight: 360, resizable: false, single: true, keywords: '256 colors 640 480 old programs',
  open(win) {
    const apps = allApps().filter((a) => !a.sheet && a.id !== 'compat').sort((a, b) => a.name.localeCompare(b.name)); let sel = apps[0].id, draft = {}, keep = 'yes';
    const list = h('select', { class: 'field', size: 9, 'aria-label': 'Programs', onchange: () => { sel = list.value; } }, apps.map((a) => h('option', { value: a.id }, a.name))); list.selectedIndex = 0; list.style.width = '100%';
    const name = () => getApp(sel).name; let was = null;
    /** Until the last page says to keep them, the settings are only tried. */
    const undo = () => { if (was) { setCompat(was[0], was[1]); was = null; } }; win.scope.add(undo);
    wizard(win, [
      () => [h('h2', null, 'Welcome to the Program Compatibility Wizard'), h('p', null, 'This wizard makes a program run the way it did on an older computer, with fewer colors or in a smaller window.'), h('p', null, 'To continue, click Next.')],
      () => ({ body: [h('h2', null, 'Which program do you want to change?'), h('p', null, 'Please select a program:'), list], ok: () => { draft = { ...compatOf(sel) }; return true; } }),
      () => { undo(); return { body: [h('h2', null, 'Select display settings for the program'), h('p', { class: 'compat-name' }, icon(getApp(sel).icon, 32), h('b', null, name())), ...compatChecks(draft), h('p', { class: 'hint' }, 'If your program does not have problems, leave both boxes clear to run it as usual.')], ok: () => { was = [sel, compatOf(sel)]; setCompat(sel, draft); launch(sel, {}, { force: true }); setTimeout(() => !win.closed && win.focus(), 150); return true; } }; },
      () => ({ ok: () => { if (keep === 'yes') was = null; }, body: [h('h2', null, 'Did the program work correctly?'), h('p', null, `${name()} is running with these settings now.`), radio(`ct-${win.id}`, 'yes', 'Yes, always use these settings for this program', keep === 'yes', (v) => { keep = v; }), radio(`ct-${win.id}`, 'no', 'No, put the old settings back', keep === 'no', (v) => { keep = v; })] }),
    ], () => {});
  },
});
