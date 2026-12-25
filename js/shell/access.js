// Accessibility Options at work: text size, less movement, ToggleKeys and SoundSentry.
import { settings } from '../core/settings.js';
import { play, heard } from '../core/sound.js';

/** High Contrast is the Classic style with its own colors on top. */
export function paintTheme(el, theme) { el.dataset.theme = theme === 'contrast' ? 'classic' : theme; if (theme === 'contrast') el.dataset.contrast = 'black'; else delete el.dataset.contrast; }
export const FONT_SIZES = [['normal', 'Normal'], ['large', 'Large Fonts'], ['xlarge', 'Extra Large Fonts']];
const LOCKS = ['CapsLock', 'NumLock', 'ScrollLock'];

export function watchAccess(os) {
  const data = document.documentElement.dataset;
  const font = () => { const f = settings.get('fontSize'); if (f === 'normal') delete data.font; else data.font = f; dispatchEvent(new Event('resize')); };
  const calm = () => { if (settings.get('calm')) data.calm = ''; else delete data.calm; };
  settings.on('fontSize', font); settings.on('calm', calm); font(); calm();
  addEventListener('keydown', (e) => { if (LOCKS.includes(e.key) && !e.repeat && settings.get('toggleKeys')) play('ding'); }, true);
  let flash = 0;
  heard.on('play', (name) => {
    if (!settings.get('soundSentry') || name === 'click') return;
    const el = os.wm?.active?.el || document.getElementById('taskbar'); clearTimeout(flash);
    document.querySelectorAll('.sentry').forEach((x) => x.classList.remove('sentry')); el.classList.add('sentry'); flash = setTimeout(() => el.classList.remove('sentry'), 450);
  });
}
