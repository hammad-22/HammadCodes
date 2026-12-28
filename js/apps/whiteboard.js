// Whiteboard, after the one in NetMeeting: draw, type and point on pages that
// other tabs and windows of this browser can share. Boards are .nmw files.
import { launch } from '../core/registry.js';
import { clamp, h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { TRASH } from '../core/vfs.js';
import { thin } from '../core/ink.js';
import { H, MAX_ITEMS, MAX_PAGES, Meeting, TEXT, W, apply, boxOf, draw, inWords, itemAt, kept, newBoard, newId, readBoard, shifted, writeBoard } from '../core/board.js';
import { INKS, P, SIGNS } from './journal.js';

const NAME = 'Whiteboard', FILTERS = [{ label: 'Whiteboard files (*.nmw)', exts: ['nmw'] }], WIDTHS = [2, 4, 8, 16], GLOW = [12, 18, 26, 36];
const COLORS = [...INKS.map(([c, n]) => [c, n]), ['#ffe21f', 'Yellow'], ['#1fa7e0', 'Light Blue'], ['#e85aa5', 'Pink'], ['#7ccf3a', 'Light Green'], ['#ffffff', 'White'], ['#b4bcc8', 'Light Gray']];
const TOOLS = [
  ['pick', '&Selector', 'Click something to select it. Drag it, or move it with the arrow keys.', '<path d="M6 3l11 10-5 .6 3 6-2.600 1.300-3-6L6 18z" fill="#fff"/>'],
  ['rub', '&Eraser', 'Click something to take it off the board.', SIGNS.eraser],
  ['text', '&Text', 'Click where the text should start.', SIGNS.text],
  ['mark', '&Highlighter', 'Drag to highlight.', SIGNS.marker],
  ['pen', '&Pen', 'Drag to draw.', SIGNS.pen],
  ['line', '&Line', 'Drag from one end to the other.', '<path d="M5 19L19 5" stroke-width="2.200"/>'],
  ['rect', '&Unfilled Rectangle', 'Drag from corner to corner. Hold Shift for a square.', '<path d="M4 6h16v12H4z"/>'],
  ['fill', '&Filled Rectangle', 'Drag from corner to corner. Hold Shift for a square.', '<path d="M4 6h16v12H4z" fill="#5a8bd6"/>'],
  ['oval', 'Unfilled Elli&pse', 'Drag from corner to corner. Hold Shift for a circle.', '<ellipse cx="12" cy="12" rx="8.500" ry="6"/>'],
  ['disc', 'Filled Ellip&se', 'Drag from corner to corner. Hold Shift for a circle.', '<ellipse cx="12" cy="12" rx="8.500" ry="6" fill="#5a8bd6"/>'],
];
const HAND = '<path d="M3 9h10.500q1.500 0 1.500 1.300T13.500 11.600H10M3 9v8h3l2 2h6q2 0 2-1.500 1.500-.5 1-2 1.300-.7.700-2 .8-1.500-.7-2.100H10" fill="#ffe3c8"/>';

const LOCK = '<path d="M7 11V8a5 5 0 0 1 10 0v3" stroke-width="2.200"/><path d="M5 11h14v9H5z" fill="#f4c542"/><path d="M12 14v3"/>';

export const app = {
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope; let board = newBoard(), page = board.pages[0].id, tool = 'pen', color = '#14399a', size = 1, fileId = null, name = 'Untitled', undo = [], redo = [], seq = 0, mark = 0, savedMark = 0, zoom = 0, scale = 1, picked = null, live = null, meeting = null, locker = null, pointing = null, typing = null, due = 0;
    const hands = new Map(), canvas = h('canvas', { class: 'wb-paper', tabIndex: 0, role: 'img', 'data-autofocus': '' }), x = canvas.getContext('2d'), paper = h('div', { class: 'wb-sheet' }, canvas), scroller = h('div', { class: 'paint-scroll wb-scroll' }, paper), said = h('span', { role: 'status' }), people = h('span');
    const say = (t) => { said.textContent = t; }, dirty = () => mark !== savedMark, title = () => win.setTitle(`${name.replace(/\.nmw$/i, '')}${dirty() ? '*' : ''} - ${NAME}`), at = () => Math.max(0, board.pages.findIndex((p) => p.id === page)), now = () => board.pages[at()], shut = () => locker !== null && locker !== 'me';
    win.unsaved = dirty;

    // ---- The picture ----
    function paint() {
      due = 0; const k = scale * Math.min(2, devicePixelRatio || 1), w = Math.round(W * k), t = Math.round(H * k); if (canvas.width !== w || canvas.height !== t) { canvas.width = w; canvas.height = t; }
      x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); for (const v of now().items) if (v.id !== live?.id && v.id !== typing?.id) draw(x, v); if (live) draw(x, live);
      const v = picked && (live?.id === picked ? live : now().items.find((o) => o.id === picked)); if (v) { const b = boxOf(v); x.setLineDash([4, 3]); x.lineWidth = 1; x.strokeStyle = '#000'; x.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8); x.setLineDash([]); }
    }
    const soon = () => { due ||= requestAnimationFrame(paint); }; s.add(() => cancelAnimationFrame(due));
    function show() {
      if (!board.pages.some((p) => p.id === page)) page = board.pages[Math.min(shown, board.pages.length - 1)].id; const i = shown = at(), n = board.pages.length; if (picked && !now().items.some((v) => v.id === picked)) picked = null;
      soon(); canvas.setAttribute('aria-label', `Page ${i + 1} of ${n}. ${inWords(now().items)}`); where.textContent = `Page ${i + 1} of ${n}`; bFirst.disabled = bPrev.disabled = i === 0; bNext.disabled = bLast.disabled = i === n - 1; bAdd.disabled = shut() || n >= MAX_PAGES;
      for (const b of side.querySelectorAll('button:not([data-free]), input')) b.disabled = shut(); bLock.setAttribute('aria-pressed', String(locker !== null)); bLock.disabled = !meeting || shut(); bShare.setAttribute('aria-pressed', String(!!meeting)); bPoint.setAttribute('aria-pressed', String(!!pointing)); placeHands(); title();
    }
    let shown = 0;
    function fit() { const next = zoom || clamp(Math.min((scroller.clientWidth - 18) / W, (scroller.clientHeight - 18) / H), 0.3, 2); if (Math.abs(next - scale) > 0.001 || !canvas.width) { scale = next; paper.style.width = `${W * scale}px`; paper.style.height = `${H * scale}px`; paper.style.setProperty('--z', scale); placeHands(); soon(); } }

    // ---- Changes: each one is an op, applied here and sent to whoever shares the board ----
    function run(ops) { const back = []; for (const o of ops) { const r = apply(board, o); if (!r) continue; board = r.board; back.unshift(...r.back); meeting?.send(o); } return back; }
    function change(...ops) { if (shut()) { say('The contents are locked by the other whiteboard.'); return false; } const back = run(ops); if (!back.length) { if (ops[0]?.op === 'put' && now().items.length >= MAX_ITEMS) say('This page is full. Go on with a new page.'); return false; } undo.push({ back, mark, page }); if (undo.length > 100) undo.shift(); redo = []; mark = ++seq; show(); return true; }
    function step(from, to) { if (!from.length || shut()) return; stopTyping(); const e = from.pop(), was = mark; to.push({ back: run(e.back), mark: was, page }); mark = e.mark; if (board.pages.some((p) => p.id === e.page)) page = e.page; show(); }
    const put = (v, more = {}) => change({ op: 'put', page, items: [v], ...more }), erase = (id = picked) => { if (id && change({ op: 'del', page, ids: [id] })) say('Taken off the board. Undo puts it back.'); };
    const go = (i) => { stopTyping(); page = board.pages[clamp(i, 0, board.pages.length - 1)].id; picked = null; show(); if (pointing) pointAt(pointing.x, pointing.y); };
    const addPage = (i) => { stopTyping(); const id = newId(); if (change({ op: 'page', page: id, at: i })) go(i); };
    const ask = async (text) => await dialogs.confirm({ title: NAME, owner: win, icon: 'question', text, buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] }) && !win.closed;
    const clear = async () => { if (now().items.length && await ask('Clear everything on this page?')) change({ op: 'del', page, ids: now().items.map((v) => v.id) }); };
    const delPage = async () => { const id = page; if (now().items.length && !await ask(`Delete page ${at() + 1} and everything on it?`)) return; change({ op: 'unpage', page: id }); };

    // ---- Text ----
    function type(px, py, v = null) {
      if (shut()) return; stopTyping(); const w = v ? v.w : [0.8, 1, 1.6, 2.6][size], wide = v ? v.p[2] : Math.max(60, Math.min(420, W - px - 6)), area = h('textarea', { class: 'wb-type', 'aria-label': 'Text on the board', maxLength: 3000, spellcheck: false, value: v?.t || '', style: { left: `${px * scale}px`, top: `${py * scale}px`, width: `${(wide + 2) * scale}px`, font: `${TEXT * w * scale}px/1.25 Arial, "XP Private", sans-serif`, color: v?.c || color } });
      const grow = () => { area.style.height = 'auto'; area.style.height = `${area.scrollHeight}px`; }; area.addEventListener('input', grow); typing = { id: v?.id || newId(), old: v, area, w, p: [Math.round(px), Math.round(py), Math.round(wide)] }; paper.append(area); area.focus(); grow(); soon();
      area.addEventListener('blur', stopTyping); area.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); canvas.focus(); } });
    }
    function stopTyping() {
      if (!typing) return; const { id, old, area, w, p } = typing, t = area.value.trimEnd(); typing = null; const c = old?.c || color; area.remove(); if (win.closed) return;
      if (!t) { if (old) erase(id); } else if (t !== old?.t) put({ id, k: 'text', c, w, p, t }); show();
    }

    // ---- The mouse, a finger or a pen ----
    const spot = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const ends = (k, [a, b], [c, d], square) => { let u = clamp(c, 0, W), v = clamp(d, 0, H); if (square) { if (k === 'line') { const turn = Math.round(Math.atan2(v - b, u - a) / (Math.PI / 4)) * Math.PI / 4, l = Math.hypot(u - a, v - b); u = a + Math.cos(turn) * l; v = b + Math.sin(turn) * l; } else { const l = Math.max(Math.abs(u - a), Math.abs(v - b)); u = a + Math.sign(u - a || 1) * l; v = b + Math.sign(v - b || 1) * l; } } return [a, b, u, v].map((n) => Math.round(n * 10) / 10); };
    let held = null;
    s.on(canvas, 'pointerdown', (e) => {
      if (e.button || held) return; e.preventDefault(); const p0 = spot(e), reach = e.pointerType === 'touch' ? 14 : 6; if (typing) { stopTyping(); if (tool === 'text') { canvas.focus({ preventScroll: true }); return; } } canvas.focus({ preventScroll: true }); if (shut()) { say('The contents are locked by the other whiteboard.'); return; }
      if (tool === 'text') { type(clamp(p0[0], 0, W - 60), clamp(p0[1] - TEXT / 2, 0, H - 30)); return; } if (tool === 'rub') { const v = itemAt(now().items, ...p0, reach); if (v) erase(v.id); return; }
      const ink = tool === 'pen' || tool === 'mark', force = (ev) => (ev.pointerType === 'pen' && ev.pressure ? Math.round(ev.pressure * 100) / 100 : 0.5); let v = null, moved = false;
      if (tool === 'pick') { v = itemAt(now().items, ...p0, reach); picked = v?.id || null; soon(); if (!v) { say('Nothing is selected.'); return; } say('Selected. Drag it, or press Delete to take it off.'); }
      else { picked = null; live = { id: newId(), k: tool, c: color, w: tool === 'mark' ? GLOW[size] : WIDTHS[size], p: ink ? [...p0.map((n) => Math.round(n * 10) / 10), force(e)] : [...p0, ...p0] }; soon(); }
      held = e.pointerId; canvas.setPointerCapture(e.pointerId); const box = v && boxOf(v);
      const move = (ev) => {
        if (ev.pointerId !== held) return; moved = true; const p = spot(ev);
        if (v) live = shifted(v, ...kept(box, Math.round(p[0] - p0[0]), Math.round(p[1] - p0[1]))); else if (ink) { for (const q of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) { const [a, b] = spot(q), n = live.p.length; if (n < 8997 && Math.hypot(a - live.p[n - 3], b - live.p[n - 2]) >= 0.8) live.p.push(clamp(a, 0, W), clamp(b, 0, H), force(q)); } } else live.p = ends(tool, p0, p, ev.shiftKey);
        soon();
      };
      const up = (ev) => {
        if (ev.pointerId !== held) return; held = null; canvas.removeEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) canvas.removeEventListener(t, up); const made = live; live = null; if (win.closed || !made || (v && !moved)) { soon(); return; }
        if (ink) made.p = thin(made.p).map((n) => Math.round(n * 100) / 100); if (!v && !ink && Math.hypot(made.p[2] - made.p[0], made.p[3] - made.p[1]) < 3) { soon(); return; } if (ev.type === 'pointercancel' && v) { soon(); return; } if (!put(made)) soon();
      };
      canvas.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, up);
    });
    s.on(canvas, 'dblclick', (e) => { const v = tool === 'pick' && itemAt(now().items, ...spot(e), 6); if (v?.k === 'text') type(v.p[0], v.p[1], v); });
    s.on(canvas, 'keydown', (e) => {
      const list = now().items, i = list.findIndex((v) => v.id === picked), v = list[i], d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (d && v) { e.preventDefault(); const n = e.shiftKey ? 1 : 10; put(shifted(v, ...kept(boxOf(v), d[0] * n, d[1] * n))); }
      else if (d && list.length) { e.preventDefault(); setTool('pick'); picked = list[d[0] + d[1] > 0 ? 0 : list.length - 1].id; tell(); }
      else if (e.key === 'Delete' && v) { e.preventDefault(); erase(); } else if (e.key === 'Escape' && v) { e.preventDefault(); e.stopPropagation(); picked = null; soon(); say('Nothing is selected.'); }
      else if (e.key === 'Enter') { e.preventDefault(); if (v?.k === 'text') type(v.p[0], v.p[1], v); else { const low = Math.max(20, ...list.filter((o) => o.k === 'text').map((o) => boxOf(o).y + boxOf(o).h + 10)); type(30, low < H - 40 ? low : 20); } }
      else if ((e.key === '.' || e.key === ',') && list.length) { e.preventDefault(); setTool('pick'); picked = list[(i + (e.key === '.' ? 1 : i < 0 ? 0 : -1) + list.length) % list.length].id; tell(); }
    });
    const tell = () => { const v = now().items.find((o) => o.id === picked), n = now().items.indexOf(v) + 1; say(`${v.k === 'text' ? `Text: ${v.t.slice(0, 60)}` : { pen: 'Pen line', mark: 'Highlight', line: 'Line', rect: 'Rectangle', fill: 'Filled rectangle', oval: 'Ellipse', disc: 'Filled ellipse' }[v.k]}, ${n} of ${now().items.length}`); soon(); };

    // ---- Sharing, and the remote pointer ----
    function placeHands() { for (const [, o] of hands) { o.el.hidden = o.page !== page; o.el.style.transform = `translate(${o.x * scale}px, ${o.y * scale}px)`; } if (pointing) pointing.el.style.transform = `translate(${pointing.x * scale}px, ${pointing.y * scale}px)`; }
    function hand(id, p) { const o = hands.get(id); if (!p) { o?.el.remove(); hands.delete(id); return; } if (o) Object.assign(o, p); else { const el = h('div', { class: 'wb-hand other', 'aria-hidden': 'true' }, P(HAND)); paper.append(el); hands.set(id, { ...p, el }); say('The other whiteboard is pointing at something.'); } placeHands(); }
    function pointAt(px, py) { pointing.x = clamp(px, 0, W - 10); pointing.y = clamp(py, 0, H - 10); placeHands(); meeting?.send({ op: 'point', page, x: pointing.x, y: pointing.y }); }
    function point() {
      if (pointing) { pointing.el.remove(); pointing = null; meeting?.send({ op: 'point' }); show(); return; } const el = h('button', { type: 'button', class: 'wb-hand', 'aria-label': 'Remote pointer', title: 'Drag to point. The arrow keys move it too.' }, P(HAND)); paper.append(el); pointing = { el, x: W / 2, y: H / 2 };
      el.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); el.focus(); el.setPointerCapture(e.pointerId); const [a, b] = spot(e), dx = a - pointing.x, dy = b - pointing.y, move = (ev) => { const [u, v] = spot(ev); pointAt(u - dx, v - dy); }; el.addEventListener('pointermove', move); const end = () => el.removeEventListener('pointermove', move); el.addEventListener('pointerup', end, { once: true }); el.addEventListener('pointercancel', end, { once: true }); });
      el.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); pointAt(pointing.x + d[0], pointing.y + d[1]); } }); pointAt(W / 2, H / 2); el.focus(); show();
    }
    const count = (n) => { people.textContent = !meeting ? 'Not shared' : n ? `Shared with ${n} other${n === 1 ? '' : 's'}` : 'Shared. Nobody else yet'; };
    function share() {
      if (meeting) { stopSharing(); say('This whiteboard is no longer shared.'); return; }
      if (!globalThis.BroadcastChannel) { dialogs.error('This browser cannot share between tabs.', NAME, win); return; }
      stopTyping();
      meeting = new Meeting({ op: (o) => { const r = apply(board, o); if (!r) return; board = r.board; if (live && picked && !now()?.items.some((v) => v.id === picked)) live = null; mark = ++seq; undo = []; redo = []; show(); }, board: (b, by) => { // someone is sharing already: this board becomes theirs, with what was here on pages of its own at the end
        stopTyping(); const mine = board.pages.filter((p) => p.items.length); board = b; locker = by; undo = []; redo = []; mark = ++seq; page = b.pages[0].id; if (!by) run(mine.map((p) => ({ op: 'page', page: newId(), items: p.items })));
        show(); say(mine.length && !by ? 'You see the whiteboard that is being shared. Yours was added after its last page.' : 'You see the whiteboard that is being shared.');
      }, people: count, pointer: hand, lock: (by) => { stopTyping(); locker = by; say(by ? 'The other whiteboard locked the contents.' : 'The contents are unlocked.'); show(); } }, { board: () => ({ pages: board.pages, lock: locker !== null, locker: locker === 'me' ? null : locker }) });
      count(0); if (pointing) pointAt(pointing.x, pointing.y); show(); say('Open Whiteboard in another tab or window of this browser and share it there too.');
    }
    function stopSharing() { if (!meeting) return; if (locker === 'me') meeting.send({ op: 'lock', lock: false }); meeting.end(); meeting = null; locker = null; for (const id of [...hands.keys()]) hand(id, null); if (!win.closed) { count(0); show(); } }
    s.add(stopSharing); s.on(window, 'pagehide', () => meeting?.send({ op: 'bye' }));
    const lock = () => { if (!meeting || shut()) return; locker = locker ? null : 'me'; meeting.send({ op: 'lock', lock: locker === 'me' }); say(locker ? 'Only you can change the contents now.' : 'The contents are unlocked.'); show(); };

    // ---- Files ----
    async function settle() { stopTyping(); if (!dirty()) return true; win.focus(); const a = await dialogs.saveChanges({ name, title: NAME, owner: win }); return a === 'cancel' ? false : a === 'save' ? save() : true; }
    async function save(as = false) {
      stopTyping(); let to = !as && fileId && vfs.get(fileId);
      try {
        const body = writeBoard(board), m = mark; if (to && !vfs.isInside(to.id, TRASH)) vfs.update(to.id, body); else { const r = await dialogs.file({ mode: 'save', owner: win, name: name.replace(/\.nmw$/i, ''), filters: FILTERS, defaultExt: 'nmw' }); if (!r || win.closed) return false; to = vfs.write(r.parent, r.name, body); }
        fileId = to.id; name = to.name; savedMark = m; title(); say('The whiteboard was saved.'); return true;
      } catch (err) { await dialogs.error(err.message, NAME, win); return false; }
    }
    function start(b, id, called) { stopSharing(); board = b; page = b.pages[0].id; fileId = id; name = called; undo = []; redo = []; picked = null; mark = savedMark = ++seq; show(); }
    const load = (n) => { const b = readBoard(n.content); if (!b) dialogs.error(`"${n.name}" is not a whiteboard, or it is damaged.`, NAME, win); else start(b, n.id, n.name); };
    const fresh = async () => { if (await settle() && !win.closed) start(newBoard(), null, 'Untitled'); }, open = async () => { if (!await settle()) return; const r = await dialogs.file({ mode: 'open', owner: win, filters: FILTERS }); if (r && !win.closed) load(r.node); };
    const picture = (p, k = 2) => { const c = h('canvas', { width: W * k, height: H * k }), g = c.getContext('2d'); g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); for (const v of p.items) draw(g, v); return c.toDataURL('image/png'); };
    const print = () => { stopTyping(); os.print(h('article', { class: 'paint-print' }, board.pages.map((p) => h('img', { src: picture(p), alt: '', width: W }))), name.replace(/\.nmw$/i, '')); };
    const exportPage = () => { stopTyping(); try { const n = vfs.create('pictures', { name: `${name.replace(/\.nmw$/i, '')} page ${at() + 1}.png`, content: picture(now(), 1) }, { unique: true }); say(`"${n.name}" is in My Pictures.`); } catch (err) { dialogs.error(err.message, NAME, win); } };

    // ---- Tools and menus ----
    const setTool = (t) => { stopTyping(); tool = t; if (t !== 'pick') picked = null; paper.dataset.tool = t; for (const [k, b] of Object.entries(bTool)) b.setAttribute('aria-pressed', String(k === t)); sizes(); say(TOOLS.find(([k]) => k === t)[2]); soon(); };
    const restyle = (part) => { const v = now().items.find((o) => o.id === picked); if (v) put({ ...v, ...part(v) }); };
    const setColor = (c) => { color = c; for (const b of swatches) b.setAttribute('aria-pressed', String(b.dataset.c === c)); if (typing) typing.area.style.color = c; else restyle(() => ({ c })); };
    const setSize = (n) => { size = n; sizes(); restyle((v) => ({ w: v.k === 'text' ? [1, 1, 1.6, 2.6][n] : v.k === 'mark' ? GLOW[n] : WIDTHS[n] })); };
    const tb = (label, face, fn, more = {}) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn, ...more }, face), plain = (t) => t.replace('&', '');
    const bTool = Object.fromEntries(TOOLS.map(([k, label, , sign]) => [k, tb(plain(label), P(sign), () => setTool(k), { class: 'tool-btn paint-tool' })])), bZoom = tb('Zoom', icon('search', 16), () => setZoom(zoom ? 0 : 2), { class: 'tool-btn paint-tool', 'data-free': '' }), bPoint = tb('Remote Pointer', P(HAND), () => point(), { class: 'tool-btn paint-tool', 'data-free': '' }), bLock = tb('Lock Contents', P(LOCK), () => lock(), { class: 'tool-btn paint-tool', 'data-free': '' }), bShare = tb('Share', icon('network', 16), () => share(), { class: 'tool-btn paint-tool', 'data-free': '' });
    const bSize = WIDTHS.map((w, i) => h('button', { type: 'button', class: 'wb-size', 'aria-label': `Width ${i + 1} of ${WIDTHS.length}`, title: `Width ${i + 1}`, onclick: () => setSize(i) }, h('i', { style: { height: `${[1, 3, 6, 10][i]}px` } }))), sizes = () => bSize.forEach((b, i) => b.setAttribute('aria-pressed', String(i === size)));
    const swatches = COLORS.map(([c, label]) => h('button', { type: 'button', class: 'swatch', 'data-c': c, style: { background: c }, 'aria-label': label, title: label, onpointerdown: (e) => typing && e.preventDefault(), onclick: () => setColor(c) }));
    const side = h('div', { class: 'paint-side wb-side' }, h('div', { class: 'paint-tools', role: 'group', 'aria-label': 'Tools' }, Object.values(bTool), bZoom, bPoint, bLock, bShare), h('div', { class: 'wb-sizes', role: 'group', 'aria-label': 'Width' }, bSize));
    const setZoom = (z) => { stopTyping(); zoom = z; bZoom.setAttribute('aria-pressed', String(!!z)); fit(); };
    const turn = (label, face, i) => tb(label, face, () => go(i())), back = (n) => h('span', { class: 'wb-turn' }, '\u25c0'.repeat(n)), on = (n) => h('span', { class: 'wb-turn' }, '\u25b6'.repeat(n)), where = h('span', { class: 'wb-where' }), bFirst = turn('First Page', back(2), () => 0), bPrev = turn('Previous Page', back(1), () => at() - 1), bNext = turn('Next Page', on(1), () => at() + 1), bLast = turn('Last Page', on(2), () => board.pages.length - 1), bAdd = tb('Insert New Page', icon('file', 16), () => addPage(at() + 1));
    const bar = h('div', { class: 'paint-colors wb-bar' }, h('div', { class: 'swatches', role: 'group', 'aria-label': 'Colors' }, swatches), h('div', { class: 'wb-pages', role: 'group', 'aria-label': 'Pages' }, bFirst, bPrev, where, bNext, bLast, bAdd));
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New', shortcut: 'Ctrl+Alt+N', action: fresh }, { label: '&Open...', shortcut: 'Ctrl+O', action: open }, { label: '&Save', shortcut: 'Ctrl+S', action: () => save() }, { label: 'Save &As...', action: () => save(true) }, { sep: true }, { label: '&Export Page to My Pictures', icon: 'image', action: exportPage }, { label: '&Print...', icon: 'print', shortcut: 'Ctrl+P', action: print }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', disabled: !undo.length || shut(), action: () => step(undo, redo) }, { label: '&Redo', shortcut: 'Ctrl+Y', disabled: !redo.length || shut(), action: () => step(redo, undo) }, { sep: true }, { label: '&Delete', shortcut: 'Del', disabled: !picked || shut(), action: () => erase() }, { label: '&Bring to Front', disabled: !picked || shut(), action: () => order(true) }, { label: 'Send to Bac&k', disabled: !picked || shut(), action: () => order(false) }, { sep: true }, { label: '&Clear Page', disabled: !now().items.length || shut(), action: clear }, { label: 'De&lete Page', disabled: board.pages.length < 2 || shut(), action: delPage }, { sep: true }, { label: 'Insert Page &Before', disabled: shut() || board.pages.length >= MAX_PAGES, action: () => addPage(at()) }, { label: 'Insert Page &After', disabled: shut() || board.pages.length >= MAX_PAGES, action: () => addPage(at() + 1) }] },
      { label: '&View', items: [{ label: '&Fit in Window', radio: !zoom, action: () => setZoom(0) }, ...[1, 1.5, 2].map((z) => ({ label: `${z * 100}%`, radio: zoom === z, action: () => setZoom(z) })), { sep: true }, { label: '&Previous Page', shortcut: 'PgUp', disabled: at() === 0, action: () => go(at() - 1) }, { label: '&Next Page', shortcut: 'PgDn', disabled: at() === board.pages.length - 1, action: () => go(at() + 1) }] },
      { label: '&Tools', items: [...TOOLS.map(([k, label]) => ({ label, radio: tool === k, disabled: shut(), action: () => setTool(k) })), { sep: true }, { label: 'Sha&re With Other Tabs', checked: !!meeting, action: share }, { label: 'Lock &Contents', checked: locker !== null, disabled: !meeting || shut(), action: lock }, { label: 'Re&mote Pointer', checked: !!pointing, action: point }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'whiteboard' }) }] },
    ]);
    function order(front) { const v = now().items.find((o) => o.id === picked); if (v && change({ op: 'del', page, ids: [v.id] }, { op: 'put', page, items: [v], at: front ? now().items.length : 0 })) { picked = v.id; soon(); } }
    const free = (fn) => (e) => (e.target.matches('textarea, input') ? false : fn());
    win.keys({ 'Mod+S': () => save(), 'Mod+O': open, 'Mod+Alt+N': fresh, 'Mod+P': print, 'Mod+Z': free(() => step(undo, redo)), 'Mod+Y': free(() => step(redo, undo)), PageUp: free(() => go(at() - 1)), PageDown: free(() => go(at() + 1)) }); win.beforeClose = () => settle();
    win.body.append(h('div', { class: 'paint-main' }, side, scroller), bar, h('div', { class: 'statusbar' }, said, people)); const ro = new ResizeObserver(fit); ro.observe(scroller); s.add(() => ro.disconnect());
    s.on(vfs, 'change', () => { const n = fileId && vfs.get(fileId); if (n && n.name !== name) { name = n.name; title(); } });
    count(0); setTool('pen'); setColor(color); show(); fit(); if (args.file && vfs.get(args.file)) load(vfs.get(args.file)); win.debug = { get board() { return board; }, get scale() { return scale; } };
  },
};
