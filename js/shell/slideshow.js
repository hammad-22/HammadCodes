// Wallpaper Changer: a new desktop picture from a folder every so often. The
// background chosen in Display Properties is left alone, and comes back when this is off.
import { settings } from '../core/settings.js';
import { pictureSrc } from '../core/pictures.js';

/** Every picture in a folder and the folders in it, by name. */
export function picturesIn(vfs, id) {
  const out = [], walk = (at) => { for (const n of [...vfs.children(at)].sort((a, b) => a.name.localeCompare(b.name))) { if (n.type === 'folder') walk(n.id); else if (!n.link && pictureSrc(n.content)) out.push(n); } };
  if (vfs.has(id)) walk(id); return out;
}
export function createSlideShow(os) {
  let timer = null, at = null;
  const list = () => picturesIn(os.vfs, settings.get('slideShow').folder), show = (n) => { at = n?.id || null; os.wallpaper.cover(n ? pictureSrc(n.content) : null); };
  function next(step = 1) {
    const all = list(), i = all.findIndex((n) => n.id === at); if (!all.length) { show(null); return; }
    if (settings.get('slideShow').mix && all.length > 2) { const others = all.filter((n) => n.id !== at); show(others[Math.floor(Math.random() * others.length)]); } else show(all[(i + step + all.length) % all.length]);
    wait();
  }
  function wait() { clearTimeout(timer); timer = null; const s = settings.get('slideShow'); if (s.on) timer = setTimeout(() => { if (document.hidden) wait(); else next(); }, s.every * 60_000); }
  function apply() { if (!settings.get('slideShow').on) { clearTimeout(timer); timer = null; show(null); } else if (!list().some((n) => n.id === at)) next(); else wait(); }
  settings.on('slideShow', apply);
  // Choosing a background by hand ends the show.
  settings.on('wallpaper', () => { if (settings.get('slideShow').on) settings.set('slideShow', { ...settings.get('slideShow'), on: false }); });
  os.vfs.on?.('change', () => { if (settings.get('slideShow').on && !list().some((n) => n.id === at)) next(); });
  apply();
  return { next, get now() { return at; }, get on() { return settings.get('slideShow').on; } };
}
