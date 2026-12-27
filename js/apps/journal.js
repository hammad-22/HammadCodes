// Windows Journal, from Windows XP Tablet PC Edition: a pad of paper to write on
// with a pen, a finger or the mouse, or to type on. Notes are .jnt files.
import { register, launch } from '../core/registry.js';
import { h, svg, clamp } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { dateText } from '../core/region.js';
import { TRASH } from '../core/vfs.js';
import { noteRecent, recentItems } from '../core/recent.js';
import { MAX_PAGES, MAX_STROKES, MAX_TEXTS, PAGE_H, PAGE_W, PAPERS, blankNote, bounds, caught, clip, drawPaper, drawStroke, moved, newPage, readNote, rub, scaled, thin, touches, wrapLines, writeNote } from '../core/ink.js';

const NAME = 'Windows Journal', FILTERS = [{ label: 'Journal Notes (*.jnt)', exts: ['jnt'] }], FONT = '16px Arial, "XP Private", sans-serif', LINE = 21;
export const PENS = [[1.2, 'Very Fine Point'], [2, 'Fine Point'], [3.2, 'Medium Point'], [5, 'Felt Tip'], [9, 'Marker']], MARKERS = [[12, 'Medium'], [20, 'Thick'], [32, 'Very Thick']], ERASERS = [[6, 'Small'], [12, 'Medium'], [22, 'Large']];
export const INKS = [['#000000', 'Black'], ['#14399a', 'Blue'], ['#c01818', 'Red'], ['#12752b', 'Green'], ['#6b2fa0', 'Purple'], ['#8a4b14', 'Brown'], ['#d2620a', 'Orange'], ['#5b6470', 'Gray']], GLOWS = [['#fff34d', 'Yellow'], ['#9df58a', 'Green'], ['#8fe6ff', 'Blue'], ['#ffb3da', 'Pink'], ['#ffd08a', 'Orange']];
const P = (d) => svg(`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="#1f3a68" stroke-width="1.600" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`);
export const SIGNS = {
  pen: '<path d="M4 20l1.500-5L17 3.500 20.500 7 9 18.500z" fill="#8fc4ff"/><path d="M4 20l5-1.500L5.500 15z" fill="#1f3a68"/>', marker: '<path d="M3 21h9" stroke="#e6cf00" stroke-width="3.500"/><path d="M7 17l-1.500-3L16 3.500 20.500 8 10 18.500z" fill="#fff34d"/>',
  eraser: '<path d="M4 15L13 5l7 6-9 10H8z" fill="#ffb7a6"/><path d="M8 11l7 6"/>', lasso: '<path d="M12 4C6 4 3 7 4 11s5 5 9 4 8-3 7-7-4-4-8-4z" stroke-dasharray="2.500 2.500"/><path d="M8 14q-3 3 0 6"/>', text: '<path d="M5 20L12 4l7 16M8 14h8" stroke-width="2.200"/>',
  hand: '<path d="M8 12V6q0-1.500 1.300-1.500T10.600 6v4V4.500Q10.600 3 12 3t1.400 1.500V10V5.500q0-1.400 1.300-1.400T16 5.500V11V8q0-1.300 1.200-1.300T18.500 8v7q0 6-5.500 6-4 0-5.500-3L5 13.500q-.8-1.500.5-2.100T8 13z" fill="#ffe3c8"/>',
};
const TOOLS = [['pen', '&Pen', 'Write with the pen.'], ['marker', '&Highlighter', 'Drag over writing to highlight it.'], ['eraser', '&Eraser', 'Drag over ink to rub it out.'], ['lasso', '&Selection Tool', 'Draw a loop around ink, then drag it somewhere else.'], ['text', '&Text Box', 'Click where the text should start.'], ['hand', 'P&an', 'Drag the page to move around it.']];

register({
  id: 'journal', name: NAME, icon: 'journal', category: 'Accessories', width: 760, height: 580, minWidth: 300, minHeight: 320, exts: ['jnt'], keywords: 'ink pen tablet handwriting notes write draw notebook highlighter',
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope, cfg = () => settings.get('journal'), put = (part) => settings.set('journal', { ...cfg(), ...part });
    let note = blankNote(cfg().paper), tool = 'pen', fileId = null, name = 'Note1', undo = [], redo = [], seq = 0, mark = 0, savedMark = 0, sheets = [], picked = [], pickedOn = 0, zoom = 1, pens = false, job = null;
    const desk = h('div', { class: 'jn-desk scroll', tabIndex: 0, role: 'group', 'aria-label': 'Note', 'data-autofocus': '' }), live = h('canvas', { class: 'jn-live', 'aria-hidden': 'true' }), lx = live.getContext('2d'), said = h('span', { role: 'status' }), where = h('span');
    const say = (t) => { said.textContent = t; }, dirty = () => mark !== savedMark; win.unsaved = dirty;
    const title = () => { const t = `${name.replace(/\.jnt$/i, '')}${dirty() ? '*' : ''} - ${NAME}`; if (win.title !== t) win.setTitle(t); };
    const sharp = () => Math.min(3, Math.min(2, devicePixelRatio || 1) * zoom);

    // ---- Changes. Strokes are never edited in place, so a step back only needs the lists. ----
    const snap = () => ({ paper: note.paper, title: note.title, mark, pages: note.pages.map((p) => ({ strokes: p.strokes, texts: p.texts.map((t) => ({ ...t })) })) });
    function noted(before) { undo.push(before); if (undo.length > 60) undo.shift(); redo.length = 0; mark = ++seq; title(); }
    function change(fn) { const before = snap(); if (fn() === false) return; noted(before); }
    function step(from, to) { const b = from.pop(); if (!b) return; to.push(snap()); note = { ...note, paper: b.paper, title: b.title, pages: b.pages }; mark = b.mark; picked = []; build(); title(); }

    // ---- Paper ----
    function build() {
      const top = desk.scrollTop; live.remove();
      sheets = note.pages.map((p, i) => {
        const base = h('canvas', { role: 'img' }), el = h('div', { class: 'jn-page', 'data-page': i, style: { width: `${PAGE_W * zoom}px`, height: `${PAGE_H * zoom}px`, '--z': zoom } }, base);
        if (!i) { const t = h('input', { class: 'jn-title', 'aria-label': 'Note title', placeholder: 'Note Title', maxLength: 120, value: note.title, autocomplete: 'off' }); let before = null; t.addEventListener('focus', () => { before = snap(); }); t.addEventListener('input', () => { note.title = t.value; if (before) { noted(before); before = null; } else { mark = ++seq; title(); } }); el.append(t, h('span', { class: 'jn-date' }, dateText(note.made))); }
        for (const t of p.texts) el.append(textBox(p, t)); return { el, base, fresh: false };
      });
      desk.replaceChildren(...sheets.map((x) => x.el)); desk.scrollTop = top; look();
    }
    /** Draws the sheets in view and lets go of the others, so that a long note does not fill the memory. */
    function look() {
      const a = desk.scrollTop - desk.clientHeight, b = desk.scrollTop + desk.clientHeight * 2;
      sheets.forEach((x, i) => { const y = x.el.offsetTop, seen = y < b && y + x.el.offsetHeight > a; if (!seen) { if (x.fresh) { x.base.width = x.base.height = 0; x.fresh = false; } } else if (!x.fresh) ink(i); });
      const n = note.pages.length; where.textContent = `Page ${current() + 1} of ${n}`; bPrev.disabled = current() === 0; bNext.disabled = false; bNext.title = current() === n - 1 ? 'New Page' : 'Next Page'; bNext.setAttribute('aria-label', bNext.title);
    }
    const current = () => { const mid = desk.scrollTop + desk.clientHeight / 2; let at = 0; sheets.forEach((x, i) => { if (x.el.offsetTop <= mid) at = i; }); return at; };
    function render(c, i, k, texts) { c.width = Math.round(PAGE_W * k); c.height = Math.round(PAGE_H * k); const x = c.getContext('2d'); x.scale(k, k); drawPaper(x, note.paper, !i); const p = note.pages[i]; for (const st of p.strokes) drawStroke(x, st); if (texts) { x.textBaseline = 'top'; x.font = FONT; for (const t of p.texts) { x.fillStyle = t.c; wrapLines(x, t.t, t.w - 8).forEach((l, n) => x.fillText(l, t.x + 4, t.y + 5 + n * LINE)); } if (!i) { x.fillStyle = '#000'; x.font = '26px Arial, "XP Private", sans-serif'; x.fillText(note.title, 122, 60, 570); x.fillStyle = '#5b6470'; x.font = '13px Arial'; x.fillText(dateText(note.made), 122, 116); } } }
    function ink(i) { const x = sheets[i]; if (!x) return; render(x.base, i, sharp(), false); x.fresh = true; const n = note.pages[i].strokes.length; x.base.setAttribute('aria-label', `Page ${i + 1}: ${n === 1 ? '1 pen stroke' : `${n} pen strokes`}`); if (picked.length && pickedOn === i) frame(); }
    function over(i, blend = false) { const k = sharp(); if (live.parentElement !== sheets[i].el) sheets[i].base.after(live); live.width = Math.round(PAGE_W * k); live.height = Math.round(PAGE_H * k); live.classList.toggle('blend', blend); lx.setTransform(k, 0, 0, k, 0, 0); }
    const wipe = () => { lx.save(); lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, live.width, live.height); lx.restore(); };
    const box = () => { const b = bounds(picked); return b && { x: b.x - 6, y: b.y - 6, w: b.w + 12, h: b.h + 12 }; };
    /** The dashed frame around what is selected, with a handle that makes it bigger or smaller. */
    function frame(b = box()) { over(pickedOn); if (!b) return; lx.lineWidth = 1 / zoom; lx.setLineDash([4 / zoom, 3 / zoom]); lx.strokeStyle = '#1b2a4d'; lx.strokeRect(b.x, b.y, b.w, b.h); lx.setLineDash([]); const g = 9 / zoom; lx.fillStyle = '#fff'; lx.fillRect(b.x + b.w - g / 2, b.y + b.h - g / 2, g, g); lx.strokeRect(b.x + b.w - g / 2, b.y + b.h - g / 2, g, g); }
    const drop = () => { if (picked.length) { picked = []; live.remove(); } };
    function pick(list, i) { picked = list; pickedOn = i; if (list.length) { frame(); say(list.length === 1 ? '1 stroke is selected.' : `${list.length} strokes are selected.`); } else live.remove(); }
    /** Swaps the selected strokes for changed ones. */
    function swap(fn) { if (!picked.length) return; change(() => { const p = note.pages[pickedOn], map = new Map(picked.map((st) => [st, fn(st)])); p.strokes = p.strokes.map((st) => map.get(st) || st); picked = [...map.values()]; }); ink(pickedOn); }

    // ---- Text boxes ----
    function textBox(p, t) {
      const area = h('textarea', { value: t.t, 'aria-label': 'Text box', maxLength: 5000, spellcheck: false, style: { color: t.c } }), grip = h('button', { type: 'button', class: 'jn-grip', 'aria-label': 'Move this text box', title: 'Drag to move. The arrow keys move it too, and Delete removes it.' });
      const el = h('div', { class: 'jn-text' }, grip, area), lay = () => Object.assign(el.style, { left: `${t.x * zoom}px`, top: `${t.y * zoom}px`, width: `${t.w}px` });
      const fit = () => { area.style.height = 'auto'; area.style.height = `${area.scrollHeight}px`; }; let before = null;
      const to = (x, y) => { t.x = Math.round(clamp(x, 0, PAGE_W - 60)); t.y = Math.round(clamp(y, 0, PAGE_H - 40)); lay(); }, remove = () => { change(() => { p.texts = p.texts.filter((o) => o !== t); }); el.remove(); desk.focus(); };
      area.addEventListener('focus', () => { before = snap(); drop(); }); area.addEventListener('input', () => { t.t = area.value; if (before) { noted(before); before = null; } else { mark = ++seq; title(); } fit(); });
      area.addEventListener('blur', () => { if (!t.t.trim() && el.isConnected && !win.closed) { p.texts = p.texts.filter((o) => o !== t); el.remove(); } });
      grip.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); const n = e.shiftKey ? 1 : 10; change(() => to(t.x + d[0] * n, t.y + d[1] * n)); } else if (e.key === 'Delete') { e.preventDefault(); e.stopPropagation(); remove(); } });
      grip.addEventListener('pointerdown', (e) => { if (e.button) return; e.stopPropagation(); const start = snap(), x0 = t.x - e.clientX / zoom, y0 = t.y - e.clientY / zoom; let far = false; grip.setPointerCapture(e.pointerId); const go = (ev) => { far = true; to(x0 + ev.clientX / zoom, y0 + ev.clientY / zoom); }, up = () => { grip.removeEventListener('pointermove', go); if (far) noted(start); }; grip.addEventListener('pointermove', go); for (const k of ['pointerup', 'pointercancel']) grip.addEventListener(k, up, { once: true }); });
      el.addEventListener('pointerdown', (e) => e.stopPropagation()); lay(); s.timeout(() => { if (el.isConnected) fit(); }, 0); return el;
    }
    function addText(i, x, y) {
      const p = note.pages[i]; if (p.texts.length >= MAX_TEXTS) { say('This page has no room for another text box.'); return; }
      const t = { x: Math.round(clamp(x, 0, PAGE_W - 120)), y: Math.round(clamp(y, 0, PAGE_H - 60)), w: Math.round(Math.min(360, PAGE_W - x - 10)), t: '', c: cfg().pen.c }; t.w = Math.max(120, t.w); const small = zoom < 0.6; if (small) setZoom(75); p.texts.push(t); const el = textBox(p, t); sheets[i].el.append(el); el.querySelector('textarea').focus();
      if (small) { desk.scrollLeft = t.x * zoom - 8; s.timeout(() => say('Moved closer to type. View, Page Width goes back.'), 0); }
    }

    // ---- The pen ----
    const spot = (e, i) => { const r = sheets[i].el.getBoundingClientRect(), k = r.width / PAGE_W; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
    s.on(desk, 'pointerdown', (e) => {
      if (job || (e.button && !(e.buttons & 32))) return; const el = e.target.closest?.('.jn-page'); if (e.target.closest('input')) return;
      if (e.pointerType === 'pen') pens = true;
      // Once a real pen has been used, a finger or a palm moves the paper instead of writing on it.
      const how = e.buttons & 32 ? 'eraser' : e.pointerType === 'touch' && pens ? 'hand' : el ? tool : 'hand', i = el ? +el.dataset.page : 0;
      if (!el && e.offsetX >= desk.clientWidth) return; e.preventDefault(); if (how !== 'text') desk.focus({ preventScroll: true });
      if (how === 'text') { const [x, y] = spot(e, i); addText(i, x, y - 10); setTool('pen'); return; }
      const moves = begin(how, i, e); if (!moves) return; job = e.pointerId; try { desk.setPointerCapture(e.pointerId); } catch { /* it already let go */ }
      const go = (ev) => { if (ev.pointerId === job) moves.go(ev); }, up = (ev) => { if (ev.pointerId !== job) return; job = null; desk.removeEventListener('pointermove', go); for (const k of ['pointerup', 'pointercancel']) desk.removeEventListener(k, up); if (!win.closed) moves.end(ev); };
      desk.addEventListener('pointermove', go); for (const k of ['pointerup', 'pointercancel']) desk.addEventListener(k, up);
    });
    function begin(how, i, e) {
      const p = note.pages[i], [x0, y0] = spot(e, i);
      if (how === 'hand') { let x = e.clientX, y = e.clientY; desk.classList.add('held'); return { go(ev) { desk.scrollLeft -= ev.clientX - x; desk.scrollTop -= ev.clientY - y; x = ev.clientX; y = ev.clientY; }, end() { desk.classList.remove('held'); } }; }
      if (how === 'pen' || how === 'marker') {
        if (p.strokes.length >= MAX_STROKES) { say('This page is full of ink. Go on with a new page.'); return null; }
        drop(); const hard = (ev) => (ev.pointerType === 'pen' && ev.pressure ? Math.round(ev.pressure * 100) / 100 : 0.5), st = { c: cfg()[how].c, w: cfg()[how].w, ...(how === 'marker' ? { m: 1 } : {}), p: [x0, y0, hard(e)] }; over(i, how === 'marker'); drawStroke(lx, st);
        return { go(ev) { for (const q of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) { const [x, y] = spot(q, i), n = st.p.length; if (n < 8997 && Math.hypot(x - st.p[n - 3], y - st.p[n - 2]) >= 0.8) st.p.push(clamp(x, 0, PAGE_W), clamp(y, 0, PAGE_H), hard(q)); } wipe(); drawStroke(lx, st); }, end() { st.p = thin(st.p); live.remove(); change(() => { p.strokes = [...p.strokes, st]; }); ink(i); } };
      }
      if (how === 'eraser') { drop(); const start = snap(), { r, whole } = cfg().eraser; let any = false, was = [x0, y0]; const at = (x, y) => { const next = rub(p.strokes, x, y, r, whole); if (next !== p.strokes) { p.strokes = next; any = true; return true; } return false; }; const show = () => { over(i); lx.lineWidth = 1 / zoom; lx.strokeStyle = '#555'; lx.beginPath(); lx.arc(...was, r, 0, 7); lx.stroke(); }; if (at(x0, y0)) ink(i); show(); return { go(ev) { const [x, y] = spot(ev, i), n = Math.max(1, Math.ceil(Math.hypot(x - was[0], y - was[1]) / r)); let hit = false; for (let k = 1; k <= n; k++) hit = at(was[0] + (x - was[0]) * k / n, was[1] + (y - was[1]) * k / n) || hit; was = [x, y]; if (hit) ink(i); show(); }, end() { live.remove(); if (any) noted(start); } }; }
      const b = picked.length && pickedOn === i ? box() : null, g = (e.pointerType === 'touch' ? 18 : 8) / zoom;
      if (b && Math.abs(x0 - b.x - b.w) < g && Math.abs(y0 - b.y - b.h) < g) { let k = 1; return { go(ev) { const [x, y] = spot(ev, i); k = clamp(Math.max((x - b.x) / b.w, (y - b.y) / b.h), 0.2, Math.min(8, (PAGE_W - b.x) / b.w, (PAGE_H - b.y) / b.h)); frame({ ...b, w: b.w * k, h: b.h * k }); }, end() { if (k !== 1) swap((st) => scaled(st, b.x, b.y, k)); else frame(); } }; }
      if (b && x0 >= b.x && x0 <= b.x + b.w && y0 >= b.y && y0 <= b.y + b.h) { let dx = 0, dy = 0; return { go(ev) { const [x, y] = spot(ev, i); dx = clamp(x - x0, -b.x, PAGE_W - b.x - b.w); dy = clamp(y - y0, -b.y, PAGE_H - b.y - b.h); frame({ ...b, x: b.x + dx, y: b.y + dy }); }, end() { if (dx || dy) swap((st) => moved(st, dx, dy)); else frame(); } }; }
      drop(); const loop = [[x0, y0]]; over(i);
      return { go(ev) { loop.push(spot(ev, i)); wipe(); lx.setLineDash([4 / zoom, 3 / zoom]); lx.lineWidth = 1.5 / zoom; lx.strokeStyle = '#c2510a'; lx.beginPath(); loop.forEach(([x, y], n) => (n ? lx.lineTo(x, y) : lx.moveTo(x, y))); lx.stroke(); lx.setLineDash([]); }, end() { const got = caught(p.strokes, loop), one = !got.length && loop.length < 6 && p.strokes.findLast((st) => touches(st, x0, y0, 5)); pick(one ? [one] : got, i); if (!picked.length) say('No ink is selected. Draw a loop all the way around it.'); } };
    }

    // ---- What the menus do ----
    const setTool = (t) => { tool = t; if (t !== 'lasso') drop(); desk.dataset.tool = t; for (const [k, b] of Object.entries(bTool)) b.setAttribute('aria-pressed', String(k === t)); say(TOOLS.find(([k]) => k === t)[2]); };
    const goPage = (i) => { sheets[clamp(i, 0, sheets.length - 1)].el.scrollIntoView({ block: 'start' }); look(); };
    const addPage = (at = note.pages.length) => { if (note.pages.length >= MAX_PAGES) { dialogs.alert({ title: NAME, owner: win, icon: 'info', text: `A note can have ${MAX_PAGES} pages.` }); return; } drop(); change(() => { note.pages.splice(at, 0, newPage()); }); build(); goPage(at); };
    const delPage = async () => { const i = current(), p = note.pages[i]; if ((p.strokes.length || p.texts.length) && !await dialogs.confirm({ title: NAME, owner: win, icon: 'question', text: `Delete page ${i + 1} and everything on it?`, buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) return; if (win.closed) return; drop(); change(() => { if (note.pages.length === 1) note.pages = [newPage()]; else note.pages.splice(i, 1); }); build(); };
    const setZoom = (z) => { put({ zoom: z }); fit(); };
    function fit() { const z = cfg().zoom, was = zoom, wide = Math.max(120, desk.clientWidth - 24); const next = z === 'width' ? clamp(wide / PAGE_W, 0.25, 2) : z / 100; if (Math.abs(next - was) < 0.002 && sheets.length) return; const at = desk.scrollTop / was; zoom = next; build(); desk.scrollTop = at * zoom; look(); }
    const copy = () => { if (picked.length) { clip.strokes = picked; say('The ink was copied.'); } return picked.length > 0; };
    const erase = () => { if (!picked.length) return; const gone = new Set(picked), i = pickedOn; change(() => { const p = note.pages[i]; p.strokes = p.strokes.filter((st) => !gone.has(st)); }); drop(); ink(i); };
    const paste = () => { if (!clip.strokes.length) return; const i = current(), p = note.pages[i], b = bounds(clip.strokes); if (p.strokes.length + clip.strokes.length > MAX_STROKES) { say('This page has no room for that much ink.'); return; } const same = clip.strokes.some((st) => p.strokes.includes(st)), dx = same ? 24 : clamp(0, -b.x, PAGE_W - b.x - b.w), dy = same ? 24 : clamp(0, -b.y, PAGE_H - b.y - b.h), more = clip.strokes.map((st) => moved(st, dx, dy)); setTool('lasso'); change(() => { p.strokes = [...p.strokes, ...more]; }); pick(more, i); ink(i); };
    const all = () => { const i = current(); setTool('lasso'); pick([...note.pages[i].strokes], i); };
    async function settle() { if (!dirty()) return true; win.focus(); const a = await dialogs.saveChanges({ name, title: NAME, owner: win }); return a === 'cancel' ? false : a === 'save' ? save() : true; }
    async function save(as = false) {
      let to = !as && fileId && vfs.get(fileId);
      try {
        const body = writeNote(note), at = mark;
        if (to && !vfs.isInside(to.id, TRASH)) vfs.update(to.id, body); else { const r = await dialogs.file({ mode: 'save', owner: win, name: fileId ? name.replace(/\.jnt$/i, '') : note.title.replace(/[\\/:*?"<>|]/g, ' ').trim() || name, filters: FILTERS, defaultExt: 'jnt' }); if (!r || win.closed) return false; to = vfs.write(r.parent, r.name, body); }
        fileId = to.id; name = to.name; savedMark = at; title(); say('The note was saved.'); return true;
      } catch (err) { await dialogs.error(err.message, NAME, win); return false; }
    }
    function start(n, id, called) { note = n; fileId = id; name = called; undo = []; redo = []; picked = []; mark = savedMark = ++seq; build(); desk.scrollTop = 0; look(); title(); }
    function load(n) { const got = readNote(n.content); if (!got) { dialogs.error(`"${n.name}" is not a Journal note, or it is damaged.`, NAME, win); return; } start(got, n.id, n.name); }
    const fresh = async () => { if ((await settle()) && !win.closed) start(blankNote(cfg().paper), null, 'Note1'); };
    const open = async () => { if (!(await settle())) return; const r = await dialogs.file({ mode: 'open', owner: win, filters: FILTERS }); if (r && !win.closed) load(r.node); };
    const reopen = async (n) => { if ((await settle()) && !win.closed && vfs.has(n.id)) { noteRecent(n); load(vfs.get(n.id)); } };
    const picture = (i, k) => { const c = h('canvas'); render(c, i, k, true); return c.toDataURL('image/png'); };
    const print = () => os.print(h('article', { class: 'paint-print' }, note.pages.map((_, i) => h('img', { src: picture(i, 1.5), alt: '', width: PAGE_W }))), note.title || name.replace(/\.jnt$/i, ''));
    const exportPage = () => { try { const n = vfs.create('pictures', { name: `${(note.title || name).replace(/\.jnt$/i, '').replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Note'} page ${current() + 1}.png`, content: picture(current(), 1) }, { unique: true }); say(`"${n.name}" is in My Pictures.`); } catch (err) { dialogs.error(err.message, NAME, win); } };
    const nib = (k, part) => { const next = { ...cfg()[k], ...part }; put({ [k]: next }); if (k !== 'eraser' && picked.length) swap((st) => (!!st.m === (k === 'marker') ? { ...st, ...part } : st)); else setTool(k); };
    const inks = (k, list, sizes) => [...sizes.map(([w, label]) => ({ label, radio: cfg()[k].w === w, action: () => nib(k, { w }) })), { sep: true }, ...list.map(([c, label]) => ({ label, radio: cfg()[k].c === c, action: () => nib(k, { c }) }))];
    const penItems = () => inks('pen', INKS, PENS), markerItems = () => inks('marker', GLOWS, MARKERS), rubItems = () => [...ERASERS.map(([r, label]) => ({ label, radio: cfg().eraser.r === r, action: () => nib('eraser', { r }) })), { sep: true }, { label: 'Erase &Whole Strokes', checked: cfg().eraser.whole, action: () => nib('eraser', { whole: !cfg().eraser.whole }) }];
    /** A text box under what is on the page, or at the top of the screen, for people who type. */
    const typeHere = () => {
      const i = current(), p = note.pages[i], top = Math.max(i ? 40 : 160, (desk.scrollTop + 30 - sheets[i].el.offsetTop) / zoom), low = (desk.scrollTop + desk.clientHeight - sheets[i].el.offsetTop) / zoom - 60, b = bounds(p.strokes);
      const under = Math.max(top, b ? b.y + b.h + 16 : 0, ...p.texts.map((t, n) => t.y + sheets[i].el.querySelectorAll('.jn-text')[n].offsetHeight + 16)); addText(i, 120, under < low ? under : top);
    };
    const MORE = { pen: penItems, marker: markerItems, eraser: rubItems };

    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Note', icon: 'journal', shortcut: 'Ctrl+Alt+N', action: fresh }, { label: '&Open...', shortcut: 'Ctrl+O', action: open }, { label: '&Save', shortcut: 'Ctrl+S', action: () => save() }, { label: 'Save &As...', action: () => save(true) }, { sep: true }, { label: '&Export Page to My Pictures', icon: 'image', action: exportPage }, { label: '&Print...', icon: 'print', shortcut: 'Ctrl+P', action: print }, { sep: true }, ...recentItems(vfs, ['jnt'], reopen), { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', disabled: !undo.length, action: () => step(undo, redo) }, { label: '&Redo', shortcut: 'Ctrl+Y', disabled: !redo.length, action: () => step(redo, undo) }, { sep: true }, { label: 'Cu&t', icon: 'cut', shortcut: 'Ctrl+X', disabled: !picked.length, action: () => { copy(); erase(); } }, { label: '&Copy', icon: 'copy', shortcut: 'Ctrl+C', disabled: !picked.length, action: copy }, { label: '&Paste', icon: 'paste', shortcut: 'Ctrl+V', disabled: !clip.strokes.length, action: paste }, { label: '&Delete', shortcut: 'Del', disabled: !picked.length, action: erase }, { label: 'Select &All', shortcut: 'Ctrl+A', disabled: !note.pages[current()].strokes.length, action: all }, { sep: true }, { label: 'Delete Pa&ge', action: delPage }] },
      { label: '&View', items: [{ label: 'Page &Width', radio: cfg().zoom === 'width', action: () => setZoom('width') }, ...[50, 75, 100, 150, 200].map((z) => ({ label: `${z}%`, radio: cfg().zoom === z, action: () => setZoom(z) })), { sep: true }, { label: '&Previous Page', shortcut: 'PgUp', disabled: current() === 0, action: () => goPage(current() - 1) }, { label: '&Next Page', shortcut: 'PgDn', disabled: current() === sheets.length - 1, action: () => goPage(current() + 1) }] },
      { label: '&Insert', items: [{ label: '&New Page', action: () => addPage(current() + 1) }, { label: '&Text Box', shortcut: 'Insert', action: typeHere }] },
      { label: 'F&ormat', items: [{ label: '&Paper', items: Object.entries(PAPERS).map(([k, label]) => ({ label, radio: note.paper === k, action: () => { change(() => { note.paper = k; }); put({ paper: k }); sheets.forEach((x) => { x.fresh = false; }); look(); } })) }, { label: 'Pen', items: penItems }, { label: 'Highlighter', items: markerItems }] },
      { label: '&Tools', items: [...TOOLS.map(([k, label]) => ({ label, radio: tool === k, action: () => setTool(k) })), { sep: true }, { label: 'E&raser Options', items: rubItems }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'journal' }) }] },
    ]);
    const plain = (fn) => (e) => (e.target.matches('textarea, input') ? false : fn());
    win.keys({ 'Mod+S': () => save(), 'Mod+O': open, 'Mod+Alt+N': fresh, 'Mod+P': print, 'Mod+Z': plain(() => step(undo, redo)), 'Mod+Y': plain(() => step(redo, undo)), 'Mod+C': plain(copy), 'Mod+X': plain(() => { copy(); erase(); }), 'Mod+V': plain(paste), 'Mod+A': plain(all), Delete: plain(() => { if (!picked.length) return false; erase(); }), Escape: plain(() => { if (!picked.length) return false; drop(); }), PageDown: plain(() => goPage(current() + 1)), PageUp: plain(() => goPage(current() - 1)), Insert: plain(typeHere) });
    win.beforeClose = settle;

    const tb = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, typeof ic === 'string' ? icon(ic, 16) : ic), bTool = Object.fromEntries(TOOLS.map(([k, label]) => [k, tb(label.replace('&', ''), P(SIGNS[k]), () => setTool(k))]));
    const down = (k, label) => h('button', { type: 'button', class: 'tool-btn tool-drop', 'aria-label': label, title: label, 'aria-haspopup': 'menu', onclick: (e) => os.menu(MORE[k], { anchor: e.currentTarget, side: 'below' }, { label }) }), sep = () => h('span', { class: 'tool-sep' });
    const bPrev = tb('Previous Page', 'up', () => goPage(current() - 1)), bNext = h('button', { type: 'button', class: 'tool-btn', onclick: () => (current() === sheets.length - 1 ? addPage() : goPage(current() + 1)) }, h('span', { class: 'jn-down' }, icon('up', 16)));
    const dip = (k) => { const el = h('i', { class: 'jn-dip', 'aria-hidden': 'true' }); el.dataset.of = k; bTool[k].append(el); return el; }, dips = [dip('pen'), dip('marker')], dye = () => dips.forEach((el) => { el.style.background = cfg()[el.dataset.of].c; }); dye();
    win.body.append(h('div', { class: 'toolbar jn-bar', role: 'toolbar', 'aria-label': 'Journal' }, tb('New Note', 'file', fresh), tb('Open', 'folder-open', open), tb('Save', 'save', () => save()), tb('Print', 'print', print), sep(), tb('Undo', 'rotate-ccw', () => step(undo, redo)), tb('Redo', 'rotate-cw', () => step(redo, undo)), sep(), bTool.pen, down('pen', 'Pen settings'), bTool.marker, down('marker', 'Highlighter settings'), bTool.eraser, down('eraser', 'Eraser settings'), bTool.lasso, bTool.text, bTool.hand), desk, h('div', { class: 'statusbar jn-status' }, said, h('span', { class: 'jn-turn' }, bPrev, where, bNext)));
    s.on(desk, 'scroll', look); s.on(settings, 'journal', dye); const ro = new ResizeObserver(fit); ro.observe(desk); s.add(() => ro.disconnect());
    s.on(vfs, 'change', () => { const n = fileId && vfs.get(fileId); if (n && n.name !== name) { name = n.name; title(); } });
    setTool('pen'); fit(); title(); if (args.file && vfs.get(args.file)) load(vfs.get(args.file));
    win.debug = { get note() { return note; }, get zoom() { return zoom; }, get picked() { return picked; } };
  },
});
