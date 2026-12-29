// Accessibility Options at work: text size, less movement, ToggleKeys and SoundSentry.
import { settings } from '../core/settings.js';
import { play, heard } from '../core/sound.js';

export const isContrast = (theme) => theme.startsWith('contrast');
/** What Automatic reset turns off. */
export const HELPERS = ['stickyKeys', 'filterKeys', 'mouseKeys', 'toggleKeys'];

/** The color schemes of the Windows Classic style. */
export const CLASSIC = [['classic', 'Windows Standard'], ['contrast-1', 'High Contrast #1'], ['contrast-2', 'High Contrast #2'], ['contrast', 'High Contrast Black'], ['contrast-white', 'High Contrast White'], ['classic-brick', 'Brick'], ['classic-desert', 'Desert'], ['classic-eggplant', 'Eggplant'], ['classic-lilac', 'Lilac'], ['classic-maple', 'Maple'], ['classic-marine', 'Marine'], ['classic-plum', 'Plum'], ['classic-rainyday', 'Rainy Day'], ['classic-rose', 'Rose'], ['classic-spruce', 'Spruce'], ['classic-storm', 'Storm'], ['classic-wheat', 'Wheat']];
export const CONTRAST = CLASSIC.filter(([id]) => isContrast(id));
export const BAR_SIZES = [['normal', 'Usual size'], ['large', 'Large'], ['xlarge', 'Extra large']];
/** High Contrast is the Classic style with its own colors on top. */
export function paintTheme(el, theme) { const old = isContrast(theme) || theme.startsWith('classic'); el.dataset.theme = old ? 'classic' : theme; if (theme.startsWith('classic-')) el.dataset.scheme = theme.slice(8); else delete el.dataset.scheme; if (isContrast(theme)) el.dataset.contrast = { 'contrast-white': 'white', 'contrast-1': 'one', 'contrast-2': 'two' }[theme] || 'black'; else delete el.dataset.contrast; }
export const FONT_SIZES = [['normal', 'Normal'], ['large', 'Large Fonts'], ['xlarge', 'Extra Large Fonts']];
const LOCKS = ['CapsLock', 'NumLock', 'ScrollLock'];

export function watchAccess(os) {
  const data = document.documentElement.dataset;
  const font = () => { const f = settings.get('fontSize'); if (f === 'normal') delete data.font; else data.font = f; dispatchEvent(new Event('resize')); };
  const calm = () => { if (settings.get('calm')) data.calm = ''; else delete data.calm; };
  const bars = () => { const b = settings.get('barSize'); if (b === 'normal') delete data.bars; else data.bars = b; };
  settings.on('fontSize', font); settings.on('calm', calm); settings.on('barSize', bars); font(); calm(); bars();
  // The look from before High Contrast, which comes back when it is turned off.
  let theme = settings.get('theme'); settings.on('theme', (now) => { if (isContrast(now) && !isContrast(theme)) settings.set('plainTheme', theme); theme = now; });
  let touched = performance.now(); for (const type of ['keydown', 'pointerdown', 'pointermove', 'wheel']) addEventListener(type, () => { touched = performance.now(); }, { capture: true, passive: true });
  setInterval(() => {
    if (!settings.get('accessReset') || os.shell?.state !== 'desktop' || performance.now() - touched < settings.get('accessResetAfter') * 60000) return;
    for (const k of HELPERS) if (settings.get(k)) settings.set(k, false);
    if (isContrast(settings.get('theme'))) settings.set('theme', settings.get('plainTheme'));
  }, 10000);
  addEventListener('keydown', (e) => { if (LOCKS.includes(e.key) && !e.repeat && settings.get('toggleKeys')) play(e.getModifierState(e.key) ? 'keyHigh' : 'keyLow'); }, true);
  let flash = 0;
  heard.on('play', (name) => {
    if (!settings.get('soundSentry') || name === 'click') return;
    const el = os.wm?.active?.el || document.getElementById('taskbar'); clearTimeout(flash);
    document.querySelectorAll('.sentry').forEach((x) => x.classList.remove('sentry')); el.classList.add('sentry'); flash = setTimeout(() => el.classList.remove('sentry'), 450);
  });
}
