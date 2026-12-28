// The Command Prompt's own Properties: cursor, history, font, size and colors.
import { h } from '../core/util.js';
import { tabs } from '../core/tabs.js';
import { settings } from '../core/settings.js';
import { withInstalled } from '../core/user-fonts.js';

/** The sixteen colors of a console, in the order that COLOR numbers them. */
export const COLORS = ['#000000', '#000080', '#008000', '#008080', '#800000', '#800080', '#808000', '#c0c0c0', '#808080', '#0000ff', '#00ff00', '#00ffff', '#ff0000', '#ff00ff', '#ffff00', '#ffffff'];
const NAMES = ['Black', 'Blue', 'Green', 'Aqua', 'Red', 'Purple', 'Yellow', 'White', 'Gray', 'Light Blue', 'Light Green', 'Light Aqua', 'Light Red', 'Light Purple', 'Light Yellow', 'Bright White'];
const SIZES = [10, 12, 13, 14, 16, 18, 20, 24, 28], PLAIN = ['Lucida Console', 'Courier New', 'Consolas'];
export const face = (c) => `"${c.font}", var(--font-mono)`;
/** Only fonts whose letters are all as wide as each other line up in columns. */
const even = (f) => { const g = document.createElement('canvas').getContext('2d'); g.font = `40px "${f}"`; return Math.abs(g.measureText('iiii').width - g.measureText('WWWW').width) < 0.5; };

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const group = (legend, ...kids) => h('fieldset', null, h('legend', null, legend), ...kids);

/** Resolves to { look, keep } or null. `size` is the window now, in letters: [across, down]. */
export function consoleProps(os, owner, look, { title, size, full, defaults }) {
  return os.dialogs.modal({ title: defaults ? 'Console Windows Properties' : `"${title}" Properties`, owner, width: 400, height: 440, build(win, done) {
    const d = { ...look, cols: look.cols || size[0], rows: look.rows || size[1], full }, id = (n) => `con-${n}-${win.id}`;
    const radio = (key, value, label) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name: id(key), checked: d[key] === value, onchange: () => { d[key] = value; } }), ` ${label}`);
    const check = (key, label) => h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked: d[key], onchange: (e) => { d[key] = e.target.checked; } }), ` ${label}`);
    const number = (key, label, min, max) => { const el = h('input', { type: 'number', class: 'field', id: id(key), min, max, value: d[key] }); el.addEventListener('change', () => { d[key] = Math.min(max, Math.max(min, Math.round(+el.value) || min)); el.value = d[key]; }); return [h('label', { for: el.id }, label), el]; };
    const pick = (key, label, list, onchange) => { const el = h('select', { class: 'field', id: id(key), onchange: () => { d[key] = typeof d[key] === 'number' ? +el.value : el.value; onchange(); } }, list.map((v) => h('option', { value: v, selected: v === d[key] }, v))); return [h('label', { for: el.id }, label), el]; };
    const sample = (popup, ...lines) => { const el = h('div', { class: 'con-sample', 'aria-hidden': 'true' }, lines.map((l) => h('div', null, l))); el.paint = () => { el.style.cssText = `background:${COLORS[popup ? d.popBack : d.back]};color:${COLORS[popup ? d.popText : d.text]};font:${d.size}px/1.35 ${face(d)}`; }; el.paint(); return el; };
    const t = tabs([
      { id: 'options', label: 'Options', build: () => h('div', { class: 'con-grid' },
        group('Cursor Size', radio('cursor', 'small', 'Small'), radio('cursor', 'medium', 'Medium'), radio('cursor', 'large', 'Large')), group('Display Options', radio('full', false, 'Window'), radio('full', true, 'Full Screen')),
        group('Command History', h('div', { class: 'con-row' }, number('history', 'Buffer Size:', 1, 999)), check('once', 'Discard Old Duplicates')), group('Edit Options', check('quick', 'QuickEdit Mode'), check('insert', 'Insert Mode')),
        h('p', { class: 'hint wide' }, 'With QuickEdit Mode, a right-click copies what is selected, or pastes when nothing is.')) },
      { id: 'font', label: 'Font', build: () => { const s = sample(false, 'C:\\WINDOWS> dir', 'SYSTEM       <DIR>', 'WIN      INI  478'), fonts = [...new Set([d.font, ...withInstalled(PLAIN).filter((f) => PLAIN.includes(f) || even(f))])];
        return h('div', null, h('div', { class: 'con-row' }, pick('size', 'Size:', SIZES, s.paint), pick('font', 'Font:', fonts, s.paint)), group('Selected Font', s), h('p', { class: 'hint' }, 'Sizes are in screen pixels. A font that is not on your computer shows as the closest one it has.')); } },
      { id: 'layout', label: 'Layout', build: () => h('div', null, group('Screen Buffer Size', h('div', { class: 'con-row' }, number('buffer', 'Height:', 25, 9999))), group('Window Size', h('div', { class: 'con-row' }, number('cols', 'Width:', 20, 250), number('rows', 'Height:', 5, 100))), h('p', { class: 'hint' }, 'The buffer is how many lines you can scroll back to. The window is measured in letters, and never grows past the desktop.')) },
      { id: 'colors', label: 'Colors', build: () => {
        let part = 'text'; const shots = [sample(false, 'C:\\WINDOWS> dir', 'SYSTEM       <DIR>'), sample(true, 'C:\\WINDOWS> dir', 'SYSTEM       <DIR>')], chips = h('div', { class: 'con-colors', role: 'radiogroup', 'aria-label': 'Color' }), rgb = h('output', { class: 'hint' });
        const draw = () => { const had = chips.contains(document.activeElement); chips.replaceChildren(...COLORS.map((c, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(d[part] === i), 'aria-label': NAMES[i], title: NAMES[i], tabIndex: d[part] === i ? 0 : -1, style: { background: c }, onclick: () => { d[part] = i; draw(); } }))); if (had) chips.children[d[part]].focus(); const n = parseInt(COLORS[d[part]].slice(1), 16); rgb.textContent = `Red: ${n >> 16}  Green: ${(n >> 8) & 255}  Blue: ${n & 255}`; for (const s of shots) s.paint(); };
        chips.addEventListener('keydown', (e) => { const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: 15, ArrowUp: 15 }[e.key]; if (!step) return; e.preventDefault(); d[part] = (d[part] + step) % 16; draw(); });
        const which = (key, label) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name: id('part'), checked: key === part, onchange: () => { part = key; draw(); } }), ` ${label}`); draw();
        return h('div', null, h('div', { class: 'con-grid' }, h('div', { role: 'group', 'aria-label': 'Part' }, which('text', 'Screen Text'), which('back', 'Screen Background')), h('div', null, which('popText', 'Popup Text'), which('popBack', 'Popup Background'))), chips, rgb, group('Selected Screen Colors', shots[0]), group('Selected Popup Colors', shots[1])); } },
    ], { label: win.title });
    const ok = async () => {
      if (win.el.contains(document.activeElement)) document.activeElement.blur(); // a number still being typed counts
      const { full: whole, ...rest } = d; for (const [k, i] of [['cols', 0], ['rows', 1]]) if (rest[k] === (look[k] || size[i])) rest[k] = 0; // left as it was
      if (defaults) { done({ look: rest, keep: true, full: whole }); return; }
      const keep = await os.dialogs.modal({ title: 'Apply Properties to Shortcut', owner: win, width: 340, build(w, end) {
        let save = false; const one = (v, label) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name: `con-keep-${w.id}`, checked: v === save, onchange: () => { save = v; }, ...(v ? {} : { 'data-autofocus': '' }) }), ` ${label}`);
        w.body.append(h('div', { class: 'wp-para' }, one(false, 'Apply properties to current window only'), one(true, 'Save properties for future windows')), h('div', { class: 'button-row' }, btn('OK', () => end({ save }), { class: 'btn default' }), btn('Cancel', () => end(null)))); } });
      if (keep) done({ look: rest, keep: keep.save, full: whole });
    };
    win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, btn('OK', ok), btn('Cancel', () => done(null))));
  } });
}
/** What new windows start with. */
export const saved = () => settings.get('console');
