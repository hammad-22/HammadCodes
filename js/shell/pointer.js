// Pointer schemes and pointer trails, from Mouse Properties.
import { settings } from '../core/settings.js';
import { h, isEditable, loadImage, reducedMotion } from '../core/util.js';

export const SCHEMES = [['xp', 'Windows Default'], ['large', 'Windows Default (large)'], ['black', 'Windows Black']];
export const POINTERS = [['arrow', 'Normal Select'], ['help', 'Help Select'], ['busy', 'Working In Background'], ['wait', 'Busy'], ['cross', 'Precision Select'], ['text', 'Text Select'], ['no', 'Unavailable'], ['ns', 'Vertical Resize'], ['ew', 'Horizontal Resize'], ['nwse', 'Diagonal Resize 1'], ['nesw', 'Diagonal Resize 2'], ['move', 'Move'], ['hand', 'Link Select']];
const NAMES = POINTERS.map(([n]) => n), SHADOW = 6;

/** The stylesheet's own pointer: picture address, hot spot and fallback. */
export function original(name) {
  const root = document.documentElement, kept = root.style.getPropertyValue(`--cur-${name}`);
  root.style.removeProperty(`--cur-${name}`);
  const v = getComputedStyle(root).getPropertyValue(`--cur-${name}`);
  if (kept) root.style.setProperty(`--cur-${name}`, kept);
  const url = v.match(/url\(["']?([^"')]+)["']?\)/)?.[1], tail = v.match(/(\d+) (\d+),\s*([\w-]+)\s*$/);
  return url && tail ? { url: url.startsWith('data:') ? url : new URL(url.replace(/^(\.\.\/)+/, ''), document.baseURI).href, x: +tail[1], y: +tail[2], fallback: tail[3] } : null;
}
/** One pointer as it should look: from a scheme, from another pointer ('scheme:name'), or the visitor's own picture. */
async function draw(name, scheme, own, shadow) {
  const [from, other] = typeof own === 'string' ? own.split(':') : [], usual = original(name); if (other) { scheme = from; name = other; } else if (own) scheme = 'xp';
  const o = own?.url ? { ...own, fallback: usual?.fallback || 'default' } : other ? { ...original(name), fallback: usual?.fallback || 'default' } : usual;
  if (!o?.url) return null;
  const img = new Image(); img.src = o.url; await img.decode();
  const k = scheme === 'large' ? 2 : 1, c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = img.naturalWidth * k; c.height = img.naturalHeight * k; g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, c.width, c.height);
  if (scheme === 'black') { const d = g.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) if (Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) < 24) for (let j = 0; j < 3; j++) p[i + j] = 255 - p[i + j]; g.putImageData(d, 0, 0); }
  if (shadow) { const s = document.createElement('canvas'), q = s.getContext('2d'); s.width = c.width + SHADOW; s.height = c.height + SHADOW; q.shadowColor = 'rgba(0, 0, 0, .45)'; q.shadowBlur = 3; q.shadowOffsetX = q.shadowOffsetY = 3; q.drawImage(c, 0, 0); return { url: s.toDataURL(), css: `url(${s.toDataURL()}) ${o.x * k} ${o.y * k}, ${o.fallback}` }; }
  return { url: c.toDataURL(), css: `url(${c.toDataURL()}) ${o.x * k} ${o.y * k}, ${o.fallback}` };
}
/** A picture of one pointer in a scheme, for the preview list. */
export const pointerPicture = async (name, scheme, custom = {}) => (scheme === 'xp' && !custom[name] ? original(name)?.url : (await draw(name, scheme, custom[name]))?.url);
/** A picture file as a pointer of at most 32 by 32. A .cur file says where its hot spot is; other pictures point with their top left corner. */
export async function pointerFile(file) {
  const v = new DataView(await file.arrayBuffer()), cur = v.byteLength > 22 && v.getUint32(0, true) === 0x20000, url = URL.createObjectURL(cur ? new Blob([v], { type: 'image/x-icon' }) : file);
  try {
    const img = await loadImage(url), k = Math.min(1, 32 / Math.max(img.naturalWidth, img.naturalHeight)), c = h('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) }); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const spot = (at, most) => (cur ? Math.min(most - 1, Math.round(v.getUint16(at, true) * k)) : 0); return { url: c.toDataURL('image/png'), x: spot(10, c.width), y: spot(12, c.height) };
  } finally { URL.revokeObjectURL(url); }
}

export function installPointer() {
  const root = document.documentElement;
  let turn = 0;
  async function apply() {
    const mine = ++turn, scheme = settings.get('pointerScheme'), custom = settings.get('pointerCustom'), shadow = settings.get('pointerShadow');
    if (scheme === 'xp' && !shadow && !Object.keys(custom).length) { for (const n of NAMES) root.style.removeProperty(`--cur-${n}`); return; }
    try { const all = await Promise.all(NAMES.map((n) => draw(n, scheme, custom[n], shadow))); if (mine === turn) all.forEach((p, i) => p && root.style.setProperty(`--cur-${NAMES[i]}`, p.css)); } catch { /* pictures unavailable: keep the standard pointers */ }
  }
  for (const k of ['pointerScheme', 'pointerCustom', 'pointerShadow']) settings.on(k, apply); apply();

  let dots = null, points = [], frame = 0;
  const onMove = (e) => { if (e.pointerType !== 'mouse') return; points.unshift({ x: e.clientX, y: e.clientY, t: performance.now() }); if (!frame) frame = requestAnimationFrame(paint); };
  function paint(now) {
    frame = 0;
    points = points.filter((p) => now - p.t < 40 + dots.length * 20).slice(0, 60);
    dots.forEach((d, i) => { const p = points[Math.floor((i + 1) * points.length / (dots.length + 1))]; d.hidden = !p; if (p) d.style.transform = `translate(${p.x}px, ${p.y}px)`; });
    if (points.length) frame = requestAnimationFrame(paint);
  }
  function trails() {
    removeEventListener('pointermove', onMove); cancelAnimationFrame(frame); frame = 0; dots?.forEach((d) => d.remove()); dots = null; points = [];
    if (!settings.get('pointerTrails') || reducedMotion()) return;
    const src = original('arrow')?.url; if (!src) return;
    dots = Array.from({ length: settings.get('trailLength') }, (_, i) => { const d = new Image(); d.src = src; d.alt = ''; d.hidden = true; d.className = 'pointer-trail'; d.style.opacity = String(0.75 - i * 0.56 / settings.get('trailLength')); document.body.append(d); return d; });
    addEventListener('pointermove', onMove, { passive: true });
  }
  settings.on('pointerTrails', trails); settings.on('trailLength', trails); trails();

  // Out of the way while someone types, back at the first real move.
  let place = null, alone = false;
  addEventListener('keydown', (e) => { alone = e.key === 'Control' && !e.repeat ? true : e.key === 'Control' && alone; if (settings.get('hideTyping') && e.key.length === 1 && !e.ctrlKey && !e.metaKey && isEditable(e.target)) root.dataset.typing = ''; }, true);
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; place = [e.clientX, e.clientY]; if (e.movementX || e.movementY) delete root.dataset.typing; }, { capture: true, passive: true });
  addEventListener('pointerdown', () => { alone = false; delete root.dataset.typing; }, true); addEventListener('blur', () => { alone = false; });
  // Ctrl, pressed and let go by itself, draws rings that close in on the pointer.
  addEventListener('keyup', (e) => {
    if (e.key !== 'Control' || !alone) return; alone = false; if (!settings.get('findPointer') || !place) return;
    document.querySelector('.pointer-find')?.remove(); const rings = h('div', { class: 'pointer-find', 'aria-hidden': 'true', style: { left: `${place[0]}px`, top: `${place[1]}px` } }, h('i'), h('i'), h('i')); document.body.append(rings); setTimeout(() => rings.remove(), 900);
  }, true);
}
