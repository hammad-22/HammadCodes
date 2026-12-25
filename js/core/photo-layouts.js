// Where the Photo Printing Wizard puts pictures on a sheet. Inches, no page needed.
import { sheetOf } from './paper.js';

export const EDGE = 0.25; // most printers cannot print closer to the edge than this
export const LAYOUTS = [
  { id: 'full', name: 'Full page photo print', note: 'One picture on each page, as large as it fits.' },
  { id: 'large', name: '8 x 10 in. Cutout Prints', size: [8, 10], note: 'Trimmed to fill the whole print.' },
  { id: 'medium', name: '5 x 7 in. Prints', size: [5, 7], note: 'Trimmed to fill the whole print.' },
  { id: 'post', name: '4 x 6 in. Prints', size: [4, 6], note: 'Trimmed to fill the whole print.' },
  { id: 'small', name: '3.5 x 5 in. Prints', size: [3.5, 5], note: 'Trimmed to fill the whole print.' },
  { id: 'wallet', name: 'Wallet Prints', size: [2.5, 3.5], note: '2.5 x 3.5 inches each, trimmed to fill the whole print.' },
  { id: 'contact', name: 'Contact Sheet Prints', grid: [5, 7], names: true, note: 'Up to 35 small pictures on each page, with their names.' },
];
/** The part of a sheet that can be printed on. */
export const printable = (paper) => sheetOf({ paper, landscape: false }).map((x) => x - EDGE * 2);

/** The frames of one page: [{ x, y, w, h }], centered as a group. */
export function frames(layout, paper) {
  const [W, H] = printable(paper);
  let w = W, h = H, cols = 1, rows = 1;
  if (layout.grid) { [cols, rows] = layout.grid; w = W / cols; h = H / rows; }
  if (layout.size) {
    const [a, b] = layout.size, k = Math.min(1, W / a, H / b); // a small sheet gets a smaller print
    const fit = (x, y) => ({ w: x, h: y, cols: Math.floor(W / x + 1e-6), rows: Math.floor(H / y + 1e-6) });
    const up = fit(a * k, b * k), side = fit(b * k, a * k), best = side.cols * side.rows > up.cols * up.rows ? side : up;
    ({ w, h, cols, rows } = best);
  }
  const left = (W - cols * w) / 2, top = (H - rows * h) / 2;
  return Array.from({ length: cols * rows }, (_, i) => ({ x: left + (i % cols) * w, y: top + Math.floor(i / cols) * h, w, h }));
}
/** Pictures onto pages, each one printed `times` times in a row. */
export function paginate(list, perPage, times = 1) {
  const all = list.flatMap((p) => Array.from({ length: times }, () => p)), out = [];
  for (let i = 0; i < all.length; i += perPage) out.push(all.slice(i, i + perPage));
  return out;
}
/** A wide picture in a tall frame (or the reverse) is turned, so more of it shows. */
export const turned = (pic, frame) => pic.w !== pic.h && Math.abs(frame.w - frame.h) > 0.01 && pic.w > pic.h !== frame.w > frame.h;
