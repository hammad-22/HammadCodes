// What the Accessibility Wizard can change, in words and as an .acw file.

/** [setting, what a value of it is called] */
const SAID = {
  fontSize: { normal: 'Text: usual size', large: 'Text: large', xlarge: 'Text: extra large' },
  barSize: { normal: 'Scroll bars and window borders: usual size', large: 'Scroll bars and window borders: large', xlarge: 'Scroll bars and window borders: extra large' },
  theme: (v) => ({ contrast: 'Colors: High Contrast Black', 'contrast-white': 'Colors: High Contrast White', 'contrast-1': 'Colors: High Contrast #1', 'contrast-2': 'Colors: High Contrast #2' }[v] || 'Colors: without High Contrast'),
  pointerScheme: { xp: 'Pointer: Windows Default', large: 'Pointer: large', black: 'Pointer: black' },
  calm: (v) => `Animations: ${v ? 'off' : 'on'}`,
  autoTools: (v) => (v.length ? `Starts with Windows: ${v.map((x) => ({ magnifier: 'Magnifier', narrator: 'Narrator', osk: 'On-Screen Keyboard' }[x])).join(', ')}` : 'Starts with Windows: no accessibility tools'),
  soundSentry: 'SoundSentry', stickyKeys: 'StickyKeys', filterKeys: 'FilterKeys', toggleKeys: 'ToggleKeys', mouseKeys: 'MouseKeys', pointerTrails: 'Mouse trails',
  swapButtons: (v) => `Mouse buttons: ${v ? 'left-handed' : 'right-handed'}`,
  accessReset: (v) => `Automatic reset: ${v ? 'on' : 'off'}`, accessResetAfter: (v) => `Automatic reset after: ${v} minutes`,
};
export const KEYS = Object.keys(SAID);
const say = (k, v) => { const w = SAID[k]; return typeof w === 'function' ? w(v) : typeof w === 'string' ? `${w}: ${v ? 'on' : 'off'}` : w[v]; };
/** What is different, one line for each. */
export const changes = (from, to) => KEYS.filter((k) => JSON.stringify(from[k]) !== JSON.stringify(to[k])).map((k) => say(k, to[k]));

const HEAD = '[Accessibility Wizard]';
export const write = (values) => `${HEAD}\r\n${KEYS.map((k) => `${k}=${JSON.stringify(values[k])}`).join('\r\n')}\r\n`;
/** The settings in a file, or null when it holds none. `accepts` says whether a value is fit to use. */
export function parse(text, accepts) {
  const [head, ...lines] = String(text).split(/\r?\n/), out = {}; if (head.trim() !== HEAD) return null;
  for (const l of lines) { const i = l.indexOf('='), k = l.slice(0, i); if (i < 1 || !KEYS.includes(k)) continue; try { const v = JSON.parse(l.slice(i + 1)); if (accepts(k, v)) out[k] = v; } catch { /* a line that was changed by hand and makes no sense */ } }
  return Object.keys(out).length ? out : null;
}
