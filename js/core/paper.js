// Paper sizes, margins and the header codes of Page Setup. No page needed.
import { dateText, timeText } from './region.js';
export const PAPERS = { letter: ['Letter', 8.5, 11], legal: ['Legal', 8.5, 14], a4: ['A4', 8.27, 11.69], a5: ['A5', 5.83, 8.27] };
export const PAGE = { paper: 'letter', landscape: false, left: 0.75, right: 0.75, top: 1, bottom: 1, header: '&f', footer: 'Page &p' };
export const RESUME_PAGE = { ...PAGE, left: 0.55, right: 0.55, top: 0.55, bottom: 0.55, header: '', footer: '' };
const SIDES = ['left', 'right', 'top', 'bottom'];

export const isPage = (v) => !!v && typeof v === 'object' && Object.hasOwn(PAPERS, v.paper) && typeof v.landscape === 'boolean' && SIDES.every((k) => Number.isFinite(v[k]) && v[k] >= 0 && v[k] <= 5) && ['header', 'footer'].every((k) => typeof v[k] === 'string' && v[k].length <= 100) && !tooWide(v);
/** Width and height of the sheet in inches, turned if it lies on its side. */
export function sheetOf({ paper, landscape }) { const [, w, h] = PAPERS[paper]; return landscape ? [h, w] : [w, h]; }
/** True when the margins leave less than an inch to print on. */
export function tooWide(p) { const [w, h] = sheetOf(p); return w - p.left - p.right < 1 || h - p.top - p.bottom < 1; }

/** Header or footer text as parts: strings, and { page: true } where the page number goes. */
export function codes(text, { file, now = new Date() }) {
  const out = [];
  for (const m of text.matchAll(/&([fdtp&])|([^&]+|&)/gi)) {
    const code = m[1]?.toLowerCase();
    if (code === 'p') out.push({ page: true });
    else out.push(code === 'f' ? file : code === 'd' ? dateText(now) : code === 't' ? timeText(now, { hour: 'numeric', minute: '2-digit' }) : code === '&' ? '&' : m[2]);
  }
  return out;
}
const quote = (s) => `"${s.replace(/["\\]/g, '\\$&').replace(/[\n\r\f<]/g, ' ')}"`;
const content = (parts) => parts.map((p) => (p.page ? 'counter(page)' : quote(p))).join(' ') || '""';
/** The @page rule for the browser's own printing. Browsers without margin boxes skip the header and footer. */
export function pageRule(p, info) {
  const [w, h] = sheetOf(p), box = (at, text) => (text ? ` ${at} { content: ${content(codes(text, info))}; font: 9pt Tahoma, sans-serif; }` : '');
  return `@page { size: ${w}in ${h}in; margin: ${p.top}in ${p.right}in ${p.bottom}in ${p.left}in;${box('@top-center', p.header)}${box('@bottom-center', p.footer)} }`;
}
