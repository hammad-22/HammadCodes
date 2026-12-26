import { register, launch } from '../core/registry.js';
import { h, svg, download, pickFiles, readAsDataURL, loadImage, clamp } from '../core/util.js';
import { floodFill, hexToRgb, rgbToHex, blackAndWhite, encodeBmp } from '../core/paint-engine.js';
import { flipRotate, stretchSkew, attributes as askAttributes, customZoom, viewBitmap, turned, reshaped } from './paint-dialogs.js';
import { settings } from '../core/settings.js';
import { pageSetup, printPreview } from '../shell/paper.js';
import { createExtras } from './paint-extra.js';
import { TRASH, extOf } from '../core/vfs.js';
import { pictureSrc } from '../core/pictures.js';

const COLORS = ['#000000', '#7f7f7f', '#7c1009', '#d8321c', '#f98a24', '#fcc22d', '#3a9a2c', '#1f9e93', '#1767e6', '#54309c', '#d2568a', '#7b4a21', '#ffffff', '#c3c3c3', '#e0897d', '#ffb7a6', '#ffd29a', '#fff0a3', '#c3ee86', '#b6f3ea', '#8fc4ff', '#dcc6ff', '#ffd9e4', '#d9b892'];
const T = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="#1f3a68" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
const TOOLS = [
  ['lasso', 'Free-form select', 'Q', '<path d="M12 4C6 4 4 8 5 11s4 3 5 5 6 5 9 1 2-13-7-13z" stroke-dasharray="2.500 2.500"/>'],
  ['select', 'Select', 'S', '<path d="M4 6h16v12H4z" stroke-dasharray="2.500 2.500"/>'],
  ['zoom', 'Magnifier', 'M', '<circle cx="10" cy="10" r="6" fill="#cfe6ff"/><path d="M14.500 14.500L21 21" stroke-width="3"/>'],
  ['pencil', 'Pencil', 'P', '<path d="M4 20l1-5L16 4l4 4L9 19z" fill="#fcc22d"/><path d="M4 20l5-1-4-4z" fill="#fff"/>'],
  ['brush', 'Brush', 'B', '<path d="M20 3L10 13l2 2L21 5z" fill="#f98a24"/><path d="M10 13q-4 0-4 4 0 2-3 3 8 2 9-5z" fill="#1767e6"/>'],
  ['spray', 'Airbrush', 'A', '<path d="M10 9h7v12h-7zM12 5h3v4h-3z" fill="#8fc4ff"/><path d="M8 5h.1M5 3h.1M5 7h.1M3 5h.1M7 9h.1" stroke-width="2.400"/>'],
  ['eraser', 'Eraser', 'E', '<path d="M4 15L13 5l7 6-9 10H8z" fill="#ffb7a6"/><path d="M8 11l7 6"/>'],
  ['fill', 'Fill', 'F', '<path d="M4 12l8-8 8 8-8 8z" fill="#c9d3e2"/><path d="M4 12h16l-8 8z" fill="#1767e6"/><path d="M21 14q2 4 0 5-2-1 0-5z" fill="#1767e6"/>'],
  ['picker', 'Pick color', 'I', '<path d="M14 7l3 3L8 19l-4 1 1-4z" fill="#fff"/><path d="M13 5l6 6 1.500-1.500-2-2L20 5l-2-2-2.500 1.500-1-1z" fill="#3a4459"/>'],
  ['text', 'Text', 'T', '<path d="M5 20L12 4l7 16M8 14h8" stroke-width="2.200"/>'],
  ['line', 'Line', 'L', '<path d="M4 20L20 4" stroke-width="2.600"/>'],
  ['curve', 'Curve', 'C', '<path d="M4 18C8 2 14 24 20 6" stroke-width="2.200"/>'],
  ['polygon', 'Polygon', 'G', '<path d="M4 9l7-5 9 6-4 10H7z"/>'],
  ['rect', 'Rectangle', 'R', '<path d="M4 6h16v12H4z"/>'],
  ['round', 'Rounded rectangle', 'U', '<rect x="4" y="6" width="16" height="12" rx="4"/>'],
  ['ellipse', 'Ellipse', 'O', '<ellipse cx="12" cy="12" rx="9" ry="6.500"/>'],
];
const SHAPES = new Set(['line', 'rect', 'round', 'ellipse']);
const STYLED = new Set(['rect', 'round', 'ellipse', 'polygon']);
const HINTS = { lasso: 'Draw around the part you want.', select: 'Drag a box, then drag the piece to move it. Hold Ctrl to leave a copy.', zoom: 'Click to zoom in. Right-click to zoom out.', text: 'Drag a box, type, then click outside it.', curve: 'Drag a line, then drag twice to bend it.', polygon: 'Drag the first side, then click each corner. Double-click to finish.', picker: 'Click a color in the picture.', fill: 'Click an area to fill it.' };
const MAX_SIDE = 2400;

register({
  id: 'paint', name: 'Paint', icon: 'paint', category: 'Accessories', width: 720, height: 560, minWidth: 310, minHeight: 300, keywords: 'draw picture image',
  open(win, args, os) {
    const { vfs, dialogs } = os;
    const s = win.scope;
    let tool = 'pencil', color = '#000000', back = '#ffffff', size = 4, shape = 'outline', tip = 'round', opaque = true, grid = false, zoom = 1;
    let fileId = null, name = 'Untitled', undo = [], redo = [], savedMark = 0, mark = 0;
    const small = os.wm.compact;
    const canvas = h('canvas', { class: 'paint-canvas', width: small ? 340 : 560, height: small ? 380 : 340, role: 'img', 'aria-label': 'Drawing' });
    const x = canvas.getContext('2d', { willReadFrequently: true });
    const over = h('canvas', { class: 'paint-over', 'aria-hidden': 'true' }), ox = over.getContext('2d');
    const lines = h('div', { class: 'paint-grid', hidden: true, 'aria-hidden': 'true' }), paper = h('div', { class: 'paint-paper' }, canvas, over, lines);
    const pos = h('span'), dim = h('span');
    const dirty = () => mark !== savedMark;
    win.unsaved = dirty;
    const title = () => win.setTitle(`${dirty() ? '*' : ''}${name} - Paint`);
    const clear = (c = '#ffffff') => { x.fillStyle = c; x.fillRect(0, 0, canvas.width, canvas.height); };
    const fit = () => { paper.style.width = `${canvas.width * zoom}px`; paper.style.height = `${canvas.height * zoom}px`; if (over.width !== canvas.width || over.height !== canvas.height) { over.width = canvas.width; over.height = canvas.height; } dim.textContent = `${canvas.width} × ${canvas.height}  ${zoom * 100}%`; paper.classList.toggle('pixel', zoom > 1); lines.hidden = !grid || zoom < 4; lines.style.backgroundSize = `${zoom}px ${zoom}px`; };

    // ---- History: whole-canvas snapshots, capped by memory use ----
    let seq = 0;
    const shot = () => ({ w: canvas.width, h: canvas.height, d: x.getImageData(0, 0, canvas.width, canvas.height), mark });
    const push = () => { extra.commit(); undo.push(shot()); redo = []; const cap = Math.max(5, Math.min(40, Math.floor(60e6 / (canvas.width * canvas.height * 4)))); while (undo.length > cap) undo.shift(); mark = ++seq; title(); };
    const put = (q) => { canvas.width = q.w; canvas.height = q.h; x.putImageData(q.d, 0, 0); mark = q.mark; fit(); title(); };
    const doUndo = () => { if (stroke) return; const held = extra.floating && !extra.selected; extra.drop(); if (held) return; const q = undo.pop(); if (q) { redo.push(shot()); put(q); } };
    const doRedo = () => { if (stroke) return; extra.commit(); const q = redo.pop(); if (q) { undo.push(shot()); put(q); } };

    // ---- Selections, text, polygons and curves ----
    const ZOOMS = [1, 2, 4, 6, 8], textBar = h('div', { class: 'paint-textbar', role: 'toolbar', 'aria-label': 'Text style', hidden: true }), hint = h('span');
    const replace = (c) => { canvas.width = c.width; canvas.height = c.height; clear(back); x.drawImage(c, 0, 0); fit(); };
    const extra = createExtras({ canvas, x, over, ox, paper, scope: s, bar: textBar, max: MAX_SIDE, at: (e) => at(e), push: () => push(), pen: (c, g) => pen(c, g), setTool: (t) => setTool(t), replace,
      grow: (w, hh) => { const c = h('canvas', { width: w, height: hh }), g = c.getContext('2d'); g.fillStyle = back; g.fillRect(0, 0, w, hh); g.drawImage(canvas, 0, 0); replace(c); },
      corner: () => ({ x: scroller.scrollLeft / zoom, y: scroller.scrollTop / zoom }), get color() { return color; }, get back() { return back; }, get opaque() { return opaque; }, get zoom() { return zoom; }, get shape() { return shape; } });

    // ---- Drawing ----
    let stroke = null;
    const at = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height }; };
    const pen = (c, ctx = x) => { ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = tool === 'pencil' ? 1.500 : tool === 'eraser' ? size * 2.500 : tool === 'brush' ? size * 1.600 : size; ctx.lineCap = ctx.lineJoin = 'round'; };
    /** Brushes that are not round leave a stamp all along the way, so slanted ones draw thick and thin. */
    const stamp = (a, b, c) => {
      x.fillStyle = x.strokeStyle = c; x.lineCap = 'butt'; x.lineWidth = 1.600; const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y))), r = Math.max(1, size * 0.8), k = tip === 'fall' ? -1 : 1;
      for (let i = 0; i <= n; i++) { const px = a.x + (b.x - a.x) * i / n, py = a.y + (b.y - a.y) * i / n; if (tip === 'square') x.fillRect(Math.round(px - r), Math.round(py - r), Math.round(r * 2), Math.round(r * 2)); else { x.beginPath(); x.moveTo(px - r, py + r * k); x.lineTo(px + r, py - r * k); x.stroke(); } }
    };
    const segment = (a, b, c) => { if (tool === 'brush' && tip !== 'round') { stamp(a, b, c); return; } pen(tool === 'eraser' ? back : c); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + 0.01, b.y); x.stroke(); };
    const spray = () => { x.fillStyle = stroke.color; const r = size * 3 + 4; for (let i = 0; i < 26; i++) { const a = Math.random() * 7, d = Math.sqrt(Math.random()) * r; x.fillRect(stroke.p.x + Math.cos(a) * d, stroke.p.y + Math.sin(a) * d, 1, 1); } };
    function trace(ctx, a, b, c, even) {
      let w = b.x - a.x, hh = b.y - a.y;
      if (even && tool !== 'line') { const m = Math.max(Math.abs(w), Math.abs(hh)); w = Math.sign(w || 1) * m; hh = Math.sign(hh || 1) * m; }
      if (even && tool === 'line') { const g = Math.round(Math.atan2(hh, w) / (Math.PI / 4)) * Math.PI / 4, l = Math.hypot(w, hh); w = Math.cos(g) * l; hh = Math.sin(g) * l; }
      pen(c, ctx);
      ctx.beginPath();
      if (tool === 'line') { ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + w, a.y + hh); ctx.stroke(); return; }
      const l = Math.min(a.x, a.x + w), t = Math.min(a.y, a.y + hh), aw = Math.abs(w), ah = Math.abs(hh);
      if (tool === 'rect') ctx.rect(l, t, aw, ah); else if (tool === 'round') ctx.roundRect(l, t, aw, ah, Math.min(18, aw / 3, ah / 3)); else ctx.ellipse(l + aw / 2, t + ah / 2, aw / 2, ah / 2, 0, 0, Math.PI * 2);
      if (shape !== 'outline') { ctx.fillStyle = shape === 'both' ? (c === color ? back : color) : c; ctx.fill(); }
      if (shape !== 'filled') ctx.stroke();
    }
    s.on(paper, 'pointerdown', (e) => {
      if (stroke || (e.button !== 0 && e.button !== 2)) return;
      e.preventDefault();
      scroller.focus({ preventScroll: true });
      const p = at(e), c = e.button === 2 ? back : color;
      if (tool === 'picker') { const d = x.getImageData(clamp(Math.floor(p.x), 0, canvas.width - 1), clamp(Math.floor(p.y), 0, canvas.height - 1), 1, 1).data; const hex = rgbToHex(d[0], d[1], d[2]); if (e.button === 2) setBack(hex); else setColor(hex); return; }
      if (tool === 'zoom') { setZoom(ZOOMS[clamp(ZOOMS.indexOf(zoom) + (e.button === 2 ? -1 : 1), 0, ZOOMS.length - 1)], p); return; }
      if (extra.down(tool, e, p, c)) return;
      push();
      if (tool === 'fill') { const img = x.getImageData(0, 0, canvas.width, canvas.height); if (floodFill(img, p.x, p.y, hexToRgb(c))) x.putImageData(img, 0, 0); else { mark = undo.pop().mark; title(); } return; }
      const d = s.child('stroke');
      stroke = { p, from: p, color: c, d };
      try { paper.setPointerCapture(e.pointerId); } catch { /* pointer gone */ }
      if (tool === 'spray') { spray(); d.interval(spray, 24); } else if (!SHAPES.has(tool)) segment(p, p, c);
      d.on(paper, 'pointermove', (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        for (const q of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) { const n = at(q); if (SHAPES.has(tool)) { ox.clearRect(0, 0, over.width, over.height); trace(ox, stroke.from, n, c, ev.shiftKey); } else if (tool !== 'spray') segment(stroke.p, n, c); stroke.p = n; stroke.even = ev.shiftKey; }
      });
      const end = (keep) => { if (!stroke) return; const st = stroke; stroke = null; d.dispose(); ox.clearRect(0, 0, over.width, over.height); if (SHAPES.has(tool) && keep) trace(x, st.from, st.p, c, st.even); if (!keep) { const q = undo.pop(); if (q) put(q); } };
      d.on(paper, 'pointerup', (ev) => { if (ev.pointerId === e.pointerId) end(true); });
      d.on(paper, 'pointercancel', () => end(!SHAPES.has(tool)));
      d.on(paper, 'lostpointercapture', () => end(true));
      d.on(window, 'keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(false); } }, true);
    });
    s.on(paper, 'pointermove', (e) => { const p = at(e); pos.textContent = `${clamp(Math.floor(p.x), 0, canvas.width)}, ${clamp(Math.floor(p.y), 0, canvas.height)}`; });
    s.on(paper, 'pointerleave', () => { pos.textContent = ''; });
    s.on(paper, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });

    // ---- Tools ----
    const tools = TOOLS.map(([id, label, k, art]) => h('button', { type: 'button', class: 'tool-btn paint-tool', role: 'radio', 'aria-checked': 'false', 'aria-label': label, title: `${label} (${k})`, dataset: { tool: id }, onclick: () => setTool(id) }, svg(T(art))));
    const setTool = (id) => { if (id !== tool) extra.commit(); tool = id; hint.textContent = HINTS[id] || 'Drag to draw. Hold Shift for straight lines and circles.'; tools.forEach((b) => { const on = b.dataset.tool === id; b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-pressed', String(on)); b.tabIndex = on ? 0 : -1; }); paper.dataset.tool = id; tips.hidden = id !== 'brush'; shapes.hidden = id === 'brush'; shapes.disabled = !STYLED.has(id); };
    const sizeIn = h('input', { type: 'range', min: 1, max: 24, value: size, id: `ps-${win.id}` });
    const sizeOut = h('output', null, size);
    sizeIn.addEventListener('input', () => { size = +sizeIn.value; sizeOut.textContent = size; });
    const shapes = h('select', { class: 'field', 'aria-label': 'Shape style' }, [['outline', 'Outline'], ['filled', 'Filled'], ['both', 'Outline and fill']].map(([v, t]) => h('option', { value: v }, t)));
    shapes.addEventListener('change', () => { shape = shapes.value; });
    const tips = h('select', { class: 'field', 'aria-label': 'Brush shape', hidden: true }, [['round', 'Round'], ['square', 'Square'], ['rise', 'Slant /'], ['fall', 'Slant \\']].map(([v, t]) => h('option', { value: v }, t)));
    tips.addEventListener('change', () => { tip = tips.value; });
    const cur = h('div', { class: 'paint-current', 'aria-hidden': 'true' }, h('i'), h('i'));
    const pick = h('input', { type: 'color', value: color, 'aria-label': 'Custom color', title: 'Custom color' });
    pick.addEventListener('input', () => setColor(pick.value));
    const swatches = COLORS.map((c) => h('button', { type: 'button', class: 'swatch', style: { background: c }, 'aria-label': `Color ${c}`, title: 'Click for the main color, right-click for the background color', onclick: () => setColor(c), oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); setBack(c); } }));
    const showColors = () => { cur.children[0].style.background = back; cur.children[1].style.background = color; swatches.forEach((b, i) => b.setAttribute('aria-pressed', String(COLORS[i] === color))); };
    const setColor = (c) => { color = c; pick.value = c; showColors(); extra.restyle(); }, setBack = (c) => { back = c; showColors(); };
    const swap = () => { [color, back] = [back, color]; pick.value = color; showColors(); };

    // ---- Files ----
    async function loadFrom(src, label, id = null) {
      try {
        const img = await loadImage(src);
        if (win.closed) return;
        const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        canvas.width = Math.max(1, Math.round(img.naturalWidth * k)); canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
        clear();
        x.drawImage(img, 0, 0, canvas.width, canvas.height);
        fileId = id; name = label; undo = []; redo = []; mark = savedMark = ++seq;
        zoom = 1; fit(); title();
      } catch { dialogs.error(`Paint cannot read "${label}". It may be damaged or not a picture.`, 'Paint', win); }
    }
    async function settle() { if (stroke) return false; extra.commit(); if (!dirty()) return true; win.focus(); const a = await dialogs.saveChanges({ name, title: 'Paint', owner: win }); return a === 'cancel' ? false : a === 'save' ? save() : true; }
    const KINDS = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', bmp: 'image/bmp' };
    /** The picture as a file of the kind its name asks for. */
    const encoded = (file) => { const ext = extOf(file); if (ext !== 'bmp') return canvas.toDataURL(KINDS[ext] || 'image/png', 0.92); const b = encodeBmp(x.getImageData(0, 0, canvas.width, canvas.height)); let t = ''; for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode(...b.subarray(i, i + 0x8000)); return `data:image/bmp;base64,${btoa(t)}`; };
    const done = (n) => { fileId = n.id; name = n.name; savedMark = mark; title(); return true; };
    async function save() { extra.commit(); const n = fileId && vfs.get(fileId); if (!n || vfs.isInside(fileId, TRASH) || !KINDS[extOf(n.name)]) return saveAs(); try { return done(vfs.update(fileId, encoded(n.name))); } catch (err) { dialogs.error(err.message, 'Paint', win); return false; } }
    async function saveAs() { extra.commit(); const r = await dialogs.file({ mode: 'save', owner: win, folder: 'pictures', name: name === 'Untitled' ? 'Untitled.png' : KINDS[extOf(name)] ? name : name.replace(/\.\w+$/, '.png'), filters: [{ label: 'PNG (*.png)', exts: ['png'] }, { label: 'JPEG (*.jpg)', exts: ['jpg', 'jpeg'] }, { label: '24-bit Bitmap (*.bmp)', exts: ['bmp'] }], defaultExt: 'png' }); if (!r || win.closed) return false; try { return done(vfs.write(r.parent, r.name, encoded(r.name))); } catch (err) { dialogs.error(err.message, 'Paint', win); return false; } }
    const fresh = async () => { if (!(await settle())) return; canvas.width = small ? 340 : 560; canvas.height = small ? 380 : 340; clear(); fileId = null; name = 'Untitled'; undo = []; redo = []; mark = savedMark = ++seq; fit(); title(); };
    const open = async () => { if (!(await settle())) return; const r = await dialogs.file({ mode: 'open', owner: win, folder: 'pictures', filters: [{ label: 'Pictures', exts: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'] }, { label: 'All Files', exts: null }] }); if (r) loadFrom(pictureSrc(r.node.content) || 'data:,', r.node.name, r.node.id); };
    const upload = async () => { if (!(await settle())) return; const [f] = await pickFiles('image/*'); if (f && !win.closed) loadFrom(await readAsDataURL(f), f.name); };
    const exportPng = () => { extra.commit(); canvas.toBlob((b) => b && download(`${name.replace(/\.\w+$/, '') || 'picture'}.png`, b), 'image/png'); };
    const flip = async () => {
      const how = await flipRotate(os, win); if (how === null || how === undefined || win.closed) return; const quarter = how === 90 || how === 270;
      if (extra.selected) { extra.change((g, c) => g.drawImage(turned(c, how), 0, 0), quarter); return; }
      extra.commit(); const c = turned(canvas, how); push(); replace(c);
    };
    const invert = () => { if (extra.selected) { extra.change((g, c) => { g.drawImage(c, 0, 0); negative(g, c.width, c.height); }); return; } push(); negative(x, canvas.width, canvas.height); };
    const negative = (g, w, hh) => { const d = g.getImageData(0, 0, w, hh); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = 255 - d.data[i]; d.data[i + 1] = 255 - d.data[i + 1]; d.data[i + 2] = 255 - d.data[i + 2]; } g.putImageData(d, 0, 0); };
    const stretch = async () => {
      const part = extra.selected && extra.size, o = await stretchSkew(os, win, part || { w: canvas.width, h: canvas.height }, MAX_SIDE); if (!o || win.closed) return;
      if (part) { extra.swap((c) => reshaped(c, o, back)); return; }
      extra.commit(); const c = reshaped(canvas, o, back); push(); replace(c);
    };
    /** Gives the page a new size. What is there stays in the top left corner. */
    const resize = (w, hh) => { if (w === canvas.width && hh === canvas.height) return; push(); const q = undo.at(-1); canvas.width = w; canvas.height = hh; clear(back); x.putImageData(q.d, 0, 0); fit(); };
    const attributes = async () => {
      const v = await askAttributes(os, win, { w: canvas.width, h: canvas.height }, MAX_SIDE, { w: small ? 340 : 560, h: small ? 380 : 340 }); if (!v || win.closed) return; extra.commit(); resize(v.w, v.h);
      if (v.mono && await dialogs.confirm({ title: 'Paint', owner: win, icon: 'warning', text: 'Turning this picture black and white loses its colors. Undo brings them back.\n\nDo you want to go on?' }) && !win.closed) { push(); const d = x.getImageData(0, 0, canvas.width, canvas.height); blackAndWhite(d); x.putImageData(d, 0, 0); }
    };
    // The page's own handles: right edge, bottom edge and corner.
    for (const [edge, label] of [['e', 'width'], ['s', 'height'], ['se', 'size']]) {
      const grip = h('i', { class: 'paint-grip', dataset: { grip: edge }, title: `Drag to change the ${label} of the page` }); paper.append(grip);
      s.on(grip, 'pointerdown', (e) => {
        if (stroke || e.button) return; e.preventDefault(); e.stopPropagation(); extra.commit(); const d = s.child('grip'), ghost = h('div', { class: 'paint-ghost' }), start = { w: canvas.width, h: canvas.height, x: e.clientX, y: e.clientY }; let now = start; paper.append(ghost); d.add(() => ghost.remove()); try { grip.setPointerCapture(e.pointerId); } catch { /* pointer gone */ }
        const show = (ev) => { const k = canvas.getBoundingClientRect().width / canvas.width; now = { w: edge === 's' ? start.w : clamp(Math.round(start.w + (ev.clientX - start.x) / k), 1, MAX_SIDE), h: edge === 'e' ? start.h : clamp(Math.round(start.h + (ev.clientY - start.y) / k), 1, MAX_SIDE) }; ghost.style.width = `${now.w * zoom}px`; ghost.style.height = `${now.h * zoom}px`; dim.textContent = `${now.w} × ${now.h}`; };
        d.on(grip, 'pointermove', show); d.on(grip, 'pointerup', () => { d.dispose(); resize(now.w, now.h); fit(); }); d.on(grip, 'pointercancel', () => { d.dispose(); fit(); });
        d.on(window, 'keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); d.dispose(); fit(); } }, true);
      });
    }
    const printed = () => h('article', { class: 'paint-print' }, h('img', { src: canvas.toDataURL('image/png'), alt: '', width: canvas.width })), print = () => { extra.commit(); os.print(printed(), name, 'web', settings.get('pageSetup')); };
    const background = (how) => { extra.commit(); settings.set('wallpaperFit', how); os.wallpaper.useImage(canvas.toDataURL('image/png')); };
    const setZoom = (z, p) => { zoom = z; fit(); extra.restyle(); if (p) { scroller.scrollLeft = p.x * z - scroller.clientWidth / 2; scroller.scrollTop = p.y * z - scroller.clientHeight / 2; } };
    const bars = () => settings.get('paintView'), zoomTo = async () => { const z = await customZoom(os, win, ZOOMS, zoom); if (z && !win.closed) setZoom(z); }, setGrid = () => { if (zoom >= 4) { grid = !grid; fit(); } }, full = () => { extra.commit(); viewBitmap(canvas, s, () => scroller.focus({ preventScroll: true })); };
    let thumb = null; // the small copy that shows the part of the page in view
    const setThumb = () => {
      if (thumb) { thumb.dispose(); thumb = null; return; } const d = thumb = s.child('thumb'), c = h('canvas', { width: 120, height: 90 }), g = c.getContext('2d'), box = h('div', { class: 'paint-thumb', role: 'img', 'aria-label': 'Thumbnail' }, c); work.append(box); d.add(() => box.remove());
      const paint = () => { g.fillStyle = '#8b98b0'; g.fillRect(0, 0, 120, 90); g.drawImage(canvas, clamp(scroller.scrollLeft / zoom, 0, canvas.width), clamp(scroller.scrollTop / zoom, 0, canvas.height), 120, 90, 0, 0, 120, 90); }; paint(); d.interval(paint, 250);
    };
    const layBars = () => { const b = bars(); side.hidden = !b.tools; colorBox.hidden = !b.colors; statusBar.hidden = !b.status; };
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New', shortcut: 'Ctrl+Alt+N', action: fresh }, { label: '&Open...', shortcut: 'Ctrl+O', action: open }, { label: '&Save', shortcut: 'Ctrl+S', action: save }, { label: 'Save &As...', shortcut: 'Ctrl+Shift+S', action: saveAs }, { sep: true }, { label: 'Open from this &computer...', action: upload }, { label: '&Export PNG to this computer', action: exportPng }, { sep: true }, { label: 'Print Pre&view', action: () => { extra.commit(); printPreview(os, win, { title: name, node: printed(), print }); } }, { label: 'Page Se&tup...', action: () => pageSetup(os, win) }, { label: '&Print...', icon: 'print', shortcut: 'Ctrl+P', action: print }, { sep: true }, { label: 'Set As &Background (Tiled)', action: () => background('tile') }, { label: 'Set As Bac&kground (Centered)', action: () => background('center') }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', disabled: !undo.length && !extra.floating, action: doUndo }, { label: '&Redo', shortcut: 'Ctrl+Y', disabled: !redo.length, action: doRedo }, { sep: true }, { label: 'Cu&t', icon: 'cut', shortcut: 'Ctrl+X', disabled: !extra.selected, action: extra.cut }, { label: '&Copy', icon: 'copy', shortcut: 'Ctrl+C', disabled: !extra.selected, action: extra.copy }, { label: '&Paste', icon: 'paste', shortcut: 'Ctrl+V', disabled: !extra.canPaste, action: () => extra.paste() }, { label: 'C&lear Selection', shortcut: 'Del', disabled: !extra.selected, action: extra.remove }, { label: 'Select &All', shortcut: 'Ctrl+A', action: extra.all }, { sep: true }, { label: '&Swap colors', shortcut: 'X', action: swap }] },
      { label: '&View', items: [['tools', '&Tool Box'], ['colors', '&Color Box'], ['status', '&Status Bar']].map(([k, label]) => ({ label, checked: bars()[k], action: () => { settings.set('paintView', { ...bars(), [k]: !bars()[k] }); layBars(); } })).concat([{ label: 'T&ext Toolbar', checked: extra.typing && !textBar.hidden, disabled: !extra.typing, action: () => { textBar.hidden = !textBar.hidden; } }, { sep: true },
        { label: '&Zoom', items: [{ label: '&Normal Size', shortcut: 'Ctrl+PgUp', radio: zoom === 1, action: () => setZoom(1) }, { label: '&Large Size', shortcut: 'Ctrl+PgDn', radio: zoom === 4, action: () => setZoom(4) }, { label: 'C&ustom...', action: zoomTo }, { sep: true }, { label: 'Show &Grid', shortcut: 'Ctrl+G', checked: grid, disabled: zoom < 4, action: setGrid }, { label: 'Show T&humbnail', checked: !!thumb, action: setThumb }] }, { label: '&View Bitmap', shortcut: 'Ctrl+F', action: full }]) },
      { label: '&Image', items: [{ label: '&Flip/Rotate...', action: flip }, { label: '&Stretch/Skew...', shortcut: 'Ctrl+W', action: stretch }, { label: '&Invert Colors', shortcut: 'Ctrl+I', action: invert }, { sep: true }, { label: 'Cr&op to Selection', disabled: !extra.selected, action: extra.crop }, { label: '&Attributes...', shortcut: 'Ctrl+E', action: attributes }, { label: '&Clear Image', action: () => { push(); clear(back); } }, { label: '&Draw Opaque', checked: opaque, action: () => { opaque = !opaque; extra.repaint(); } }] },
      { label: '&Help', items: [{ label: '&How to use Paint', icon: 'help', action: () => dialogs.alert({ title: 'Paint', owner: win, text: 'Pick a tool and a color, then drag on the page. Right-click a color to set the background color, and draw with the right button to use it.\n\nHold Shift for straight lines, squares and circles. With Select, drag a box around part of the picture, then move, copy, flip or delete it. Press Escape while drawing to cancel.' }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ]);
    const typing = (fn) => (e) => (e.target.matches('textarea') ? false : fn(e));
    s.on(win.el, 'paste', (e) => { if (e.target.matches('textarea,input')) return; e.preventDefault(); const f = [...(e.clipboardData?.files || [])].find((q) => q.type.startsWith('image/')); if (!f) { extra.paste(); return; } readAsDataURL(f).then(loadImage).then((img) => { if (!win.closed) extra.paste(img); }).catch(() => extra.paste()); });
    const shove = (dx, dy) => (e) => (e.target.matches('input,select,textarea,.paint-tool') ? false : extra.nudge(dx, dy));
    win.keys({ ArrowLeft: shove(-1, 0), ArrowRight: shove(1, 0), ArrowUp: shove(0, -1), ArrowDown: shove(0, 1), 'Mod+X': typing(() => extra.cut()), 'Mod+C': typing(() => { extra.copy(); }), 'Mod+A': typing(() => extra.all()), Delete: typing(() => extra.remove()), Escape: () => { if (!extra.floating && !extra.selected) return false; if (extra.selected) extra.commit(); else extra.drop(); scroller.focus({ preventScroll: true }); return true; }, 'Mod+Z': typing(doUndo), 'Mod+Shift+Z': doRedo, 'Mod+Y': doRedo, 'Mod+S': save, 'Mod+Shift+S': saveAs, 'Mod+O': open, 'Mod+Alt+N': fresh, 'Mod+I': invert, 'Mod+E': attributes, 'Mod+P': print, 'Mod+G': setGrid, 'Mod+F': full, 'Mod+PageUp': () => setZoom(1), 'Mod+PageDown': () => setZoom(4), X: (e) => (e.target.matches('input,select,textarea') ? false : swap()), ...Object.fromEntries(TOOLS.map(([id, , k]) => [k, (e) => (e.target.matches('input[type="text"],select,textarea') ? false : setTool(id))])) });
    const toolbox = h('div', { class: 'paint-tools', role: 'radiogroup', 'aria-label': 'Tools' }, tools);
    toolbox.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = TOOLS.findIndex((t) => t[0] === tool), n = (i + d + TOOLS.length) % TOOLS.length; setTool(TOOLS[n][0]); tools[n].focus(); });
    const scroller = h('div', { class: 'paint-scroll scroll', tabIndex: 0, role: 'region', 'aria-label': 'Canvas', 'data-autofocus': '' }, paper);
    const side = h('div', { class: 'paint-side' }, toolbox, h('div', { class: 'paint-opts' }, h('label', { for: sizeIn.id }, 'Size ', sizeOut), sizeIn, shapes, tips)), work = h('div', { class: 'paint-work' }, textBar, scroller), colorBox = h('div', { class: 'paint-colors' }, cur, h('div', { class: 'swatches', role: 'group', 'aria-label': 'Colors' }, swatches), pick), statusBar = h('div', { class: 'statusbar' }, hint, pos, dim);
    win.body.append(h('div', { class: 'paint-main' }, side, work), colorBox, statusBar); layBars();
    win.resume = () => (fileId ? { file: fileId } : {});
    win.beforeClose = settle;
    s.add(() => { undo = []; redo = []; canvas.width = over.width = 1; });
    clear(); fit(); tool = ''; setTool('pencil'); showColors(); title();
    const f = args.file && vfs.get(args.file);
    if (f) loadFrom(pictureSrc(f.content) || 'data:,', f.name, f.id);
  },
});
