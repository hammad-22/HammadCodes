// Accessibility Options at work: text size, less movement, ToggleKeys and SoundSentry.
import { settings } from '../core/settings.js';
import { play, heard } from '../core/sound.js';

/** The color schemes of the Windows Classic style. */
export const CLASSIC = [['classic', 'Windows Standard'], ['contrast', 'High Contrast Black'], ['classic-brick', 'Brick'], ['classic-desert', 'Desert'], ['classic-eggplant', 'Eggplant'], ['classic-lilac', 'Lilac'], ['classic-maple', 'Maple'], ['classic-marine', 'Marine'], ['classic-plum', 'Plum'], ['classic-rainyday', 'Rainy Day'], ['classic-rose', 'Rose'], ['classic-spruce', 'Spruce'], ['classic-storm', 'Storm'], ['classic-wheat', 'Wheat']];
/** High Contrast is the Classic style with its own colors on top. */
export function paintTheme(el, theme) { const old = theme === 'contrast' || theme.startsWith('classic'); el.dataset.theme = old ? 'classic' : theme; if (theme.startsWith('classic-')) el.dataset.scheme = theme.slice(8); else delete el.dataset.scheme; if (theme === 'contrast') el.dataset.contrast = 'black'; else delete el.dataset.contrast; }
export const FONT_SIZES = [['normal', 'Normal'], ['large', 'Large Fonts'], ['xlarge', 'Extra Large Fonts']];
const LOCKS = ['CapsLock', 'NumLock', 'ScrollLock'];

export function watchAccess(os) {
  const data = document.documentElement.dataset;
  const font = () => { const f = settings.get('fontSize'); if (f === 'normal') delete data.font; else data.font = f; dispatchEvent(new Event('resize')); };
  const calm = () => { if (settings.get('calm')) data.calm = ''; else delete data.calm; };
  settings.on('fontSize', font); settings.on('calm', calm); font(); calm();
  addEventListener('keydown', (e) => { if (LOCKS.includes(e.key) && !e.repeat && settings.get('toggleKeys')) play(e.getModifierState(e.key) ? 'keyHigh' : 'keyLow'); }, true);
  let flash = 0;
  heard.on('play', (name) => {
    if (!settings.get('soundSentry') || name === 'click') return;
    const el = os.wm?.active?.el || document.getElementById('taskbar'); clearTimeout(flash);
    document.querySelectorAll('.sentry').forEach((x) => x.classList.remove('sentry')); el.classList.add('sentry'); flash = setTimeout(() => el.classList.remove('sentry'), 450);
  });
}
