// Rich text, as WordPad saves it. No DOM. A document is a list of paragraphs:
// { align: 'left' | 'center' | 'right', bullet, left, right, first, tabs, runs: [{ text, b, i, u, s, font, size, color }] }
// Sizes are in points, indents and tab stops in inches and colors are #rrggbb.
export const FONTS = ['Arial', 'Comic Sans MS', 'Courier New', 'Georgia', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
export const PLAIN = { b: false, i: false, u: false, s: false, font: 'Arial', size: 10, color: '#000000' };
const ALIGN = { left: 'ql', center: 'qc', right: 'qr' };
const same = (a, b) => Object.keys(PLAIN).every((k) => a[k] === b[k]);
export const run = (text, look = {}) => ({ ...PLAIN, ...look, text });
export const paragraph = (runs = [], look = {}) => ({ align: 'left', bullet: false, left: 0, right: 0, first: 0, tabs: [], ...look, runs });
export const fromText = (text) => text.replace(/\r\n?/g, '\n').split('\n').map((t) => paragraph(t ? [run(t)] : []));
export const toText = (doc) => doc.map((p) => p.runs.map((r) => r.text).join('')).join('\n');
/** Join neighbors that look the same, so saving twice gives the same file. */
export const tidy = (doc) => doc.map((p) => ({ ...p, runs: p.runs.reduce((out, r) => { if (!r.text) return out; const last = out.at(-1); if (last && same(last, r)) last.text += r.text; else out.push({ ...r }); return out; }, []) }));

export const isRtf = (text) => text.startsWith('{\\rtf');
const esc = (t) => [...t].map((ch) => {
  if ('\\{}'.includes(ch)) return `\\${ch}`;
  if (ch === '\t') return '\\tab ';
  if (ch >= ' ' && ch <= '~') return ch;
  return Array.from({ length: ch.length }, (_, i) => { const u = ch.charCodeAt(i); return `\\u${u > 32767 ? u - 65536 : u}?`; }).join('');
}).join('');

export function toRtf(input) {
  const doc = tidy(input), runs = doc.flatMap((p) => p.runs);
  const fonts = [...new Set([PLAIN.font, ...runs.map((r) => r.font)])], colors = [...new Set(runs.map((r) => r.color))].filter((c) => c !== PLAIN.color);
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const body = doc.map((p) => {
    const look = p.bullet ? '{\\pntext\\f0\\\'b7\\tab}{\\*\\pn\\pnlvlblt\\pnf0\\pnindent0{\\pntxtb\\\'b7}}\\fi-360\\li360' : [['left', 'li'], ['right', 'ri'], ['first', 'fi']].map(([k, w]) => (p[k] ? `\\${w}${Math.round(p[k] * 1440)}` : '')).join('') + p.tabs.map((t) => `\\tx${Math.round(t * 1440)}`).join('');
    return `\\pard${look}\\${ALIGN[p.align]} ${p.runs.map((r) => `{\\f${fonts.indexOf(r.font)}\\fs${Math.round(r.size * 2)}\\cf${colors.indexOf(r.color) + 1}${r.b ? '\\b' : ''}${r.i ? '\\i' : ''}${r.u ? '\\ul' : ''}${r.s ? '\\strike' : ''} ${esc(r.text)}}`).join('')}`;
  }).join('\\par\n');
  return `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl${fonts.map((f, i) => `{\\f${i}\\fnil ${esc(f)};}`).join('')}}\n{\\colortbl ;${colors.map((c) => { const [r, g, b] = rgb(c); return `\\red${r}\\green${g}\\blue${b};`; }).join('')}}\n\\viewkind4\\uc1${body}\n}\n`;
}

const HIDDEN = new Set(['info', 'stylesheet', 'pict', 'header', 'footer', 'pntext', 'object', 'themedata', 'listtable', 'listoverridetable', 'generator', 'fldinst']);
const CHARS = { bullet: '\u2022', endash: '\u2013', emdash: '\u2014', lquote: '\u2018', rquote: '\u2019', ldblquote: '\u201c', rdblquote: '\u201d', tab: '\t', '~': '\u00a0', _: '\u2011' };
// The part of Windows-1252 that differs from Latin-1.
const CP = '\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178';

/** Indents that keep the text on the page: at most 6 inches in all, and never past the left edge. */
export function indents({ left = 0, right = 0, first = 0 }) { const c = (v, a, b) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : 0)); const l = c(left, 0, 4), r = c(right, 0, 2); return { left: l, right: r, first: c(first, -l, 2) }; }

/** Tab stops in order, each once, and on the page. */
export const tabStops = (list) => [...new Set(list.filter(Number.isFinite).map((t) => Math.round(t * 100) / 100))].filter((t) => t > 0 && t <= 20).sort((a, b) => a - b).slice(0, 32);
/** Where a tab that starts at x inches ends: the next stop, or the next half inch when there are none left. */
export const nextStop = (tabs, x) => tabs.find((t) => t > x + 0.03) ?? (Math.floor((x + 0.03) / 0.5) + 1) * 0.5;

/** Reads the formatting WordPad has. Anything else in the file is passed over. */
export function fromRtf(text) {
  const doc = [], fonts = {}, colors = []; let para = paragraph(), rgb = null;
  let st = { ...PLAIN, mode: 'body', f: 0, align: 'left', bullet: false, left: 0, right: 0, first: 0, tabs: [], skipN: 1 }; const stack = []; let eat = 0;
  const put = (t) => {
    if (eat > 0) { eat--; return; }
    if (st.mode === 'body') para.runs.push({ ...run(t), ...Object.fromEntries(Object.keys(PLAIN).map((k) => [k, st[k]])) });
    else if (st.mode === 'fonttbl') { fonts[st.f] = (fonts[st.f] || '') + t; }
    else if (st.mode === 'colortbl' && t === ';') { colors.push(rgb); rgb = null; }
  };
  const end = () => { para.align = st.align; para.bullet = st.bullet; if (!st.bullet) Object.assign(para, indents(st), { tabs: tabStops(st.tabs) }); doc.push(para); para = paragraph(); };
  const word = (w, n) => {
    if (w === 'fonttbl' || w === 'colortbl') st.mode = w;
    else if (HIDDEN.has(w)) st.mode = 'hidden';
    else if (st.mode === 'colortbl') { if (['red', 'green', 'blue'].includes(w)) { rgb ||= [0, 0, 0]; rgb[['red', 'green', 'blue'].indexOf(w)] = Math.min(255, Math.max(0, n || 0)); } }
    else if (w === 'pnlvlblt') { for (const s of [st, ...stack]) s.bullet = true; }
    else if (w === 'f') { st.f = n || 0; if (st.mode === 'body') st.font = (fonts[st.f] || PLAIN.font).replace(/;$/, '').trim() || PLAIN.font; }
    else if (st.mode !== 'body') { /* passed over */ }
    else if (w === 'par' || w === 'line') end();
    else if (w === 'pard') { st.align = 'left'; st.bullet = false; st.left = st.right = st.first = 0; st.tabs = []; }
    else if (w === 'tx') st.tabs = [...st.tabs, (n || 0) / 1440];
    else if (w === 'li' || w === 'ri' || w === 'fi') st[{ li: 'left', ri: 'right', fi: 'first' }[w]] = Math.round((n || 0) / 14.4) / 100;
    else if (w === 'plain') Object.assign(st, PLAIN);
    else if (w === 'b' || w === 'i') st[w] = n !== 0;
    else if (w === 'ul') st.u = n !== 0; else if (w === 'ulnone') st.u = false;
    else if (w === 'strike') st.s = n !== 0;
    else if (w === 'fs') st.size = Math.min(400, Math.max(1, (n || 20) / 2));
    else if (w === 'cf') st.color = colors[n] ? `#${colors[n].map((v) => v.toString(16).padStart(2, '0')).join('')}` : PLAIN.color;
    else if (w === 'ql' || w === 'qc' || w === 'qr' || w === 'qj') st.align = { qc: 'center', qr: 'right' }[w] || 'left';
    else if (w === 'uc') st.skipN = n ?? 1;
    else if (CHARS[w]) put(CHARS[w]);
  };
  const re = /\\([a-zA-Z]+)(-?\d+)? ?|\\'([0-9a-fA-F]{2})|\\([^a-zA-Z])|([{}])|([\r\n]+)|([^\\{}\r\n])/g;
  for (const m of text.matchAll(re)) {
    if (m[1]) { if (m[1] === 'u' && m[2]) { eat = 0; put(String.fromCharCode((+m[2] + 65536) % 65536)); eat = st.skipN; } else { eat = 0; word(m[1], m[2] === undefined ? undefined : +m[2]); } }
    else if (m[3]) { const c = parseInt(m[3], 16); put(c >= 128 && c < 160 ? CP[c - 128] : String.fromCharCode(c)); }
    else if (m[4]) { if (m[4] === '*') st.star = true; else if ('\\{}'.includes(m[4])) put(m[4]); else if (m[4] === '\n' || m[4] === '\r') { if (st.mode === 'body') end(); } else if (CHARS[m[4]]) put(CHARS[m[4]]); }
    else if (m[5] === '{') { eat = 0; stack.push(st); st = { ...st }; }
    else if (m[5] === '}') { eat = 0; if (stack.length < 2) break; st = stack.pop(); }
    else if (m[7]) put(m[7]);
    if (st.star && m[1]) { st.star = false; if (st.mode === 'body') st.mode = 'hidden'; }
  }
  end();
  return tidy(doc);
}
