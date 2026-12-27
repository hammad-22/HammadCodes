// Edit Colors: the box Windows programs share for choosing any color.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { BASIC, fromHsl, toHex, toHsl, toRgb } from '../core/colors.js';

const FW = 176, FH = 150;
/** Resolves to '#rrggbb', or null when it is closed without a choice. */
export const editColors = (os, owner, start) => os.dialogs.modal({ title: 'Edit Colors', owner, width: 474, build(w, done) {
  let rgb = toRgb(start), hsl = toHsl(rgb), slot = 0; const own = () => settings.get('customColors');
  const cell = (c, name, fn) => h('button', { type: 'button', class: 'ec-cell', style: { background: c }, 'aria-label': name, title: name, onclick: fn, ondblclick: () => done(toHex(rgb)) });
  const basic = h('div', { class: 'ec-cells', role: 'group', 'aria-label': 'Basic colors' }, BASIC.map((c) => cell(c, c, () => set(toRgb(c))))), custom = h('div', { class: 'ec-cells', role: 'group', 'aria-label': 'Custom colors' });
  const field = h('canvas', { width: FW, height: FH, class: 'ec-field', 'aria-hidden': 'true' }), bar = h('canvas', { width: 14, height: FH, class: 'ec-bar', 'aria-hidden': 'true' }), sample = h('div', { class: 'ec-now', role: 'img' });
  const f = field.getContext('2d'), b = bar.getContext('2d'), across = f.createLinearGradient(0, 0, FW, 0), down = f.createLinearGradient(0, 0, 0, FH);
  for (let i = 0; i <= 6; i++) across.addColorStop(i / 6, `hsl(${i * 60} 100% 50%)`); down.addColorStop(0, 'rgb(128 128 128 / 0)'); down.addColorStop(1, 'rgb(128 128 128)');
  const nums = [['Hue:', 239], ['Sat:', 240], ['Lum:', 240], ['Red:', 255], ['Green:', 255], ['Blue:', 255]].map(([label, max], i) => { const n = h('input', { class: 'field', id: `ec-${w.id}-${i}`, type: 'number', min: 0, max, step: 1 });
    n.addEventListener('input', () => { if (!Number.isFinite(n.valueAsNumber)) return; const v = Math.min(max, Math.max(0, Math.round(n.valueAsNumber))); if (i < 3) { hsl[i] = v; rgb = fromHsl(hsl); } else { rgb[i - 3] = v; hsl = toHsl(rgb); } draw(n); }); n.addEventListener('blur', () => draw()); return [h('label', { for: n.id }, label), n]; });
  function draw(skip) {
    f.fillStyle = across; f.fillRect(0, 0, FW, FH); f.fillStyle = down; f.fillRect(0, 0, FW, FH);
    const x = hsl[0] / 239 * FW, y = (1 - hsl[1] / 240) * FH; f.strokeStyle = '#000'; f.lineWidth = 2; f.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { f.moveTo(x + dx * 4, y + dy * 4); f.lineTo(x + dx * 9, y + dy * 9); } f.stroke();
    const g = b.createLinearGradient(0, 0, 0, FH); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, toHex(fromHsl([hsl[0], hsl[1], 240 - i * 30]))); b.fillStyle = g; b.fillRect(0, 0, 14, FH); bar.parentElement?.style.setProperty('--at', `${(1 - hsl[2] / 240) * 100}%`);
    const c = toHex(rgb); sample.style.background = c; sample.setAttribute('aria-label', `Color ${c}`); [...hsl, ...rgb].forEach((v, i) => { const n = nums[i][1]; if (n !== skip && n.value !== String(v)) n.value = v; });
    for (const [i, el] of [...basic.children].entries()) el.setAttribute('aria-pressed', String(BASIC[i] === c && BASIC.indexOf(c) === i));
  }
  const set = (v) => { rgb = [...v]; hsl = toHsl(rgb); draw(); };
  const drawOwn = () => custom.replaceChildren(...own().map((c, i) => { const el = cell(c, `Custom color ${i + 1}: ${c}`, () => { slot = i; set(toRgb(c)); drawOwn(); custom.children[i].focus(); }); el.setAttribute('aria-pressed', String(i === slot)); return el; }));
  const drag = (el, fn) => el.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); el.setPointerCapture(e.pointerId); const move = (ev) => { const r = el.getBoundingClientRect(), k = (v) => Math.min(1, Math.max(0, v)); fn(k((ev.clientX - r.left) / r.width), k((ev.clientY - r.top) / r.height)); rgb = fromHsl(hsl); draw(); }, up = () => { el.removeEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) el.removeEventListener(t, up); }; move(e); el.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, up); });
  drag(field, (x, y) => { hsl[0] = Math.round(x * 239); hsl[1] = Math.round((1 - y) * 240); if (hsl[2] === 0 || hsl[2] === 240) hsl[2] = 120; }); drag(bar, (x, y) => { hsl[2] = Math.round((1 - y) * 240); });
  const keep = () => { const l = [...own()], i = l[slot] !== '#ffffff' && l.includes('#ffffff') ? l.indexOf('#ffffff') : slot; l[i] = toHex(rgb); slot = (i + 1) % l.length; settings.set('customColors', l); drawOwn(); };
  w.body.append(h('form', { class: 'ec', onsubmit: (e) => { e.preventDefault(); done(toHex(rgb)); } },
    h('div', null, h('p', null, 'Basic colors:'), basic, h('p', null, 'Custom colors:'), custom, h('div', { class: 'ec-ok' }, h('button', { type: 'submit', class: 'btn', 'data-autofocus': '' }, 'OK'), os.dialogs.button('Cancel', () => done(null)))),
    h('div', null, h('div', { class: 'ec-pick' }, field, h('div', { class: 'ec-lum' }, bar)), h('div', { class: 'ec-nums' }, h('div', { class: 'ec-sample' }, sample, h('small', null, 'Color')), h('div', { class: 'ec-grid' }, nums.slice(0, 3).flat()), h('div', { class: 'ec-grid' }, nums.slice(3).flat())), os.dialogs.button('&Add to Custom Colors', keep)))); drawOwn(); draw();
} });
