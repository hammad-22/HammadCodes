// The windows behind the Settings buttons of System Properties: Performance
// Options and Environment Variables.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { badName, systemVars } from '../core/environment.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const group = (legend, ...kids) => h('fieldset', null, h('legend', null, legend), ...kids);

// Each effect: its name, whether it is on, and the settings that turn it on or off.
const looks = () => { const t = settings.get('theme'); return t.startsWith('classic') || t.startsWith('contrast'); };
const EFFECTS = [
  ['Animate windows when minimizing and maximizing', () => settings.get('winMotion'), (v) => settings.set('winMotion', v)],
  ['Fade or slide menus into view', () => settings.get('menuEffect') !== 'none', (v) => settings.set('menuEffect', v ? 'fade' : 'none')],
  ['Show shadows under menus', () => settings.get('menuShadow'), (v) => settings.set('menuShadow', v)],
  ['Show window contents while dragging', () => settings.get('dragFull'), (v) => settings.set('dragFull', v)],
  ['Use common tasks in folders', () => settings.get('explorerPane'), (v) => settings.set('explorerPane', v)],
  ['Use drop shadows for icon labels on the desktop', () => settings.get('iconShadow'), (v) => settings.set('iconShadow', v)],
  ['Use visual styles on windows and buttons', () => !looks(), (v) => settings.set('theme', v ? 'harbor' : 'classic')],
];

export const performanceOptions = (os, owner) => os.dialogs.modal({ title: 'Performance Options', owner, width: 390, build(win, done) {
  const boxes = EFFECTS.map(([, on]) => h('input', { type: 'checkbox', checked: on() }));
  const ways = [['best', 'Adjust for best appearance', () => boxes.every((b) => b.checked)], ['fast', 'Adjust for best performance', () => boxes.every((b) => !b.checked)], ['own', 'Custom:', () => true]].map(([id, label, is]) => ({ id, is, label, radio: h('input', { type: 'radio', name: `perf-${win.id}` }) }));
  const mark = () => { ways.find((w) => w.is()).radio.checked = true; };
  for (const w of ways) w.radio.addEventListener('change', () => { if (w.id !== 'own') for (const b of boxes) b.checked = w.id === 'best'; });
  for (const b of boxes) b.addEventListener('change', mark);
  mark(); ways.find((w) => w.radio.checked).radio.setAttribute('data-autofocus', '');
  // Only what was changed here is written, so a style picked elsewhere is not swapped for the usual one.
  const save = () => { EFFECTS.forEach(([, on, put], i) => { if (on() !== boxes[i].checked) put(boxes[i].checked); }); done(true); };
  win.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'Select the settings you want to use for the appearance and performance of Windows on this computer.'), h('div', { role: 'radiogroup', 'aria-label': 'Visual Effects' }, ways.map((w) => h('label', { class: 'check-row' }, w.radio, ` ${w.label}`))), h('div', { class: 'effect-list scroll', role: 'group', 'aria-label': 'Effects' }, EFFECTS.map(([label], i) => h('label', { class: 'check-row' }, boxes[i], ` ${label}`)))),
    h('div', { class: 'button-row' }, btn('OK', save), btn('Cancel', () => done(null))));
} });

/** Asks for the name and value of a variable. */
const askVariable = (os, owner, was, taken) => os.dialogs.modal({ title: was ? 'Edit User Variable' : 'New User Variable', owner, width: 360, build(win, done) {
  const name = h('input', { class: 'field', id: `vn-${win.id}`, value: was?.[0] || '', maxLength: 40, autocomplete: 'off', spellcheck: false, 'data-autofocus': '' }), value = h('input', { class: 'field', id: `vv-${win.id}`, value: was?.[1] || '', maxLength: 500, autocomplete: 'off', spellcheck: false }), say = h('p', { class: 'field-error', role: 'alert' });
  const ok = (e) => { e.preventDefault(); const n = name.value.trim(), bad = badName(n) || (n.toLowerCase() !== was?.[0].toLowerCase() && taken(n) ? `There is already a variable called ${n}.` : null) || (value.value ? null : 'Type a value for the variable.'); if (bad) { say.textContent = bad; (value.value || badName(n) ? name : value).focus(); return; } done([n, value.value]); };
  win.body.append(h('form', { onsubmit: ok }, h('div', { class: 'tool-pad var-form' }, h('label', { for: name.id }, 'Variable name:'), name, h('label', { for: value.id }, 'Variable value:'), value, say), h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), btn('Cancel', () => done(null)))));
} });

export const environmentVariables = (os, owner) => os.dialogs.modal({ title: 'Environment Variables', owner, width: 420, build(win, done) {
  let mine = Object.entries(settings.get('envVars')), at = 0;
  const row = ([k, v], i, own) => h('div', { class: 'var-row', role: 'option', id: `ev-${win.id}-${own ? 'u' : 's'}${i}`, dataset: { i }, 'aria-selected': 'false', title: `${k}=${v}` }, h('span', null, k), h('span', null, v));
  const list = h('div', { class: 'var-list', role: 'listbox', tabIndex: 0, 'aria-label': 'User variables', 'data-autofocus': '' }), system = h('div', { class: 'var-list', role: 'listbox', tabIndex: 0, 'aria-label': 'System variables' }, Object.entries(systemVars(os.vfs)).map((v, i) => row(v, i)));
  const edit = btn('Edit...', () => change(mine[at])), remove = btn('Delete', () => { mine.splice(at, 1); draw(); list.focus(); }), add = btn('New...', () => change(null));
  const taken = (n) => mine.some(([k]) => k.toLowerCase() === n.toLowerCase());
  async function change(was) {
    const got = await askVariable(os, win, was, taken); if (!got || win.closed) return;
    if (was) mine[mine.indexOf(was)] = got; else mine.push(got);
    mine.sort((a, b) => a[0].localeCompare(b[0])); at = mine.indexOf(got); draw(); list.focus();
  }
  function draw() {
    at = Math.max(0, Math.min(at, mine.length - 1)); list.replaceChildren(...(mine.length ? mine.map((v, i) => row(v, i, true)) : [h('p', { class: 'empty-note' }, 'You have not added any variables.')])); mark();
  }
  /** Shows which row is picked. The rows stay, so a double-click still lands on the same one. */
  function mark() {
    at = Math.max(0, Math.min(at, mine.length - 1)); if (mine.length) for (const r of list.children) r.setAttribute('aria-selected', 'false');
    const on = mine.length ? list.children[at] : null; on?.setAttribute('aria-selected', 'true'); if (on) list.setAttribute('aria-activedescendant', on.id); else list.removeAttribute('aria-activedescendant'); on?.scrollIntoView({ block: 'nearest' }); edit.disabled = remove.disabled = !on; add.disabled = mine.length >= 30;
  }
  list.addEventListener('click', (e) => { const o = e.target.closest('[role="option"]'); if (o) { at = +o.dataset.i; mark(); } }); list.addEventListener('dblclick', () => mine[at] && change(mine[at]));
  list.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); at += d; mark(); } else if (e.key === 'Delete' && mine[at]) { e.preventDefault(); remove.click(); } else if (e.key === 'Enter' && mine[at]) { e.preventDefault(); change(mine[at]); } });
  draw();
  win.body.append(h('div', { class: 'tool-pad' }, group('User variables', list, h('div', { class: 'button-row' }, add, edit, remove)), group('System variables', system), h('p', null, 'The Command Prompt uses these when it opens. Type SET there to see them all.')),
    h('div', { class: 'button-row' }, btn('OK', () => { settings.set('envVars', Object.fromEntries(mine)); done(true); }), btn('Cancel', () => done(null))));
} });
