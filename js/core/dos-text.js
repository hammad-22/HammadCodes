// Searching and tab stops of the MS-DOS Editor. No page needed, so they can be tested alone.
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), W = '[\\p{L}\\p{N}_]';
const re = ({ text, word, exact }) => new RegExp(word ? `(?<!${W})${esc(text)}(?!${W})` : esc(text), exact ? 'gu' : 'giu');
/** Where the text comes next, from `from` on and then from the top again; -1 when it is nowhere. */
export function find(hay, q, from = 0) { if (!q.text) return -1; const r = re(q); r.lastIndex = from; let m = r.exec(hay); if (!m) { r.lastIndex = 0; m = r.exec(hay); } return m ? m.index : -1; }
export function replaceAll(hay, q, into) { let count = 0; const text = q.text ? hay.replace(re(q), () => { count++; return into; }) : hay; return { text, count }; }
/** How many spaces lead from the end of this line to the next tab stop. */
export function tabTo(line, stop) { let col = 0; for (const c of line) col = c === '\t' ? col + stop - (col % stop) : col + 1; return stop - (col % stop); }
