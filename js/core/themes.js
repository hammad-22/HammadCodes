// Desktop themes: a name for a set of looks that go together.

import { HILL } from './pictures.js';

/** The settings a theme carries. */
export const THEME_KEYS = ['theme', 'wallpaper', 'wallpaperFit', 'desktopColor', 'screensaver', 'pointerScheme'];
const make = (id, name, ...v) => ({ id, name, values: Object.fromEntries(THEME_KEYS.map((k, i) => [k, v[i]])) });
export const THEMES = [
  make('xp', 'Windows XP', 'harbor', HILL, 'fill', '#3a6ea8', 'logo', 'xp'),
  make('classic', 'Windows Classic', 'classic', 'none', 'fill', '#3a6ea5', 'mystify', 'xp'),
  make('golden', 'Golden Hour', 'meadow', 'golden', 'fill', '#7a4a2a', 'bokeh', 'xp'),
  make('royale', 'Media Center', 'royale', 'current', 'fill', '#1d55ad', 'mystify', 'xp'),
  make('zune', 'Zune', 'zune', 'ember', 'fill', '#1c1512', 'bokeh', 'xp'),
  make('night', 'Clear Night', 'graphite', 'night', 'fill', '#0b1430', 'starfield', 'black'),
];
/** The shape of a saved theme. Its values are checked by the settings they go to. */
export const isTheme = (t) => !!t && typeof t === 'object' && typeof t.name === 'string' && t.name.length > 0 && t.name.length <= 40 && !!t.values && typeof t.values === 'object' && THEME_KEYS.every((k) => typeof t.values[k] === 'string' && t.values[k].length <= 40);
/** The theme that these settings add up to, if any. */
export const matching = (values, list) => list.find((t) => THEME_KEYS.every((k) => t.values[k] === values[k])) || null;
