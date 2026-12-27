// Private Character Editor: draw a character on a grid, keep it under a code of its own, and use it in any program.
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { FONTS } from '../core/rtf.js';
import { SIZE, FIRST, COUNT, blank, codeName, pack, unpack } from '../core/eudc.js';

const NAME = 'Private Character Editor', keyOf = (c) => c.toString(16).toUpperCase(), chars = () => settings.get('eudc');
const TOOLS = [['pencil', 'Pencil', 'M4 16l9-9 3 3-9 9H4z'], ['brush', 'Brush', 'M5 15h6v-6H5zM12 8l5-5'], ['line', 'Straight Line', 'M4 16L16 4'], ['rect', 'Hollow Rectangle', 'M4 5h12v10H4z'], ['box', 'Filled Rectangle', 'M4 5h12v10H4z'], ['ring', 'Hollow Ellipse', 'M10 4.500c4 0 6.500 2.300 6.500 5.500s-2.500 5.500-6.500 5.500-6.500-2.300-6.500-5.500S6 4.500 10 4.500z'], ['disc', 'Filled Ellipse', 'M10 4.500c4 0 6.500 2.300 6.500 5.500s-2.500 5.500-6.500 5.500-6.500-2.300-6.500-5.500S6 4.500 10 4.500z'], ['eraser', 'Eraser', 'M4 13l7-8 5 4-6 7H7z']];
const FULL = ['box', 'disc', 'pencil'];
const toolIcon = ([id, , d]) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('width', 20); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); p.setAttribute('fill', FULL.includes(id) ? 'currentColor' : 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', 1.6); s.append(p); return s; };

/** Every cell of a shape between two corners. */
export function shape(kind, [x0, y0], [x1, y1]) {
  const out = [], add = (x, y) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) out.push(y * SIZE + x); };
  if (kind === 'line' || kind === 'pencil') { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) add(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)); return out; }
  const [l, r] = [Math.min(x0, x1), Math.max(x0, x1)], [t, b] = [Math.min(y0, y1), Math.max(y0, y1)], cx = (l + r) / 2, cy = (t + b) / 2, rx = (r - l) / 2 + 0.5, ry = (b - t) / 2 + 0.5, inside = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) { if (kind === 'box' || (kind === 'rect' && (x === l || x === r || y === t || y === b)) || (kind === 'disc' && inside(x, y)) || (kind === 'ring' && inside(x, y) && !(inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1)))) add(x, y); }
  return out;
}

/** The Select Code box. Resolves to a code, or null. */
const selectCode = (os, owner, code) => os.dialogs.modal({ title: 'Select Code', owner, width: 380, build(w, done) {
  let at = code - FIRST; const say = h('p', { role: 'status' }), have = chars();
  const cells = Array.from({ length: COUNT }, (_, i) => h('div', { role: 'option', id: `sc${w.id}-${i}`, dataset: { i }, 'aria-label': `${codeName(FIRST + i)}${have[keyOf(FIRST + i)] ? ', drawn' : ', empty'}` }, have[keyOf(FIRST + i)] ? String.fromCharCode(FIRST + i) : ''));
  const grid = h('div', { class: 'cm-grid ec-codes', role: 'listbox', tabIndex: 0, 'aria-label': 'Codes', 'data-autofocus': '' }, cells);
  const mark = () => { cells.forEach((c, i) => { c.classList.toggle('on', i === at); c.setAttribute('aria-selected', String(i === at)); }); grid.setAttribute('aria-activedescendant', cells[at].id); cells[at].scrollIntoView({ block: 'nearest' }); say.textContent = `Code: ${codeName(FIRST + at)}${have[keyOf(FIRST + at)] ? '' : ' (empty)'}`; };
  grid.addEventListener('click', (e) => { const c = e.target.closest('[data-i]'); if (c) { at = +c.dataset.i; mark(); } }); grid.addEventListener('dblclick', (e) => { if (e.target.closest('[data-i]')) done(FIRST + at); });
  grid.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(FIRST + at); return; } const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length, to = { ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: at - cols, ArrowDown: at + cols, Home: 0, End: COUNT - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); if (to >= 0 && to < COUNT) { at = to; mark(); } });
  w.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'Select a code to assign to a new character, or a character to change.'), grid, say), h('div', { class: 'button-row' }, os.dialogs.button('OK', () => done(FIRST + at)), os.dialogs.button('Cancel', () => done(null)))); mark();
} });

register({
  id: 'eudcedit', name: NAME, icon: 'charmap', category: 'Accessories', width: 520, height: 560, minWidth: 300, minHeight: 420, single: true, keywords: 'eudcedit draw font glyph symbol custom',
  open(win, args, os) {
    const s = win.scope, { dialogs } = os; let code = FIRST, grid = blank(), saved = pack(grid), tool = 'pencil', undo = [], redo = [], lines = true, cur = [24, 24], keys = false, ghost = null;
    const canvas = h('canvas', { class: 'eu-grid', tabIndex: 0, role: 'application', 'data-autofocus': '' }), x = canvas.getContext('2d'), small = h('canvas', { width: SIZE, height: SIZE, class: 'eu-small', role: 'img', 'aria-label': 'The character at small sizes' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span')), tools = TOOLS.map((t) => h('button', { type: 'button', class: 'tool-btn', role: 'radio', 'aria-label': t[1], title: t[1], dataset: { tool: t[0] }, onclick: () => setTool(t[0]) }, toolIcon(t)));
    const dirty = () => pack(grid) !== saved; win.unsaved = dirty;
    const setTool = (t) => { tool = t; tools.forEach((b) => { const on = b.dataset.tool === t; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); };
    function draw() {
      const px = canvas.width, c = px / SIZE; x.fillStyle = '#fff'; x.fillRect(0, 0, px, px); x.fillStyle = '#000';
      const shown = ghost ? grid.slice() : grid; if (ghost) for (const i of ghost.cells) shown[i] = ghost.ink;
      for (let y = 0; y < SIZE; y++) for (let k = 0; k < SIZE; k++) if (shown[y * SIZE + k]) x.fillRect(Math.floor(k * c), Math.floor(y * c), Math.ceil(c), Math.ceil(c));
      if (lines && c >= 4) { x.strokeStyle = '#b9c0cf'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i <= SIZE; i++) { const p = Math.round(i * c) + 0.5; x.moveTo(p, 0); x.lineTo(p, px); x.moveTo(0, p); x.lineTo(px, p); } x.stroke(); }
      if (keys && document.activeElement === canvas) { x.strokeStyle = '#e03a1e'; x.lineWidth = Math.max(2, c / 4); x.strokeRect(cur[0] * c, cur[1] * c, c, c); }
      const g = small.getContext('2d'), d = g.createImageData(SIZE, SIZE); for (let i = 0; i < shown.length; i++) { const v = shown[i] ? 0 : 255; d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0);
      const n = shown.reduce((a, b) => a + b, 0); canvas.setAttribute('aria-label', `Drawing grid for ${codeName(code)}, 50 by 50, ${n} filled. Cell ${cur[0] + 1}, ${cur[1] + 1} is ${grid[cur[1] * SIZE + cur[0]] ? 'filled' : 'empty'}. Arrow keys move, Space fills.`);
      status.lastChild.textContent = codeName(code); win.setTitle(`${NAME} - ${codeName(code)}${dirty() ? '*' : ''}`);
    }
    const change = (next) => { if (next.every((v, i) => v === grid[i])) { draw(); return; } undo.push(grid); if (undo.length > 60) undo.shift(); redo = []; grid = next; draw(); }, step = (a, b) => { if (!a.length) return; b.push(grid); grid = a.pop(); draw(); };
    const put = (cells, ink) => { const n = grid.slice(); for (const i of cells) n[i] = ink; change(n); };
    const cellAt = (e) => { const r = canvas.getBoundingClientRect(), k = (v, a, w) => Math.min(SIZE - 1, Math.max(0, Math.floor((v - a) / w * SIZE))); return [k(e.clientX, r.left, r.width), k(e.clientY, r.top, r.height)]; };
    s.on(canvas, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    s.on(canvas, 'pointermove', (e) => { const [a, b] = cellAt(e); status.firstChild.textContent = `${a + 1}, ${b + 1}`; });
    s.on(canvas, 'pointerdown', (e) => {
      if (e.button === 1 || ghost) return; e.preventDefault(); keys = false; canvas.focus(); canvas.setPointerCapture(e.pointerId); const from = cellAt(e), free = ['pencil', 'brush', 'eraser'].includes(tool), wide = { brush: 1, eraser: 2 }[tool] || 0, cells = new Set(); let last = from;
      ghost = { cells: [], ink: e.button === 2 || tool === 'eraser' ? 0 : 1 };
      const move = (ev) => { const to = cellAt(ev); if (free) { for (const i of shape('line', last, to)) for (let dy = -wide; dy <= wide; dy++) for (let dx = -wide; dx <= wide; dx++) { const a = i % SIZE + dx, b = Math.floor(i / SIZE) + dy; if (a >= 0 && b >= 0 && a < SIZE && b < SIZE) cells.add(b * SIZE + a); } last = to; ghost.cells = [...cells]; } else { let [a, b] = to; if (ev.shiftKey && tool !== 'line') { const d = Math.max(Math.abs(a - from[0]), Math.abs(b - from[1])); a = from[0] + Math.sign(a - from[0]) * d; b = from[1] + Math.sign(b - from[1]) * d; } ghost.cells = shape(tool, from, [a, b]); } draw(); };
      const up = (ev) => { canvas.removeEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) canvas.removeEventListener(t, up); const g = ghost; ghost = null; cur = cellAt(ev); if (ev.type === 'pointerup') put(g.cells, g.ink); else draw(); };
      move(e); canvas.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, up);
    });
    s.on(canvas, 'keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); keys = true; cur = cur.map((v, i) => Math.min(SIZE - 1, Math.max(0, v + d[i]))); status.firstChild.textContent = `${cur[0] + 1}, ${cur[1] + 1}`; draw(); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); keys = true; const i = cur[1] * SIZE + cur[0]; put([i], grid[i] ? 0 : 1); } });
    s.on(canvas, 'focus', () => draw()); s.on(canvas, 'blur', () => draw());
    const bar = h('div', { class: 'eu-tools', role: 'radiogroup', 'aria-label': 'Tools' }, tools);
    s.on(bar, 'keydown', (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (TOOLS.findIndex((t) => t[0] === tool) + d + TOOLS.length) % TOOLS.length; setTool(TOOLS[i][0]); tools[i].focus(); });

    function save() { const all = { ...chars() }, k = keyOf(code); if (grid.some(Boolean)) all[k] = pack(grid); else delete all[k]; settings.set('eudc', all); saved = pack(grid); draw(); status.firstChild.textContent = 'Saved.'; os.announce(`${codeName(code)} saved.`); return true; }
    const settle = async () => { if (!dirty()) return true; win.focus(); const a = await dialogs.saveChanges({ name: `the character at ${codeName(code)}`, title: NAME, owner: win }); return a === 'cancel' ? false : a === 'save' ? save() : true; };
    const load = (c) => { code = c; const t = chars()[keyOf(c)]; grid = t ? unpack(t) : blank(); saved = pack(grid); undo = []; redo = []; draw(); };
    const choose = async () => { if (!(await settle())) return; const c = await selectCode(os, win, code); if (c !== null && c !== undefined && !win.closed) { load(c); canvas.focus(); } };
    win.beforeClose = settle;
    /** A letter of an ordinary font, as something to start from. */
    async function copyLetter() {
      const got = await dialogs.modal({ title: 'Copy Character', owner: win, width: 290, build(w, done) { const c = h('input', { class: 'field', id: `eu-c-${w.id}`, maxLength: 2, value: 'A', autocomplete: 'off', 'data-autofocus': '' }), f = h('select', { class: 'field', id: `eu-f-${w.id}` }, FONTS.map((n) => h('option', { value: n }, n))); w.body.append(h('form', { onsubmit: (e) => { e.preventDefault(); const [ch] = c.value.trim(); if (ch) done([ch, f.value]); else c.focus(); } }, h('div', { class: 'wp-para' }, h('div', { class: 'nv-grid' }, h('label', { for: c.id }, 'Character:'), c, h('label', { for: f.id }, 'Font:'), f)), h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), dialogs.button('Cancel', () => done(null))))); } });
      if (!got || win.closed) return; const k = 4, c = h('canvas', { width: SIZE * k, height: SIZE * k }), g = c.getContext('2d', { willReadFrequently: true }); g.font = `${SIZE * k * 0.9}px "${got[1]}", sans-serif`; g.textAlign = 'center'; g.fillText(got[0], c.width / 2, c.height * 0.8);
      const d = g.getImageData(0, 0, c.width, c.height).data; change(Uint8Array.from({ length: SIZE * SIZE }, (_, i) => { let a = 0; for (let y = 0; y < k; y++) for (let q = 0; q < k; q++) a += d[((Math.floor(i / SIZE) * k + y) * c.width + (i % SIZE) * k + q) * 4 + 3]; return a / k / k > 127 ? 1 : 0; }));
    }
    const remap = (fn) => change(Uint8Array.from({ length: SIZE * SIZE }, (_, i) => { const [a, b] = fn(i % SIZE, Math.floor(i / SIZE)); return a >= 0 && b >= 0 && a < SIZE && b < SIZE ? grid[b * SIZE + a] : 0; })), E = SIZE - 1;
    const copy = async () => { try { await navigator.clipboard.writeText(String.fromCharCode(code)); status.firstChild.textContent = 'Copied. Paste it in any program here.'; } catch { dialogs.error('This browser did not allow copying. Character Map can copy it too.', NAME, win); } };
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Select Code...', shortcut: 'Ctrl+O', action: choose }, { label: 'S&ave Character', shortcut: 'Ctrl+S', action: save }, { sep: true }, { label: '&Character Map', icon: 'charmap', action: () => launch('charmap', { group: 'private' }) }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', disabled: !undo.length, action: () => step(undo, redo) }, { label: '&Redo', shortcut: 'Ctrl+Y', disabled: !redo.length, action: () => step(redo, undo) }, { sep: true }, { label: '&Copy Character...', action: copyLetter }, { label: 'Copy to C&lipboard', disabled: !chars()[keyOf(code)], action: copy }, { label: 'Cl&ear', shortcut: 'Del', disabled: !grid.some(Boolean), action: () => change(blank()) }] },
      { label: '&View', items: [{ label: '&Grid', checked: lines, action: () => { lines = !lines; draw(); } }] },
      { label: '&Tools', items: [...TOOLS.map(([id, label]) => ({ label, radio: tool === id, action: () => setTool(id) })), { sep: true }, { label: '&Flip/Rotate', items: [{ label: 'Flip &horizontal', action: () => remap((a, b) => [E - a, b]) }, { label: 'Flip &vertical', action: () => remap((a, b) => [a, E - b]) }, { label: '&Rotate by 90\u00b0', action: () => remap((a, b) => [b, E - a]) }] }, { label: '&Move', items: [['&Left', 1, 0], ['&Right', -1, 0], ['&Up', 0, 1], ['&Down', 0, -1]].map(([label, dx, dy]) => ({ label, action: () => remap((a, b) => [a + dx, b + dy]) })) }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'charmap' }) }] },
    ]);
    win.keys({ 'Mod+S': save, 'Mod+O': choose, 'Mod+Z': () => step(undo, redo), 'Mod+Y': () => step(redo, undo), Delete: () => change(blank()) });
    const well = h('div', { class: 'eu-well' }, canvas); win.body.append(h('div', { class: 'eu' }, h('div', { class: 'eu-side' }, bar, h('span', { class: 'eu-view' }, small)), well), status);
    const fit = () => { const w = Math.max(100, Math.min(well.clientWidth, well.clientHeight) - 12), d = Math.min(2, devicePixelRatio || 1); canvas.style.width = canvas.style.height = `${w}px`; canvas.width = canvas.height = Math.round(w * d); draw(); }, ro = new ResizeObserver(fit); ro.observe(well); s.add(() => ro.disconnect());
    setTool('pencil'); load(FIRST + Math.max(0, Array.from({ length: COUNT }, (_, i) => i).find((i) => !chars()[keyOf(FIRST + i)]) ?? 0)); fit();
  },
});
