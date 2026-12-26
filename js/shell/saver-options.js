// What each screen saver can be told, and the Settings window that asks.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';

const range = (label, d, min, max, low = 'Slow', high = 'Fast') => ({ type: 'range', label, d, min, max, low, high });
const count = (label, d, min, max) => ({ type: 'number', label, d, min, max });
const check = (label, d) => ({ type: 'check', label, d });
const pick = (label, d, list) => ({ type: 'pick', label, d, list });
const color = (label, d) => ({ type: 'color', label, d });

/** [name of the option, how it is asked]. Every value in here is used by the saver of the same name. */
export const OPTIONS = {
  starfield: { speed: range('Warp speed', 5, 1, 10), stars: count('Number of stars (10 to 500)', 260, 10, 500) },
  mystify: { shapes: count('Shapes (1 to 4)', 2, 1, 4), lines: count('Lines (1 to 20)', 9, 1, 20), speed: range('Speed', 5, 1, 10) },
  beziers: { loops: count('Loops (1 to 6)', 2, 1, 6), lines: count('Lines (1 to 30)', 16, 1, 30), speed: range('Speed', 5, 1, 10) },
  flowerbox: { shape: pick('Shape', 'cube', [['cube', 'Cube'], ['ball', 'Ball'], ['tube', 'Tube']]), spin: check('Spin', true), bloom: check('Bloom', true), checks: check('Checkerboard', true), fine: range('Complexity', 9, 3, 14, 'Low', 'High'), size: range('Size', 6, 1, 10, 'Small', 'Large') },
  flying: { style: pick('Style', 'flag', [['flag', 'Windows Flag'], ['ribbon', 'Ribbon'], ['ribbons', 'Two Ribbons'], ['splash', 'Splash'], ['explode', 'Explode']]), cycle: check('Color cycling', true), fine: range('Resolution', 6, 1, 10, 'Low', 'High'), size: range('Size', 6, 1, 10, 'Small', 'Large') },
  pipes: { many: pick('Pipes', 'many', [['one', 'Single'], ['many', 'Multiple']]), joint: pick('Joint type', 'mixed', [['elbow', 'Elbow'], ['ball', 'Ball'], ['mixed', 'Mixed']]), speed: range('Speed', 5, 1, 10) },
  text3d: { turn: pick('Rotation type', 'sway', [['none', 'None'], ['spin', 'Spin'], ['sway', 'See-saw'], ['wobble', 'Wobble']]), speed: range('Speed', 5, 1, 10), size: range('Size', 6, 1, 10, 'Small', 'Large'), color: color('Color', '#3a7bea') },
  marquee: { place: pick('Position', 'random', [['center', 'Centered'], ['random', 'Random']]), speed: range('Speed', 5, 1, 10), size: range('Size', 5, 1, 10, 'Small', 'Large'), color: color('Text color', '#3a7bea'), back: color('Background color', '#000000') },
  pictures: { every: range('How often pictures change', 6, 3, 30, 'More', 'Less'), size: range('How big pictures are (percent)', 90, 25, 100, 'Smaller', 'Larger'), fade: check('Use transition effects between pictures', true), names: check('Show file names', false) },
};
const fits = (o, v) => ({ range: () => Number.isFinite(v) && v >= o.min && v <= o.max, number: () => Number.isInteger(v) && v >= o.min && v <= o.max, check: () => typeof v === 'boolean', pick: () => o.list.some((x) => x[0] === v), color: () => /^#[\da-f]{6}$/i.test(v) })[o.type]();
/** The options of a saver, with anything missing or damaged put back to normal. */
export function saverOptions(id) { const mine = settings.get('saverOptions')[id] || {}; return Object.fromEntries(Object.entries(OPTIONS[id] || {}).map(([k, o]) => [k, Object.hasOwn(mine, k) && fits(o, mine[k]) ? mine[k] : o.d])); }

/** The controls for a saver: their elements, and save(). */
export function saverControls(id, tag) {
  const now = saverOptions(id), read = {}, nodes = Object.entries(OPTIONS[id]).map(([k, o]) => {
    const name = `${tag}-${k}`;
    if (o.type === 'check') { const i = h('input', { type: 'checkbox', checked: now[k] }); read[k] = () => i.checked; return h('label', { class: 'check-row' }, i, ` ${o.label}`); }
    if (o.type === 'pick') { const i = h('select', { class: 'field', id: name }, o.list.map(([v, t]) => h('option', { value: v, selected: v === now[k] }, t))); read[k] = () => i.value; return h('p', { class: 'saver-opt' }, h('label', { for: name }, `${o.label}:`), i); }
    const i = h('input', { type: o.type === 'number' ? 'text' : o.type, inputMode: o.type === 'number' ? 'numeric' : null, class: o.type === 'range' ? null : 'field', id: name, min: o.min, max: o.max, value: now[k] });
    read[k] = () => (o.type === 'color' ? i.value : Math.max(o.min, Math.min(o.max, Math.round(Number(i.value)) || o.d)));
    return h('p', { class: `saver-opt${o.type === 'range' ? ' wide' : ''}` }, h('label', { for: name }, `${o.label}:`), o.type === 'range' ? h('span', { class: 'saver-range' }, h('span', { 'aria-hidden': 'true' }, o.low), i, h('span', { 'aria-hidden': 'true' }, o.high)) : i);
  });
  return { nodes, save: () => settings.set('saverOptions', { ...settings.get('saverOptions'), [id]: Object.fromEntries(Object.entries(read).map(([k, f]) => [k, f()])) }) };
}

/** Opens the Settings window. Resolves true when something was saved. */
export const setupSaver = (os, owner, id, name) => os.dialogs.modal({ title: `${name} Settings`, owner, width: 360, build(win, done) {
  const c = saverControls(id, `so-${win.id}`), err = h('p', { class: 'field-error', role: 'alert' });
  const text = id === 'marquee' && h('input', { class: 'field', type: 'text', id: `mt-${win.id}`, maxLength: 120, value: settings.get('marqueeText'), 'data-autofocus': '' });
  const clock = settings.get('text3dClock'), custom = id === 'text3d' && h('input', { class: 'field', type: 'text', maxLength: 20, value: settings.get('text3d'), 'aria-label': 'Custom text', autocomplete: 'off', disabled: clock });
  const radio = (on, label) => { const r = h('input', { type: 'radio', name: `t3-${win.id}`, checked: clock === on, value: String(on) }); r.addEventListener('change', () => { custom.disabled = on; }); return h('label', { class: 'check-row' }, r, ` ${label}`); };
  const form = h('form', { class: 'dialog-form', onsubmit: (e) => {
    e.preventDefault();
    if (text) { if (!text.value.trim()) { err.textContent = 'Type some text first.'; text.focus(); return; } settings.set('marqueeText', text.value.trim()); }
    if (custom) { settings.set('text3dClock', form.querySelector('input[type=radio]:checked').value === 'true'); if (custom.value.trim()) settings.set('text3d', custom.value.trim()); }
    c.save(); done(true);
  } }, text && h('p', { class: 'saver-opt wide' }, h('label', { for: text.id }, 'Text to show:'), text), custom && h('fieldset', null, h('legend', null, 'Text'), radio(true, 'Time'), radio(false, 'Custom text:'), custom), c.nodes, err,
  h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel')));
  win.body.append(form); if (!text) (form.querySelector('input[type=radio]:checked') || form.querySelector('input, select')).dataset.autofocus = '';
} });
