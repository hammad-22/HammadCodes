// Dancer: somebody small who stands on the desktop and dances to Media Player.
// The steps are in js/core/dance.js. Three dancers, all from the darkroom.
import { register, launch } from '../core/registry.js';
import { h, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { DANCES, danceAt, pose, STYLES } from '../core/dance.js';
import { musicNow } from '../core/music-now.js';

const WHO = [['tripod', 'Shutter, the camera'], ['reel', 'Reel, the film can'], ['timer', 'Tick, the darkroom timer']], SIZES = [[1, 'Small', 130], [2, 'Medium', 180], [3, 'Large', 250]];
const LOOK = { tripod: { limb: '#6b7488', edge: '#22283a', shoe: '#22283a', hand: '#d9dfeb' }, reel: { limb: '#d9402a', edge: '#5c1108', shoe: '#f7f1dc', hand: '#ffd98a' }, timer: { limb: '#2f78d8', edge: '#0d2f66', shoe: '#ffffff', hand: '#ffffff' } };
const VW = 120, VH = 156; // what the canvas shows, in units

function limb(x, [a, b, c], w, look) {
  for (const [color, width] of [[look.edge, w + 2.6], [look.limb, w]]) { x.strokeStyle = color; x.lineWidth = width; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.lineTo(c.x, c.y); x.stroke(); }
}
const box = (x, l, t, w, hh, r, fill, edge) => { x.beginPath(); x.roundRect(l, t, w, hh, r); x.fillStyle = fill; x.fill(); if (edge) { x.strokeStyle = edge; x.lineWidth = 1.5; x.stroke(); } };
const dot = (x, a, b, r, fill, edge) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = fill; x.fill(); if (edge) { x.strokeStyle = edge; x.lineWidth = 1.5; x.stroke(); } };
const shade = (x, w, ...c) => { const g = x.createLinearGradient(-w, 0, w, 0); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); return g; };
const eyes = (x, y, gap, blink, r = 1.9) => { x.fillStyle = '#1b2030'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * gap, y, r, blink ? 0.4 : r * 1.25, 0, 0, 7); x.fill(); } };
const smile = (x, y, w) => { x.strokeStyle = '#1b2030'; x.lineWidth = 1.3; x.beginPath(); x.arc(0, y - w * 0.6, w, 0.5, Math.PI - 0.5); x.stroke(); };

const DRAW = {
  tripod: {
    body(x) { box(x, -9, -33, 18, 36, 5, shade(x, 9, '#4a5268', '#aab3c6', '#596176'), '#22283a'); dot(x, 0, -16, 3, '#ffd23a', '#7a5200'); },
    head(x, blink, flash) {
      if (flash) { const g = x.createRadialGradient(13, -31, 1, 13, -31, 26); g.addColorStop(0, 'rgba(255,255,230,.95)'); g.addColorStop(1, 'rgba(255,255,200,0)'); x.fillStyle = g; x.fillRect(-14, -58, 54, 54); }
      box(x, 6, -35, 13, 8, 2, flash ? '#ffffff' : '#dfe6f2', '#22283a'); box(x, -12, -32, 9, 5, 1.5, '#c23a24', '#5c1108'); box(x, -22, -28, 44, 28, 4, shade(x, 22, '#2b3042', '#5a6379', '#2b3042'), '#141823'); box(x, -22, -28, 44, 7, 3, '#c9d0de', '#141823');
      dot(x, 0, -11, 10.5, '#141823', '#c9d0de'); dot(x, 0, -11, 7.5, '#2f5f9e'); if (blink) box(x, -8, -13, 16, 4, 2, '#141823'); else { dot(x, 0, -11, 4, '#0b1626'); dot(x, -2.6, -14, 2.2, 'rgba(255,255,255,.85)'); }
    },
  },
  reel: {
    body(x) { box(x, -12, -34, 24, 38, 3, shade(x, 12, '#b5321d', '#ff8a5c', '#a62613'), '#5c1108'); box(x, -12, -25, 24, 13, 0, '#f7f1dc'); x.fillStyle = '#5c1108'; x.font = '700 9px Tahoma, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('400', 0, -15.3); },
    head(x, blink) {
      x.fillStyle = '#5b3a1e'; x.beginPath(); x.moveTo(9, -26); x.quadraticCurveTo(26, -34, 31, -20); x.lineTo(27, -16); x.quadraticCurveTo(22, -26, 9, -19); x.closePath(); x.fill(); x.fillStyle = '#f7e6c4'; for (const [a, b] of [[14, -26.5], [19, -27.5], [24, -25.5]]) x.fillRect(a, b, 2.2, 2.2);
      box(x, -15, -27, 30, 27, 5, '#ffd98a', '#7a5200'); box(x, -18, -32, 36, 8, 3, shade(x, 18, '#2b3042', '#7d879d', '#2b3042'), '#141823'); box(x, -5, -37, 10, 6, 2, '#2b3042', '#141823'); eyes(x, -15, 6, blink); smile(x, -7, 5.5);
    },
  },
  timer: {
    body(x) { box(x, -10, -33, 20, 36, 6, shade(x, 10, '#1b56a6', '#6fb0ff', '#17498e'), '#0d2f66'); box(x, -4, -29, 8, 26, 2, '#ffffff', '#0d2f66'); },
    head(x, blink, flash, beat) {
      dot(x, -12, -31, 6, '#ffd23a', '#7a5200'); dot(x, 12, -31, 6, '#ffd23a', '#7a5200'); dot(x, 0, -15, 18, '#dfe6f2', '#0d2f66'); dot(x, 0, -15, 14.5, '#fffdf3', '#8c96a8');
      x.strokeStyle = '#5f6877'; x.lineWidth = 1; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.beginPath(); x.moveTo(Math.sin(a) * 12, -15 - Math.cos(a) * 12); x.lineTo(Math.sin(a) * 13.8, -15 - Math.cos(a) * 13.8); x.stroke(); }
      const a = beat * Math.PI / 6; x.strokeStyle = '#d9301a'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0, -15); x.lineTo(Math.sin(a) * 10.5, -15 - Math.cos(a) * 10.5); x.stroke(); eyes(x, -18, 5.5, blink); smile(x, -10, 5);
    },
  },
};
/** Draws one dancer with the floor at the origin. */
export function paintDancer(x, who, style, beat, seconds = 0) {
  const p = pose(style, beat), look = LOOK[who], art = DRAW[who], blink = seconds % 3.4 < 0.12, flash = style !== 'idle' && ((beat % 8) + 8) % 8 < 0.18; x.lineCap = x.lineJoin = 'round';
  x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.ellipse(p.hip.x, 1, 27, 4.5, 0, 0, 7); x.fill();
  p.legs.forEach((l, i) => { limb(x, l, 5.5, look); const f = l[2]; x.beginPath(); x.ellipse(f.x + (i ? 2.6 : -2.6), f.y - 1.4, 6.4, 3.3, 0, 0, 7); x.fillStyle = look.shoe; x.fill(); x.strokeStyle = look.edge; x.lineWidth = 1.4; x.stroke(); });
  x.save(); x.translate(p.hip.x, p.hip.y); x.rotate(p.lean * Math.PI / 180); art.body(x); x.restore();
  x.save(); x.translate(p.head.x, p.head.y + 4); x.rotate(p.tilt * Math.PI / 180); art.head(x, blink, flash, beat); x.restore();
  for (const a of p.arms) { limb(x, a, 4.6, look); dot(x, a[2].x, a[2].y, 3.7, look.hand, look.edge); }
}

register({
  id: 'dancer', name: 'Dancer', icon: 'dancer', category: 'Accessories', width: 180, height: 234, minWidth: 100, minHeight: 130, resizable: false, single: true, keywords: 'plus digital media dance music desktop character fun',
  open(win, args, os) {
    const s = win.scope, get = () => settings.get('dancer'), set = (part) => settings.set('dancer', { ...get(), ...part });
    const cv = h('canvas', { 'aria-hidden': 'true' }), x = cv.getContext('2d'), spot = h('button', { type: 'button', class: 'dancer-spot', 'data-autofocus': '', 'aria-haspopup': 'menu', title: 'Drag to move. Right-click for more.' }, cv); let beat = 0, last = 0, style = 'idle', since = 0, still = '';
    win.el.classList.add('dancer-win'); win.body.append(spot);
    const label = () => spot.setAttribute('aria-label', `${WHO.find((w) => w[0] === get().who)[1]}. ${style === 'idle' ? 'Waiting for music' : `Dancing: ${DANCES[style].name}`}. Arrow keys move, Enter opens the menu.`);
    const compact = () => os.wm.compact;
    function size() {
      const w = SIZES.find((q) => q[0] === get().size)[2], tall = Math.round(w * VH / VW), room = os.wm.area(); if (compact()) return;
      const foot = win.rect.y + win.rect.h, mid = win.rect.x + win.rect.w / 2; win.setRect({ w, h: tall, x: Math.max(0, Math.min(room.w - w, mid - w / 2)), y: Math.max(0, Math.min(room.h - tall, foot - tall)) });
    }
    function fit() { const r = spot.getBoundingClientRect(), k = Math.min(r.width / VW, r.height / VH); if (k <= 0) return; const d = Math.min(2, devicePixelRatio || 1); cv.style.width = `${VW * k}px`; cv.style.height = `${VH * k}px`; cv.width = Math.round(VW * k * d); cv.height = Math.round(VH * k * d); still = ''; }
    function frame(now) {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; since += dt; const m = musicNow(), loud = m && m.level() > 0.01; let next = 'idle';
      if (loud) { beat = m.beat ? m.beat() : beat + dt * 110 / 60; next = danceAt(get().style, beat); } else beat += dt * 0.7;
      if (next !== style) { style = next; label(); }
      const at = reducedMotion() ? Math.floor(beat / 4) * 4 : beat, key = reducedMotion() ? `${style}${at}${get().who}` : ''; if (key && key === still) return; still = key;
      const k = cv.width / VW; if (!k) return; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(k, 0, 0, k, cv.width / 2, cv.height - 8 * k); paintDancer(x, get().who, style, at, reducedMotion() ? 1 : since);
    }
    s.loop(frame); const look = new ResizeObserver(fit); look.observe(spot); s.add(() => look.disconnect());

    const items = () => [
      { label: '&Dancer', items: WHO.map(([id, name]) => ({ label: name, radio: get().who === id, action: () => set({ who: id }) })) },
      { label: 'Dance &Style', items: [['mix', 'A bit of everything'], ...STYLES.map((id) => [id, DANCES[id].name])].map(([id, name]) => ({ label: name, radio: get().style === id, action: () => set({ style: id }) })) },
      { label: '&Size', disabled: compact(), items: SIZES.map(([id, name]) => ({ label: name, radio: get().size === id, action: () => set({ size: id }) })) },
      { label: '&Always on Top', checked: get().top, action: () => set({ top: !get().top }) }, { sep: true },
      { label: 'Open &Media Player', icon: 'media', action: () => launch('media') }, { sep: true }, { label: '&Close', action: () => win.close() },
    ];
    const menu = (where) => os.menu(items(), where, { label: 'Dancer' });
    let drag = null;
    s.on(spot, 'pointerdown', (e) => { if (e.button || compact()) return; drag = { id: e.pointerId, x: e.clientX - win.rect.x, y: e.clientY - win.rect.y, fromX: e.clientX, fromY: e.clientY, moved: false }; try { spot.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
    s.on(spot, 'pointermove', (e) => { if (drag?.id !== e.pointerId) return; if (Math.hypot(e.clientX - drag.fromX, e.clientY - drag.fromY) > 4) drag.moved = true; if (drag.moved) { const a = os.wm.area(); win.setRect({ x: Math.max(0, Math.min(a.w - win.rect.w, e.clientX - drag.x)), y: Math.max(0, Math.min(a.h - win.rect.h, e.clientY - drag.y)) }); } });
    let moved = false; for (const t of ['pointerup', 'pointercancel']) s.on(spot, t, () => { moved = !!drag?.moved; drag = null; });
    s.on(spot, 'click', (e) => { if (moved) { moved = false; return; } if (!e.detail || e.pointerType === 'touch') { const r = spot.getBoundingClientRect(); menu({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); } });
    s.on(spot, 'dblclick', () => launch('media'));
    s.on(spot, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); const r = spot.getBoundingClientRect(); menu(e.button === 2 ? { x: e.clientX, y: e.clientY } : { x: r.left + r.width / 2, y: r.top + r.height / 2 }); });
    s.on(spot, 'keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || e.ctrlKey || e.metaKey || e.altKey || compact()) return; e.preventDefault(); const a = os.wm.area(), n = e.shiftKey ? 40 : 10; win.setRect({ x: Math.max(0, Math.min(a.w - win.rect.w, win.rect.x + d[0] * n)), y: Math.max(0, Math.min(a.h - win.rect.h, win.rect.y + d[1] * n)) }); });

    const top = () => { win.topmost = get().top; os.wm.activate(win); }; let was = get();
    s.on(settings, 'dancer', () => { const n = get(); if (n.size !== was.size) size(); if (n.top !== was.top) top(); was = n; still = ''; label(); });
    win.topmost = get().top; if (!compact()) { const a = os.wm.area(); win.setRect({ x: a.w - 340, y: a.h - win.rect.h }); size(); } label();
  },
});
