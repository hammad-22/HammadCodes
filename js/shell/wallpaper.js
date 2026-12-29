// Desktop background: rendered landscapes, drawn patterns, or a visitor's picture.
import { REFUSED, barred } from '../core/policy.js';
import { settings } from '../core/settings.js';
import { storage } from '../core/storage.js';
import { loadImage } from '../core/util.js';
import { BLISS, HILL, resolveAsset } from '../core/pictures.js';

const A = 'assets/wallpapers/';
const uri = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const LEADER = uri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="a" cx=".7" cy=".3" r="1"><stop offset="0" stop-color="#ff8a4a"/><stop offset=".4" stop-color="#b52a1c"/><stop offset="1" stop-color="#25060a"/></radialGradient></defs><rect width="1600" height="900" fill="url(#a)"/><g fill="none" stroke="#ffd7b0"><circle cx="1120" cy="300" r="170" stroke-opacity=".35" stroke-width="3"/><circle cx="1120" cy="300" r="260" stroke-opacity=".2" stroke-width="60"/><circle cx="1120" cy="300" r="430" stroke-opacity=".1" stroke-width="90"/><path d="M1120-200V1000M400 300H1800" stroke-opacity=".18" stroke-width="2"/></g><g fill="#180407" fill-opacity=".55"><path d="M0 700h1600v110H0z"/></g><g fill="#ffcfa8" fill-opacity=".22">' + Array.from({ length: 34 }, (_, i) => `<rect x="${i * 48 + 10}" y="712" width="24" height="16" rx="4"/><rect x="${i * 48 + 10}" y="782" width="24" height="16" rx="4"/>`).join('') + '</g></svg>');

// Two abstract ones for the glossy styles: bands of light that fan out from a corner.
const bands = (n, from, to, colors) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1), y = from + (to - from) * k; return `<path d="M-50 ${y + 90} C420 ${y - 330 + 420 * k} 820 ${y + 330 - 260 * k} 1650 ${y - 260 + 190 * k} V${y - 150 + 260 * k} C880 ${y + 400 - 200 * k} 470 ${y - 250 + 430 * k} -50 ${y + 130}z" fill="${colors[i % colors.length]}"/>`; }).join('');
const abstract = (sky, light, shapes) => uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x2=".4" y2="1">${sky.map((c, i) => `<stop offset="${i / (sky.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient><radialGradient id="l" cx=".78" cy=".3" r=".75"><stop offset="0" stop-color="${light}" stop-opacity=".95"/><stop offset=".35" stop-color="${light}" stop-opacity=".35"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient><filter id="b"><feGaussianBlur stdDeviation="9"/></filter></defs><rect width="1600" height="900" fill="url(#s)"/><rect width="1600" height="900" fill="url(#l)"/><g filter="url(#b)" opacity=".7">${shapes}</g><g opacity=".6">${shapes}</g></svg>`);
const CURRENT = abstract(['#0a2f73', '#1a5fb8', '#0c3a86', '#041c4a'], '#8fd4ff', bands(7, 420, 760, ['#ffffff1f', '#7cc7ff30', '#0b3f9430', '#c9ecff26']));
const EMBER = abstract(['#1a100c', '#3a1a0c', '#1c1310', '#0b0706'], '#ff7a1a', bands(7, 470, 760, ['#ffb06a2a', '#ff6a0030', '#2b0d0040', '#ffd2a020']));

export const WALLPAPERS = [
  { id: 'none', name: '(None)' },
  ...(BLISS ? [{ id: 'bliss', name: 'Bliss', wide: ['local/bliss-1920.webp', 'local/bliss-3840.jpg'], tall: 'local/bliss-portrait.webp', thumb: 'local/bliss-thumb.webp' }] : []),
  { id: 'meadow', name: 'Meadow', wide: [`${A}meadow-1920.webp`, `${A}meadow-3840.webp`], tall: `${A}meadow-portrait.webp`, thumb: `${A}meadow-thumb.webp` },
  { id: 'golden', name: 'Golden Hour', wide: [`${A}golden-2560.webp`, `${A}golden-2560.webp`], tall: `${A}golden-portrait.webp`, thumb: `${A}golden-thumb.webp` },
  { id: 'night', name: 'Clear Night', wide: [`${A}night-2560.webp`, `${A}night-2560.webp`], tall: `${A}night-portrait.webp`, thumb: `${A}night-thumb.webp` },
  { id: 'current', name: 'Blue Current', css: CURRENT },
  { id: 'ember', name: 'Ember', css: EMBER },
  { id: 'safelight', name: 'Safelight', css: LEADER },
];

export function createWallpaper(el, os) {
  let custom = storage.read('wallpaper-image', null, (v) => typeof v === 'string' && v.startsWith('data:image/'));

  // Somebody who still has the hill this Windows used to start with gets Bliss, once.
  if (BLISS && !storage.has('bliss')) { storage.write('bliss', true); if (settings.get('wallpaper') === 'meadow') settings.set('wallpaper', 'bliss'); }

  let covered = null; // the picture of the slide show, over the background that was chosen
  const cover = (src) => { if (covered === src) return; covered = src; apply(); };
  const paperOf = (i) => { const own = settings.get('deskPapers')[i]; return own === 'same' ? settings.get('wallpaper') : own; };
  /** The picture of the desktop in view: its own, if Desktop Manager gave it one. */
  const current = () => (settings.get('deskTools') ? paperOf(os.wm.desk) : settings.get('wallpaper'));
  function source(id = current()) {
    if (id === 'custom') return custom ? { css: `url("${custom}")`, thumb: `url("${custom}")` } : null;
    const w = WALLPAPERS.find((x) => x.id === (id === 'bliss' ? HILL : id));
    if (!w || id === 'none') return null;
    if (w.css) return { css: w.css, thumb: w.css };
    const tall = innerHeight > innerWidth * 1.15;
    const px = Math.max(innerWidth, innerHeight * 16 / 9) * devicePixelRatio;
    return { css: `url("${resolveAsset(tall ? w.tall : w.wide[px > 2100 ? 1 : 0])}")`, thumb: `url("${resolveAsset(w.thumb)}")` };
  }
  const FIT = { fill: ['cover', 'no-repeat'], fit: ['contain', 'no-repeat'], center: ['auto', 'no-repeat'], tile: ['auto', 'repeat'] };
  function apply() {
    const s = covered ? { css: `url("${covered}")` } : source();
    const [size, repeat] = FIT[settings.get('wallpaperFit')];
    el.style.backgroundColor = settings.get('desktopColor');
    // A failed image falls back to the gradient underneath, never to a blank screen.
    el.style.backgroundImage = s ? s.css : 'none';
    el.style.backgroundSize = size;
    el.style.backgroundRepeat = repeat;
    el.dataset.wallpaper = covered ? 'show' : current();
  }
  /** Fetch the picture while the sign-in screen is up, so the desktop opens with it. */
  const preload = () => { const url = source()?.css.match(/^url\("(assets\/[^"]+)"\)$/)?.[1]; if (url) new Image().src = url; };
  // A background chosen in Display Properties is for the desktop it was chosen on.
  settings.on('wallpaper', () => { const own = settings.get('deskPapers'); if (own[os.wm.desk] !== 'same') settings.set('deskPapers', own.map((p, i) => (i === os.wm.desk ? 'same' : p))); });
  os.wm.on('desk', apply); for (const k of ['deskTools', 'deskPapers']) settings.on(k, apply);
  for (const k of ['wallpaper', 'wallpaperFit', 'desktopColor']) settings.on(k, apply);
  storage.watch('wallpaper-image', () => { custom = storage.read('wallpaper-image', null, (v) => typeof v === 'string' && v.startsWith('data:image/')); apply(); });
  addEventListener('resize', apply);
  apply();

  /** Shrink to screen size so it fits in storage. Rejects files that are not pictures. */
  async function prepare(src) {
    const img = await loadImage(src);
    if (!img.naturalWidth) throw new Error('The picture could not be read.');
    const k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.84);
  }
  function commitCustom(data) {
    custom = data;
    const kept = storage.write('wallpaper-image', data);
    settings.set('wallpaper', 'custom');
    apply();
    if (!kept) os.notify({ title: 'Background not saved', icon: 'warning', text: 'Your picture is showing now, but this browser has no room to keep it for next time.' });
  }
  const forget = () => { custom = null; storage.remove('wallpaper-image'); };
  return { source, cover, paperOf, apply, preload, prepare, commitCustom, forget, hasCustom: () => !!custom, customData: () => custom, async useImage(src) { if (barred('noWallpaper')) { os.dialogs.error(REFUSED, 'Restrictions'); return; } try { commitCustom(await prepare(src)); } catch (err) { os.dialogs.error(err.message, 'Desktop Background'); } } };
}
