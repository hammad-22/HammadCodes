// The windows Paint opens from its Image and View menus, and what they do to a picture.
import { h } from '../core/util.js';
import { skewed, toUnit, fromUnit } from '../core/paint-engine.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const canvasOf = (w, hh, back) => { const c = h('canvas', { width: w, height: hh }), g = c.getContext('2d', { willReadFrequently: true }); if (back) { g.fillStyle = back; g.fillRect(0, 0, w, hh); } return [c, g]; };

/** Flips or turns: how is 'h', 'v', 90, 180 or 270. */
export function turned(src, how) {
  const quarter = how === 90 || how === 270, [c, g] = canvasOf(quarter ? src.height : src.width, quarter ? src.width : src.height);
  g.translate(c.width / 2, c.height / 2); if (how === 'h') g.scale(-1, 1); else if (how === 'v') g.scale(1, -1); else g.rotate(how * Math.PI / 180);
  g.drawImage(src, -src.width / 2, -src.height / 2); return c;
}
/** Stretches by percent, then skews by degrees. The new corners take the background color. */
export function reshaped(src, o, back) {
  const { w, h: hh, sw, sh } = skewed(src.width, src.height, o), [c, g] = canvasOf(w, hh, back), kx = Math.tan(o.right * Math.PI / 180), ky = Math.tan(o.fall * Math.PI / 180), wide = Math.abs(kx) * sh;
  if (ky < 0) g.translate(0, -ky * w); g.transform(1, ky, 0, 1, 0, 0); if (kx > 0) g.translate(wide, 0); g.transform(1, 0, -kx, 1, 0, 0);
  g.drawImage(src, 0, 0, sw, sh); return c;
}

const radios = (win, name, list, value, onPick) => list.map(([v, t]) => { const r = h('input', { type: 'radio', name: `${name}-${win.id}`, value: v, checked: v === value }); r.addEventListener('change', () => onPick(v)); return h('label', { class: 'check-row' }, r, ` ${t}`); });
const form = (win, ok, cancel, body, extra = []) => win.body.append(h('form', { class: 'dialog-form paint-form', onsubmit: (e) => { e.preventDefault(); ok(); } }, h('div', null, body), h('div', { class: 'button-row side' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), btn('Cancel', cancel), extra)));

export const flipRotate = (os, owner) => os.dialogs.modal({ title: 'Flip and Rotate', owner, width: 330, build(win, done) {
  let how = 'h', angle = 90; const angles = h('div', { class: 'ms-sub' }, radios(win, 'angle', [[90, '90°'], [180, '180°'], [270, '270°']], 90, (v) => { angle = v; }));
  const lock = () => angles.querySelectorAll('input').forEach((i) => { i.disabled = how !== 'turn'; });
  const top = radios(win, 'how', [['h', 'Flip horizontal'], ['v', 'Flip vertical'], ['turn', 'Rotate by angle']], 'h', (v) => { how = v; lock(); }); top[0].querySelector('input').dataset.autofocus = '';
  form(win, () => done(how === 'turn' ? angle : how), () => done(null), h('fieldset', null, h('legend', null, 'Flip or rotate'), top, angles)); lock();
} });

export const stretchSkew = (os, owner, size, max) => os.dialogs.modal({ title: 'Stretch and Skew', owner, width: 390, build(win, done) {
  const field = (id, label, unit, value) => { const i = h('input', { class: 'field', type: 'text', inputMode: 'numeric', id: `${id}-${win.id}`, value }); return [i, h('p', { class: 'paint-num' }, h('label', { for: i.id }, label), i, h('span', null, unit))]; };
  const [across, a] = field('sx', 'Horizontal:', '%', 100), [down, b] = field('sy', 'Vertical:', '%', 100), [right, c] = field('kx', 'Skew horizontal:', 'degrees', 0), [fall, d] = field('ky', 'Skew vertical:', 'degrees', 0), err = h('p', { class: 'field-error', role: 'alert' }); across.dataset.autofocus = '';
  const bad = (i, text) => { err.textContent = text; i.focus(); i.select(); };
  form(win, () => {
    for (const i of [across, down]) if (!(/^\s*\d+\s*$/.test(i.value) && +i.value >= 1 && +i.value <= 500)) { bad(i, 'Type a whole number from 1 to 500.'); return; }
    for (const i of [right, fall]) if (!(/^\s*-?\d+\s*$/.test(i.value) && Math.abs(i.value) < 90)) { bad(i, 'Type a whole number from -89 to 89.'); return; }
    const o = { across: +across.value, down: +down.value, right: +right.value, fall: +fall.value }, n = skewed(size.w, size.h, o); if (Math.max(n.w, n.h) > max) { bad(across, `The picture would be larger than ${max} pixels.`); return; }
    done(o);
  }, () => done(null), [h('fieldset', null, h('legend', null, 'Stretch'), a, b), h('fieldset', null, h('legend', null, 'Skew'), c, d), err]);
} });

export const attributes = (os, owner, size, max, standard) => os.dialogs.modal({ title: 'Attributes', owner, width: 360, build(win, done) {
  let unit = 'pixels', px = { ...size }, mono = false; const wide = h('input', { class: 'field', type: 'text', id: `aw-${win.id}`, 'data-autofocus': '' }), tall = h('input', { class: 'field', type: 'text', id: `ah-${win.id}` }), err = h('p', { class: 'field-error', role: 'alert' });
  const show = () => { wide.value = toUnit(px.w, unit); tall.value = toUnit(px.h, unit); }, read = () => { const w = fromUnit(Number(wide.value), unit), hh = fromUnit(Number(tall.value), unit), good = (n) => n >= 1 && n <= max; if (!good(w) || !good(hh)) { err.textContent = `Type two sizes from ${toUnit(1, unit)} to ${toUnit(max, unit)}.`; (good(w) ? tall : wide).select(); return null; } err.textContent = ''; return { w, h: hh }; };
  form(win, () => { const r = read(); if (r) done({ ...r, mono }); }, () => done(null), [h('p', { class: 'paint-num' }, h('label', { for: wide.id }, 'Width:'), wide, h('label', { for: tall.id }, 'Height:'), tall),
    h('fieldset', null, h('legend', null, 'Units'), radios(win, 'unit', [['inches', 'Inches'], ['cm', 'Cm'], ['pixels', 'Pixels']], unit, (v) => { px = read() || px; unit = v; show(); })), h('fieldset', null, h('legend', null, 'Colors'), radios(win, 'mono', [[true, 'Black and white'], [false, 'Colors']], false, (v) => { mono = v; })), err],
  btn('Default', () => { px = { ...standard }; show(); })); show();
} });

export const customZoom = (os, owner, zooms, now) => os.dialogs.modal({ title: 'Custom Zoom', owner, width: 300, build(win, done) {
  let z = now; const rows = radios(win, 'zoom', zooms.map((n) => [n, `${n * 100}%`]), now, (v) => { z = v; }); rows[zooms.indexOf(now)].querySelector('input').dataset.autofocus = '';
  form(win, () => done(z), () => done(null), [h('p', null, `Current zoom: ${now * 100}%`), h('fieldset', null, h('legend', null, 'Zoom to'), rows)]);
} });

/** View Bitmap: the picture alone, until any key or click. */
export function viewBitmap(canvas, scope, onDone) {
  const s = scope.child('view'), el = h('div', { class: 'paint-full', role: 'dialog', 'aria-label': 'View Bitmap. Press any key to go back.', tabIndex: -1 }, h('img', { src: canvas.toDataURL(), alt: 'The picture' }));
  s.add(() => { el.remove(); }); document.body.append(el); el.focus();
  const close = (e) => { if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); s.dispose(); onDone(); };
  s.on(window, 'keydown', close, true); s.on(el, 'click', close); s.on(el, 'contextmenu', close);
}
