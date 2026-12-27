// The small one-color signs on player buttons.
import { svg } from './util.js';

const G = {
  play: 'M6 3l12 8-12 8z', pause: 'M5 3h4.500v16H5zM12.500 3H17v16h-4.500z', stop: 'M5 5h12v12H5z', prev: 'M4 4h3v14H4zM18 4v14L8 11z', next: 'M15 4h3v14h-3zM4 4v14l10-7z',
  'frame-back': 'M15 4h3v14h-3zM13 4v14L3 11z', 'frame-next': 'M4 4h3v14H4zM9 4v14l10-7z', split: 'M2 5h7v12H2zM13 5h7v12h-7zM10.300 2h1.400v18h-1.400z', camera: 'M2 6h4l2-2h6l2 2h4v12H2zM11 8a4 4 0 1 0 .01 0zM11 10a2 2 0 1 1-.01 0z', full: 'M2 3h7v2.500H4.500V9H2zM20 3h-7v2.500h4.500V9H20zM2 19h7v-2.500H4.500V13H2zM20 19h-7v-2.500h4.500V13H20z',
};
export const glyph = (n) => svg(`<svg viewBox="0 0 22 22" width="18" height="18" aria-hidden="true"><path d="${G[n]}" fill="currentColor"/></svg>`);
