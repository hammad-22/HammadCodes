// System Configuration Utility: what starts with Windows, and how Windows starts.
import { register, launch, getApp, iconFor } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { services, SERVICES } from '../core/services.js';
import { sheet } from './control.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
/** A list whose rows are ticked with a click or the space bar. */
function tickList(label, rows, ticked, flip, uid) {
  const el = h('div', { class: 'reg-values tick-list', role: 'listbox', tabIndex: 0, 'aria-label': label, 'aria-multiselectable': 'true' }); let at = 0;
  const draw = () => {
    const list = rows(); at = Math.max(0, Math.min(at, list.length - 1));
    el.replaceChildren(...list.map((r, i) => h('div', { class: `reg-row${i === at ? ' at' : ''}`, role: 'option', id: `${uid}-${i}`, 'aria-selected': String(ticked(r.id)), 'aria-disabled': r.fixed ? 'true' : null, onclick: () => { at = i; if (!r.fixed) flip(r.id); draw(); } }, h('span', null, h('i', { class: 'tick', 'aria-hidden': 'true' }), icon(r.icon, 16), r.name), h('span', null, r.note))));
    if (list.length) el.setAttribute('aria-activedescendant', `${uid}-${at}`); else { el.removeAttribute('aria-activedescendant'); el.append(h('p', { class: 'empty' }, 'Nothing opens with Windows. Put a shortcut in the Startup folder of the Start menu to change that.')); }
  };
  el.addEventListener('keydown', (e) => { const list = rows(), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: list.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (list[to]) { at = to; draw(); el.children[at].scrollIntoView({ block: 'nearest' }); } } else if (e.key === ' ') { e.preventDefault(); if (list[at] && !list[at].fixed) { flip(list[at].id); draw(); } } });
  draw(); return { el, draw };
}

register({
  id: 'msconfig', name: 'System Configuration Utility', icon: 'msconfig', category: null, width: 460, height: 430, minWidth: 300, minHeight: 360, resizable: false, sheet: true, single: true, keywords: 'msconfig startup boot safe mode services diagnostic',
  open(win, args, os) {
    const items = () => [...os.settings.get('autoTools').map((id) => ({ id: `tool:${id}`, name: getApp(id).name, icon: getApp(id).icon, note: 'Utility Manager' })), ...os.vfs.children('startup').filter((n) => n.type === 'file').map((n) => ({ id: n.id, name: n.name, icon: iconFor(n), note: 'Startup folder' }))];
    const free = SERVICES.filter((s) => !s.fixed), keys = ['services', 'startupOff', 'loadStartup', 'safeBoot', 'noGuiBoot'], was = os.settings.get('services');
    let need = false;
    const ask = async () => { if (await os.dialogs.confirm({ title: 'System Configuration', icon: 'info', text: 'You must restart Windows for these changes to take effect. Open programs will be closed.\n\nDo you want to restart now?', buttons: [{ label: '&Restart', value: true }, { label: 'E&xit Without Restart', value: false }] })) os.shell.restart(); };
    const extra = { dirty: () => false, commit: () => { if (need) { need = false; setTimeout(ask, 0); } } };
    const t = sheet(win, keys, (s) => {
      let picked = ''; const redraw = [], set = (k, v) => { s.set(k, v); need = keys.some((x) => JSON.stringify(s.draft[x]) !== JSON.stringify(os.settings.get(x))); redraw.forEach((f) => f()); };
      const on = (id) => s.draft.services[id] !== 'disabled', off = () => free.filter((x) => !on(x.id)).length;
      const turn = (list, yes) => { const next = { ...s.draft.services }; for (const id of list) { if (!yes) next[id] = 'disabled'; else if (was[id] === 'manual') next[id] = 'manual'; else delete next[id]; } set('services', next); };
      const mode = () => (!off() && s.draft.loadStartup && !s.draft.startupOff.length ? 'normal' : off() === free.length && !s.draft.loadStartup ? 'diagnostic' : 'selective');
      const boxed = (label, fn) => { const c = h('input', { type: 'checkbox' }); c.addEventListener('change', () => fn(c.checked)); return [c, h('label', { class: 'check-row' }, c, ` ${label}`)]; };
      const general = () => {
        const radios = [['normal', 'Normal Startup - load all services and startup items'], ['diagnostic', 'Diagnostic Startup - load only what Windows cannot do without'], ['selective', 'Selective Startup']].map(([v, label]) => { const r = h('input', { type: 'radio', name: `ms-${win.id}`, value: v }); r.addEventListener('change', () => { picked = v; if (v !== 'selective') { s.set('startupOff', []); s.set('loadStartup', v === 'normal'); turn(free.map((x) => x.id), v === 'normal'); } else redraw.forEach((f) => f()); }); return [r, h('label', { class: 'check-row' }, r, ` ${label}`)]; });
        const [svc, svcRow] = boxed('Load System Services', (v) => { picked = 'selective'; turn(free.map((x) => x.id), v); }), [start, startRow] = boxed('Load Startup Items', (v) => { picked = 'selective'; set('loadStartup', v); });
        const draw = () => { const m = picked === 'selective' ? 'selective' : mode(); for (const [r] of radios) r.checked = r.value === m; svc.checked = off() < free.length; svc.indeterminate = off() > 0 && off() < free.length; start.checked = s.draft.loadStartup; start.indeterminate = s.draft.loadStartup && s.draft.startupOff.length > 0; svc.disabled = start.disabled = m !== 'selective'; };
        redraw.push(draw); draw();
        return h('div', { class: 'display-tab' }, h('fieldset', null, h('legend', null, 'Startup Selection'), radios.map(([, l]) => l), h('div', { class: 'ms-sub' }, svcRow, startRow)), h('div', { class: 'button-row' }, btn('Launch System Restore...', () => launch('restore'))));
      };
      const page = (label, rows, ticked, flip, all, text, uid) => () => { const l = tickList(label, rows, ticked, flip, `${uid}${win.id}`); redraw.push(l.draw); return h('div', { class: 'display-tab ms-page' }, h('p', null, text), l.el, h('div', { class: 'button-row' }, btn('Enable All', () => all(true)), btn('Disable All', () => all(false)))); };
      return [
        { id: 'general', label: 'General', build: general },
        { id: 'boot', label: 'Boot', build: () => { const [safe, a] = boxed('Safe boot', (v) => set('safeBoot', v)), [gui, b] = boxed('No GUI boot', (v) => set('noGuiBoot', v)); safe.checked = s.draft.safeBoot; gui.checked = s.draft.noGuiBoot; return h('div', { class: 'display-tab' }, h('fieldset', null, h('legend', null, 'Boot Options'), a, h('p', { class: 'ms-sub' }, 'Windows starts in Safe Mode every time, until this is turned off.'), b, h('p', { class: 'ms-sub' }, 'Windows starts without the screen with the moving bar.')), h('p', null, 'You can also press F8 while Windows is starting to choose how it starts once.')); } },
        { id: 'services', label: 'Services', build: page('System services', () => SERVICES.map((x) => ({ id: x.id, name: x.name, icon: 'services', fixed: x.fixed, note: services.running(x.id) ? 'Running' : 'Stopped' })), (id) => on(id), (id) => turn([id], !on(id)), (v) => turn(free.map((x) => x.id), v), 'Ticked services start with Windows:', 'mv') },
        { id: 'startup', label: 'Startup', build: page('Startup items', items, (id) => s.draft.loadStartup && !s.draft.startupOff.includes(id), (id) => { const list = s.draft.loadStartup ? s.draft.startupOff : items().map((x) => x.id); s.set('loadStartup', true); set('startupOff', list.includes(id) ? list.filter((x) => x !== id) : [...list, id]); }, (v) => { s.set('loadStartup', true); set('startupOff', v ? [] : items().map((x) => x.id)); }, 'Ticked items open when you sign in:', 'ms') },
      ];
    }, extra);
    if (args.tab) t.show(args.tab);
  },
});
