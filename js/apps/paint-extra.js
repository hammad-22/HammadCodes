// The parts of Paint that hold something above the page until it is set down:
// selections, text, polygons and curves.
import { withInstalled } from '../core/user-fonts.js';
import { dropColor, hexToRgb } from '../core/paint-engine.js';
import { h, clamp } from '../core/util.js';

let clip = null; // the last piece cut or copied, shared by every Paint window
const FONTS = ['Tahoma', 'Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Trebuchet MS', 'Impact'];
const box = (a, b, W, H) => { const l = clamp(Math.min(a.x, b.x), 0, W), t = clamp(Math.min(a.y, b.y), 0, H); return { x: Math.round(l), y: Math.round(t), w: Math.round(clamp(Math.max(a.x, b.x), 0, W) - l), h: Math.round(clamp(Math.max(a.y, b.y), 0, H) - t) }; };

/** Breaks text into lines no wider than `width`, keeping the lines the person typed. */
export function wrapText(text, width, measure) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (let word of para.split(/(?<= )/)) {
      if (line && measure((line + word).trimEnd()) > width) { out.push(line.trimEnd()); line = ''; }
      while (word.length > 1 && measure(word.trimEnd()) > width) { let n = word.length - 1; while (n > 1 && measure(word.slice(0, n)) > width) n--; out.push(word.slice(0, n)); word = word.slice(n); }
      line += word;
    }
    out.push(line.trimEnd());
  }
  return out;
}

/** `p` is the live Paint window: canvas, x, over, ox, paper, scope, at(), push(), pen(), and getters for color, back and zoom. */
export function createExtras(p) {
  const { canvas, x, over, ox, paper, scope } = p;
  let sel = null, text = null, pts = null, curve = null, drag = null;
  const frame = h('div', { class: 'marquee paint-sel', hidden: true }, ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((d) => h('i', { dataset: { edge: d } })));
  paper.append(frame);
  const wipe = () => ox.clearRect(0, 0, over.width, over.height), pct = (el, r) => Object.assign(el.style, { left: `${r.x / canvas.width * 100}%`, top: `${r.y / canvas.height * 100}%`, width: `${r.w / canvas.width * 100}%`, height: `${r.h / canvas.height * 100}%` });
  const outline = (list, close) => { ox.beginPath(); list.forEach((q, i) => (i ? ox.lineTo(q.x, q.y) : ox.moveTo(q.x, q.y))); if (close) ox.closePath(); };
  function paint() { frame.hidden = !sel; if (!sel) { if (!pts && !curve) wipe(); return; } pct(frame, sel); wipe(); if (sel.img) ox.drawImage(shown(), sel.x, sel.y, sel.w, sel.h); }
  let keyed = {}; // the piece without its background color, for when Draw Opaque is off
  function shown() {
    if (p.opaque) return sel.img; if (keyed.img === sel.img && keyed.back === p.back) return keyed.c;
    const w = sel.img.naturalWidth || sel.img.width, hh = sel.img.naturalHeight || sel.img.height, c = h('canvas', { width: w, height: hh }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(sel.img, 0, 0); const d = g.getImageData(0, 0, w, hh); dropColor(d, hexToRgb(p.back)); g.putImageData(d, 0, 0); keyed = { img: sel.img, back: p.back, c }; return c;
  }
  function piece() { // a copy of what is selected
    if (sel.img) { const c = h('canvas', { width: Math.max(1, sel.w), height: Math.max(1, sel.h) }); c.getContext('2d').drawImage(sel.img, 0, 0, c.width, c.height); return c; }
    const c = h('canvas', { width: sel.w, height: sel.h }), g = c.getContext('2d');
    if (sel.path) { g.beginPath(); sel.path.forEach((q) => g.lineTo(q.x - sel.x, q.y - sel.y)); g.closePath(); g.clip(); } g.drawImage(canvas, -sel.x, -sel.y); return c;
  }
  function hole() { x.save(); x.fillStyle = p.back; if (sel.path) { x.beginPath(); sel.path.forEach((q) => x.lineTo(q.x, q.y)); x.closePath(); x.fill(); } else x.fillRect(sel.x, sel.y, sel.w, sel.h); x.restore(); }
  function lift(keep) { if (sel.img) return; const s = sel; sel = null; p.push(); sel = s; const img = piece(); if (!keep) hole(); sel.img = img; }
  const drop = () => { sel = text = pts = curve = null; frame.hidden = true; paper.querySelector('.paint-text')?.remove(); p.bar.hidden = true; wipe(); };

  // ---- Text ----
  const font = h('select', { class: 'field', 'aria-label': 'Font' }, withInstalled(FONTS).map((f) => h('option', null, f))), size = h('select', { class: 'field', 'aria-label': 'Font size' }, [8, 10, 12, 14, 18, 24, 36, 48, 72].map((n) => h('option', { selected: n === 18 }, n)));
  const flag = (label, t, st) => { const b = h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, 'aria-pressed': 'false', style: st }, t); b.addEventListener('click', () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); styleText(); text?.area.focus(); }); return b; };
  const bold = flag('Bold', 'B', { fontWeight: 700 }), italic = flag('Italic', 'I', { fontStyle: 'italic' }), on = (b) => b.getAttribute('aria-pressed') === 'true';
  p.bar.append(font, size, bold, italic);
  const face = (px) => `${on(italic) ? 'italic ' : ''}${on(bold) ? '700 ' : ''}${px}px "${font.value}", sans-serif`;
  const styleText = () => { if (text) Object.assign(text.area.style, { font: face(size.value * p.zoom), lineHeight: '1.2', color: p.color }); };
  for (const f of [font, size]) f.addEventListener('change', () => { styleText(); text?.area.focus(); });
  function startText(r) {
    if (r.w < 20 || r.h < 14) Object.assign(r, { w: Math.min(220, canvas.width - r.x), h: Math.min(Math.max(48, size.value * 1.5), canvas.height - r.y) });
    const area = h('textarea', { class: 'paint-text', 'aria-label': 'Text to add to the picture', spellcheck: false }); pct(area, r); area.addEventListener('pointerdown', (e) => e.stopPropagation()); area.addEventListener('contextmenu', (e) => e.stopPropagation());
    paper.append(area); text = { r, area }; p.bar.hidden = false; styleText(); area.focus({ preventScroll: true });
  }
  function setText() {
    const { r, area } = text, value = area.value; text = null; area.remove(); p.bar.hidden = true; if (!value.trim()) return;
    p.push(); x.save(); x.font = face(+size.value); x.fillStyle = p.color; x.textBaseline = 'top'; x.textAlign = 'left'; const step = size.value * 1.2;
    wrapText(value, r.w - 4, (t) => x.measureText(t).width).forEach((line, i) => x.fillText(line, r.x + 2, r.y + 2 + i * step + size.value * 0.1)); x.restore();
  }

  // ---- Polygon and curve ----
  function setPoly(close = true) { const list = pts; pts = null; wipe(); if (list.length < 2) return; p.push(); draw(x, () => { x.beginPath(); list.forEach((q) => x.lineTo(q.x, q.y)); if (close && list.length > 2) x.closePath(); }, list.color, list.length > 2); }
  function draw(g, path, c, fill) { p.pen(c, g); path(); if (fill && p.shape !== 'outline') { g.fillStyle = p.shape === 'both' ? (c === p.color ? p.back : p.color) : c; g.fill(); } if (!fill || p.shape !== 'filled') g.stroke(); }
  const bend = (g) => { const [a, b] = curve.ends, [m = a, n = curve.bends.length ? curve.bends[0] : b] = curve.bends; g.beginPath(); g.moveTo(a.x, a.y); if (curve.bends.length) g.bezierCurveTo(m.x, m.y, n.x, n.y, b.x, b.y); else g.lineTo(b.x, b.y); };
  const showCurve = () => { wipe(); draw(ox, () => bend(ox), curve.color); };
  function setCurve() { const c = curve; wipe(); curve = null; p.push(); curve = c; draw(x, () => bend(x), c.color); curve = null; }

  function commit() {
    if (sel?.img) x.drawImage(shown(), sel.x, sel.y, sel.w, sel.h);
    sel = null; paint(); if (text) setText(); if (pts) setPoly(); if (curve?.ends[1]) setCurve(); curve = null;
  }

  /** One drag with the pointer: move() on each step, then end(). */
  function follow(e, move, end = () => {}) {
    drag?.dispose(); const d = drag = scope.child('drag'); try { paper.setPointerCapture(e.pointerId); } catch { /* pointer gone */ }
    d.on(paper, 'pointermove', (ev) => { if (ev.pointerId === e.pointerId) move(p.at(ev), ev); });
    const stop = (ev) => { if (ev.pointerId !== e.pointerId) return; d.dispose(); drag = null; end(p.at(ev), ev); }; d.on(paper, 'pointerup', stop); d.on(paper, 'pointercancel', stop);
  }
  /** Handles a press if the tool belongs here. Returns whether it did. */
  function down(tool, e, a, c) {
    const W = canvas.width, H = canvas.height;
    if (tool === 'select' || tool === 'lasso') {
      const edge = e.target.dataset?.edge;
      if (sel && edge) { lift(); const r = { ...sel }; follow(e, (q) => { let { x: l, y: t } = r, rr = r.x + r.w, b = r.y + r.h; if (edge.includes('w')) l = Math.min(q.x, rr - 1); if (edge.includes('e')) rr = Math.max(q.x, l + 1); if (edge.includes('n')) t = Math.min(q.y, b - 1); if (edge.includes('s')) b = Math.max(q.y, t + 1); Object.assign(sel, { x: Math.round(l), y: Math.round(t), w: Math.max(1, Math.round(rr - l)), h: Math.max(1, Math.round(b - t)) }); paint(); }); return true; }
      if (sel && a.x >= sel.x && a.y >= sel.y && a.x < sel.x + sel.w && a.y < sel.y + sel.h) {
        const o = { x: a.x - sel.x, y: a.y - sel.y }, copy = e.ctrlKey || e.altKey; if (copy && sel.img) x.drawImage(shown(), sel.x, sel.y, sel.w, sel.h);
        follow(e, (q) => { lift(copy); sel.x = Math.round(q.x - o.x); sel.y = Math.round(q.y - o.y); paint(); }); return true;
      }
      commit(); const trail = [a];
      follow(e, (q) => { if (tool === 'select') { const r = box(a, q, W, H); frame.hidden = false; pct(frame, r); } else { trail.push({ x: clamp(q.x, 0, W), y: clamp(q.y, 0, H) }); wipe(); ox.lineWidth = 1; ox.strokeStyle = '#000'; ox.setLineDash([3, 3]); outline(trail); ox.stroke(); ox.setLineDash([]); } }, (q) => {
        const r = tool === 'select' ? box(a, q, W, H) : trail.reduce((m, t) => { const l = Math.min(m.x, t.x), u = Math.min(m.y, t.y); return { x: l, y: u, w: Math.max(m.x + m.w, t.x) - l, h: Math.max(m.y + m.h, t.y) - u }; }, { ...a, w: 0, h: 0 });
        const R = { x: Math.floor(r.x), y: Math.floor(r.y), w: Math.ceil(r.w), h: Math.ceil(r.h) }; sel = R.w > 1 && R.h > 1 ? { ...R, img: null, path: tool === 'lasso' ? trail : null } : null; paint();
      }); return true;
    }
    if (tool === 'text') { if (text) { setText(); return true; } follow(e, (q) => { frame.hidden = false; pct(frame, box(a, q, W, H)); }, (q) => { frame.hidden = true; startText(box(a, q, W, H)); }); return true; }
    if (tool === 'polygon') {
      const near = 8 / p.zoom; if (pts && (pts.length > 2 && Math.hypot(a.x - pts[0].x, a.y - pts[0].y) < near || Math.hypot(a.x - pts.at(-1).x, a.y - pts.at(-1).y) < 3 / p.zoom)) { setPoly(); return true; }
      if (!pts) { pts = [a]; pts.color = c; } pts.push(a);
      const show = (q) => { pts[pts.length - 1] = q; wipe(); draw(ox, () => outline(pts), pts.color); }; show(a); follow(e, show, (q) => { show(q); if (pts.length === 2 && Math.hypot(q.x - pts[0].x, q.y - pts[0].y) < 3) pts.pop(); }); return true;
    }
    if (tool === 'curve') {
      if (!curve) { curve = { ends: [a, a], bends: [], color: c }; follow(e, (q) => { curve.ends[1] = q; showCurve(); }, (q) => { curve.ends[1] = q; if (Math.hypot(q.x - a.x, q.y - a.y) < 2) { curve = null; wipe(); } else showCurve(); }); return true; }
      curve.bends.push(a); showCurve(); follow(e, (q) => { curve.bends[curve.bends.length - 1] = q; showCurve(); }, () => { if (curve.bends.length > 1) setCurve(); }); return true;
    }
    return false;
  }
  scope.on(paper, 'dblclick', () => { if (pts) setPoly(); });

  async function copy() { if (!sel) return; clip = piece(); try { const blob = await new Promise((r) => { clip.toBlob(r, 'image/png'); }); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); } catch { /* the page may not use the system clipboard; Paint still has its own */ } }
  function remove() { if (!sel) return; if (sel.img) { sel = null; paint(); return; } const s = sel; sel = null; p.push(); sel = s; hole(); sel = null; paint(); }
  function paste(img = clip) {
    if (!img) return; const w = img.naturalWidth || img.width, hh = img.naturalHeight || img.height; p.push();
    if (w > canvas.width || hh > canvas.height) p.grow(Math.min(p.max, Math.max(w, canvas.width)), Math.min(p.max, Math.max(hh, canvas.height)));
    const c = h('canvas', { width: w, height: hh }); c.getContext('2d').drawImage(img, 0, 0); p.setTool('select'); const z = p.corner(); sel = { x: Math.round(clamp(z.x, 0, Math.max(0, canvas.width - w))), y: Math.round(clamp(z.y, 0, Math.max(0, canvas.height - hh))), w, h: hh, img: c, path: null }; paint();
  }
  const all = () => { p.setTool('select'); sel = { x: 0, y: 0, w: canvas.width, h: canvas.height, img: null, path: null }; paint(); };
  /** Redraws the selected piece with fn(context, piece). `turn` swaps its width and height. */
  function change(fn, turn) { lift(); const from = piece(), c = h('canvas', { width: turn ? from.height : from.width, height: turn ? from.width : from.height }); fn(c.getContext('2d', { willReadFrequently: true }), from); sel.img = c; if (turn) [sel.w, sel.h] = [sel.h, sel.w]; paint(); }
  /** Puts fn(piece) in place of the selected piece, at its own size. */
  function swap(fn) { lift(); const c = fn(piece()); sel.img = c; sel.w = c.width; sel.h = c.height; paint(); }
  return { clip: () => (sel ? piece() : null), down, commit, swap, repaint: paint, get size() { return sel && { w: Math.round(sel.w), h: Math.round(sel.h) }; }, drop, copy, remove, paste, all, change, cut: () => { copy(); remove(); }, restyle: styleText, crop: () => { const c = piece(); drop(); p.push(); p.replace(c); }, nudge: (dx, dy) => { if (!sel) return false; lift(); sel.x += dx; sel.y += dy; paint(); return true; }, get selected() { return !!sel; }, get floating() { return !!sel?.img || !!text || !!pts || !!curve; }, get typing() { return !!text; }, get canPaste() { return !!clip; } };
}
