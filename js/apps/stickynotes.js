// Sticky Notes, from Windows XP Tablet PC Edition: one small stack of yellow notes
// to write or type on. The stack stays in this browser.
import { register, launch } from '../core/registry.js';
import { h, svg, clamp } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { dateTimeText } from '../core/region.js';
import { clip, drawStroke, rub, thin } from '../core/ink.js';
import { INKS, SIGNS } from './journal.js';

const W = 260, H = 210, MOST = 30, ROOM = 300_000; // a stack of about 300 KB, so that it cannot crowd out the files
const sign = (k) => svg(`<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="#1f3a68" stroke-width="1.600" stroke-linejoin="round" stroke-linecap="round">${SIGNS[k]}</svg>`);

register({
  id: 'stickynotes', name: 'Sticky Notes', icon: 'stickynotes', category: 'Accessories', width: 286, height: 312, minWidth: 236, minHeight: 250, single: true, keywords: 'note memo reminder yellow ink pen tablet',
  open(win, args, os) {
    const s = win.scope, cfg = () => settings.get('sticky'), put = (part) => settings.set('sticky', { ...cfg(), ...part });
    let tool = 'pen', job = null, undone = null; win.topmost = cfg().top;
    const cv = h('canvas', { role: 'img', class: 'sn-ink' }), x = cv.getContext('2d'), area = h('textarea', { class: 'sn-text', 'aria-label': 'Note text', maxLength: 1000, spellcheck: false }), when = h('span', { class: 'sn-when' }), count = h('span', { role: 'status' });
    const now = () => cfg().notes[cfg().at], keep = (part) => put({ notes: cfg().notes.map((n, i) => (i === cfg().at ? { ...n, d: n.d || Date.now(), ...part } : n)) });
    const full = () => JSON.stringify(cfg().notes).length > ROOM;
    const btn = (label, face, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, face);
    const B = { pen: btn('Pen', sign('pen'), () => set('pen')), eraser: btn('Eraser', sign('eraser'), () => set('eraser')), text: btn('Type', sign('text'), () => { set('text'); area.focus(); }) };
    const bPrev = btn('Previous Note', icon('back', 16), () => go(cfg().at - 1)), bNext = btn('Next Note', icon('forward', 16), () => go(cfg().at + 1)), bNew = btn('New Note', icon('stickynotes', 16), () => add()), bDel = btn('Delete Note', icon('delete', 16), () => remove());
    function set(t) { tool = t; pad.dataset.tool = t; for (const [k, b] of Object.entries(B)) b.setAttribute('aria-pressed', String(k === t)); }
    function draw(extra) {
      const n = now(), k = Math.min(2, devicePixelRatio || 1) * (cv.clientWidth || W) / W, all = cfg().notes; cv.width = Math.round(W * k); cv.height = Math.round(H * k); x.setTransform(k, 0, 0, k, 0, 0); for (const st of n.s) drawStroke(x, st); if (extra) drawStroke(x, extra);
      cv.setAttribute('aria-label', n.s.length ? `Handwriting, ${n.s.length === 1 ? '1 stroke' : `${n.s.length} strokes`}` : 'No handwriting'); if (area.value !== n.t) area.value = n.t; when.textContent = n.d ? dateTimeText(n.d, { dateStyle: 'medium', timeStyle: 'short' }) : 'A new note';
      count.textContent = `${cfg().at + 1} of ${all.length}`; bPrev.disabled = cfg().at === 0; bNext.disabled = cfg().at === all.length - 1; pad.dataset.under = Math.min(2, all.length - 1);
    }
    const go = (i) => { put({ at: clamp(i, 0, cfg().notes.length - 1) }); undone = null; };
    function add() { if (cfg().notes.length >= MOST || full()) { os.dialogs.alert({ title: 'Sticky Notes', owner: win, icon: 'info', text: 'The stack is full. Delete a note you no longer need first.' }); return; } put({ notes: [...cfg().notes, { s: [], t: '', d: Date.now() }], at: cfg().notes.length }); undone = null; }
    async function remove() { const n = now(), i = cfg().at; if ((n.s.length || n.t.trim()) && !await os.dialogs.confirm({ title: 'Sticky Notes', owner: win, icon: 'question', text: 'Delete this note?', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) return; if (win.closed) return; const rest = cfg().notes.filter((_, k) => k !== i); put({ notes: rest.length ? rest : [{ s: [], t: '', d: Date.now() }], at: clamp(i, 0, Math.max(0, rest.length - 1)) }); undone = null; }
    const undo = () => { const n = now(); if (n.s.length) { undone = n.s.at(-1); keep({ s: n.s.slice(0, -1) }); } }, redo = () => { if (undone) { keep({ s: [...now().s, undone] }); undone = null; } };
    const copy = () => { const n = now(); if (n.s.length) clip.strokes = n.s; if (n.t.trim()) navigator.clipboard?.writeText(n.t).catch(() => {}); };
    const pad = h('div', { class: 'sn-pad' }, h('div', { class: 'sn-note' }, area, cv), when);
    const spot = (e) => { const r = cv.getBoundingClientRect(), k = r.width / W; return [clamp((e.clientX - r.left) / k, 0, W), clamp((e.clientY - r.top) / k, 0, H)]; };
    s.on(cv, 'pointerdown', (e) => {
      const rubs = tool === 'eraser' || !!(e.buttons & 32); if (job !== null || (e.button && !rubs)) return; e.preventDefault(); win.focus();
      const hard = (ev) => (ev.pointerType === 'pen' && ev.pressure ? Math.round(ev.pressure * 100) / 100 : 0.5), st = { c: cfg().ink, w: 2, p: [...spot(e), hard(e)] };
      if (!rubs && (now().s.length >= 200 || full())) { os.dialogs.alert({ title: 'Sticky Notes', owner: win, icon: 'info', text: 'This note has no room for more ink. Start a new one.' }); return; }
      job = e.pointerId; try { cv.setPointerCapture(job); } catch { /* it already let go */ }
      const wipe = (ev) => { const old = now().s, next = rub(old, ...spot(ev), 6, true); if (next !== old) keep({ s: next }); };
      const move = (ev) => { if (rubs) { wipe(ev); return; } const [a, b] = spot(ev), n = st.p.length; if (n < 2997 && Math.hypot(a - st.p[n - 3], b - st.p[n - 2]) >= 0.8) { st.p.push(a, b, hard(ev)); draw(st); } };
      const up = () => { job = null; cv.removeEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel']) cv.removeEventListener(k, up); if (!rubs && !win.closed) { undone = null; keep({ s: [...now().s, { ...st, p: thin(st.p) }] }); } };
      if (rubs) wipe(e); else draw(st); cv.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, up);
    });
    area.addEventListener('input', () => keep({ t: area.value })); area.addEventListener('focus', () => set('text'));
    win.setMenu(() => [
      { label: '&Edit', items: [{ label: '&New Note', icon: 'stickynotes', action: add }, { label: '&Delete Note', icon: 'delete', action: remove }, { sep: true }, { label: '&Undo Stroke', shortcut: 'Ctrl+Z', disabled: !now().s.length, action: undo }, { label: '&Redo Stroke', shortcut: 'Ctrl+Y', disabled: !undone, action: redo }, { label: '&Copy', icon: 'copy', disabled: !now().s.length && !now().t.trim(), action: copy }, { label: 'Open Windows &Journal', icon: 'journal', action: () => launch('journal') }] },
      { label: '&Tools', items: [{ label: '&Pen Color', items: INKS.map(([c, label]) => ({ label, radio: cfg().ink === c, action: () => put({ ink: c }) })) }, { sep: true }, { label: '&Always on Top', checked: cfg().top, action: () => { put({ top: !cfg().top }); win.topmost = cfg().top; os.wm.activate(win); } }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'journal' }) }] },
    ]);
    const plain = (fn) => (e) => (e.target === area ? false : fn()); win.keys({ 'Mod+Z': plain(undo), 'Mod+Y': plain(redo), PageUp: plain(() => go(cfg().at - 1)), PageDown: plain(() => go(cfg().at + 1)) });
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Sticky Notes' }, bNew, bDel, h('span', { class: 'tool-sep' }), B.pen, B.eraser, B.text, h('span', { class: 'sn-turn' }, bPrev, count, bNext)), pad);
    bNew.dataset.autofocus = ''; s.on(settings, 'sticky', () => draw()); const ro = new ResizeObserver(() => { if (job === null) draw(); }); ro.observe(pad); s.add(() => ro.disconnect()); set('pen'); draw();
  },
});
