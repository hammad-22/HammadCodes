// Pointer schemes and pointer trails, from Mouse Properties.
import { settings } from '../core/settings.js';
import { reducedMotion } from '../core/util.js';

export const SCHEMES = [['xp', 'Windows Default'], ['large', 'Windows Default (large)'], ['black', 'Windows Black']];
const NAMES = ['arrow', 'wait', 'hand', 'text', 'ns', 'ew', 'nwse', 'nesw', 'move', 'cross', 'no', 'busy', 'help'];
const TRAIL = 7;

/** The stylesheet's own pointer: picture address, hot spot and fallback. */
export function original(name) {
  const root = document.documentElement, kept = root.style.getPropertyValue(`--cur-${name}`);
  root.style.removeProperty(`--cur-${name}`);
  const v = getComputedStyle(root).getPropertyValue(`--cur-${name}`);
  if (kept) root.style.setProperty(`--cur-${name}`, kept);
  const url = v.match(/url\(["']?([^"')]+)["']?\)/)?.[1], tail = v.match(/(\d+) (\d+),\s*([\w-]+)\s*$/);
  return url && tail ? { url: url.startsWith('data:') ? url : new URL(url.replace(/^(\.\.\/)+/, ''), document.baseURI).href, x: +tail[1], y: +tail[2], fallback: tail[3] } : null;
}
async function draw(name, scheme) {
  const o = original(name);
  if (!o) return null;
  const img = new Image(); img.src = o.url; await img.decode();
  const k = scheme === 'large' ? 2 : 1, c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = img.naturalWidth * k; c.height = img.naturalHeight * k; g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, c.width, c.height);
  if (scheme === 'black') { const d = g.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) if (Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) < 24) for (let j = 0; j < 3; j++) p[i + j] = 255 - p[i + j]; g.putImageData(d, 0, 0); }
  return { url: c.toDataURL(), css: `url(${c.toDataURL()}) ${o.x * k} ${o.y * k}, ${o.fallback}` };
}
/** A picture of one pointer in a scheme, for the preview list. */
export const pointerPicture = async (name, scheme) => (scheme === 'xp' ? original(name)?.url : (await draw(name, scheme))?.url);

export function installPointer() {
  const root = document.documentElement;
  let turn = 0;
  async function apply() {
    const mine = ++turn, scheme = settings.get('pointerScheme');
    if (scheme === 'xp') { for (const n of NAMES) root.style.removeProperty(`--cur-${n}`); return; }
    try { const all = await Promise.all(NAMES.map((n) => draw(n, scheme))); if (mine === turn) all.forEach((p, i) => p && root.style.setProperty(`--cur-${NAMES[i]}`, p.css)); } catch { /* pictures unavailable: keep the standard pointers */ }
  }
  settings.on('pointerScheme', apply); apply();

  let dots = null, points = [], frame = 0;
  const onMove = (e) => { if (e.pointerType !== 'mouse') return; points.unshift({ x: e.clientX, y: e.clientY, t: performance.now() }); if (!frame) frame = requestAnimationFrame(paint); };
  function paint(now) {
    frame = 0;
    points = points.filter((p) => now - p.t < 180).slice(0, 60);
    dots.forEach((d, i) => { const p = points[Math.floor((i + 1) * points.length / (TRAIL + 1))]; d.hidden = !p; if (p) d.style.transform = `translate(${p.x}px, ${p.y}px)`; });
    if (points.length) frame = requestAnimationFrame(paint);
  }
  function trails() {
    removeEventListener('pointermove', onMove); cancelAnimationFrame(frame); frame = 0; dots?.forEach((d) => d.remove()); dots = null; points = [];
    if (!settings.get('pointerTrails') || reducedMotion()) return;
    const src = original('arrow')?.url; if (!src) return;
    dots = Array.from({ length: TRAIL }, (_, i) => { const d = new Image(); d.src = src; d.alt = ''; d.hidden = true; d.className = 'pointer-trail'; d.style.opacity = String(0.75 - i * 0.08); document.body.append(d); return d; });
    addEventListener('pointermove', onMove, { passive: true });
  }
  settings.on('pointerTrails', trails); trails();
}
