// Dr. Watson for Windows (drwtsn32): the programs that failed, and how you hear about it.
import { h } from '../core/util.js';
import { events } from '../core/eventlog.js';
import { settings } from '../core/settings.js';
import { launch } from '../core/registry.js';
import { dateTimeText } from '../core/region.js';

export const app = {
  open(win, args, os) {
    const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label), rows = () => events.list('application').filter((e) => e.source === 'Application Error'); let list = [], at = 0;
    const box = h('div', { class: 'var-list dw-list', role: 'listbox', tabIndex: 0, 'aria-label': 'Application Errors', 'data-autofocus': '' }), view = btn('View', () => show()), clear = btn('Clear', async () => { if (await os.dialogs.confirm({ title: 'Dr. Watson', owner: win, text: 'This also clears the Application log in Event Viewer. Do you want to continue?' })) events.clear('application'); }), save = btn('Save Log...', () => keep());
    const opt = (key, label, sub) => { const i = h('input', { type: 'checkbox', checked: settings.get('errorReporting')[key], onchange: () => settings.set('errorReporting', { ...settings.get('errorReporting'), [key]: i.checked }) }); win.scope.on(settings, 'errorReporting', (v) => { i.checked = v[key]; }); return h('label', { class: 'check-row', title: sub }, i, ` ${label}`); };
    const line = (e) => { const m = /^Faulting (?:application|script)\s*(.*?)(?: \(([^)]*)\))?(?:, version[^:]*?position [\d:]+)?: ([^\n]*)/.exec(e.text); return [dateTimeText(e.at, { dateStyle: 'short', timeStyle: 'short' }), m ? `${m[1] || 'Windows'}: ${m[3]}` : e.text.split('\n')[0]]; };
    function draw() {
      list = rows(); at = Math.min(at, Math.max(0, list.length - 1)); box.replaceChildren(...(list.length ? list.map((e, i) => { const [t, s] = line(e); return h('div', { class: 'var-row', role: 'option', id: `dw-${win.id}-${i}`, dataset: { i }, 'aria-selected': String(i === at), title: s }, h('span', null, t), h('span', null, s)); }) : [h('p', { class: 'empty-note' }, 'No program has failed.')]));
      if (list.length) box.setAttribute('aria-activedescendant', `dw-${win.id}-${at}`); else box.removeAttribute('aria-activedescendant'); box.children[at]?.scrollIntoView({ block: 'nearest' }); view.disabled = clear.disabled = save.disabled = !list.length;
    }
    const show = () => { const e = list[at]; if (e) os.dialogs.modal({ title: 'Application Error', owner: win, width: 450, build(w, done) { w.body.append(h('div', { class: 'tool-pad' }, h('pre', { class: 'fault-text selectable scroll', tabIndex: 0, 'aria-label': 'Report' }, `When: ${dateTimeText(e.at, { dateStyle: 'medium', timeStyle: 'medium' })}\n\n${e.text}`)), h('div', { class: 'button-row' }, btn('OK', () => done(true), { 'data-autofocus': '' }))); } }); };
    async function keep() {
      const r = await os.dialogs.file({ mode: 'save', owner: win, name: 'drwtsn32.log', folder: 'documents', filters: [{ label: 'Log Files (*.log)', exts: ['log'] }], defaultExt: 'log' }); if (!r || win.closed) return;
      try { os.vfs.write(r.parent, r.name, list.map((e) => `*** ${dateTimeText(e.at, { dateStyle: 'medium', timeStyle: 'medium' })}\n${e.text}\n`).join('\n')); } catch (err) { os.dialogs.error(err.message, 'Dr. Watson', win); }
    }
    box.addEventListener('click', (e) => { const o = e.target.closest('[role="option"]'); if (o) { at = +o.dataset.i; for (const x of box.children) x.setAttribute('aria-selected', String(x === o)); box.setAttribute('aria-activedescendant', o.id); } }); box.addEventListener('dblclick', (e) => { if (e.target.closest('[role="option"]')) show(); });
    box.addEventListener('keydown', (e) => { const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: list.length - 1 }[e.key]; if (to !== undefined) { if (list[to]) { at = to; draw(); } } else if (e.key === 'Enter') show(); else return; e.preventDefault(); });
    win.scope.on(events, 'change', draw); draw();
    win.body.append(h('div', { class: 'tool-pad dw' }, h('p', null, 'Dr. Watson keeps a note of each program that fails in Windows. The notes stay on this computer.'), h('fieldset', null, h('legend', null, 'Options'), opt('on', 'Visual Notification', 'Shows a window with the report when a program fails.'), opt('sound', 'Sound Notification', 'Plays the Critical Stop sound when a program fails.')), h('fieldset', null, h('legend', null, 'Application Errors'), box, h('div', { class: 'button-row' }, view, clear, save))),
      h('div', { class: 'button-row' }, btn('Example', () => os.faults.example()), btn('Help', () => launch('help', { topic: 'faults' })), btn('OK', () => win.close())));
  },
};
