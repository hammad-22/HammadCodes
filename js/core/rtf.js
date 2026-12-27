// Rich text, as WordPad saves it. No DOM. A document is a list of paragraphs:
// { align: 'left' | 'center' | 'right', bullet, left, right, first, tabs, runs: [{ text, b, i, u, s, font, size, color }] }
// A run may be a picture instead: { text: '', pic: { src, w, h } }, a PNG or JPEG data: address and a size in
// pixels, 96 to the inch. Sizes are in points, indents and tab stops in inches and colors are #rrggbb.
export const FONTS = ['Arial', 'Comic Sans MS', 'Courier New', 'Georgia', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
export const PLAIN = { b: false, i: false, u: false, s: false, font: 'Arial', size: 10, color: '#000000' };
const ALIGN = { left: 'ql', center: 'qc', right: 'qr' };
const same = (a, b) => Object.keys(PLAIN).every((k) => a[k] === b[k]);
export const run = (text, look = {}) => ({ ...PLAIN, ...look, text });
export const picture = (src, w, h) => ({ ...PLAIN, text: '', pic: { src, w: picSize(w), h: picSize(h) } });
const picSize = (n) => Math.min(2000, Math.max(8, Math.round(n) || 96));
export const paragraph = (runs = [], look = {}) => ({ align: 'left', bullet: false, left: 0, right: 0, first: 0, tabs: [], ...look, runs });
export const fromText = (text) => text.replace(/\r\n?/g, '\n').split('\n').map((t) => paragraph(t ? [run(t)] : []));
export const toText = (doc) => doc.map((p) => p.runs.map((r) => r.text).join('')).join('\n');
/** Join neighbors that look the same, so saving twice gives the same file. */
export const tidy = (doc) => doc.map((p) => ({ ...p, runs: p.runs.reduce((out, r) => { if (!r.text && !r.pic) return out; const last = out.at(-1); if (last && !last.pic && !r.pic && same(last, r)) last.text += r.text; else out.push({ ...r }); return out; }, []) }));

export const isRtf = (text) => text.startsWith('{\\rtf');
const esc = (t) => [...t].map((ch) => {
  if ('\\{}'.includes(ch)) return `\\${ch}`;
  if (ch === '\t') return '\\tab ';
  if (ch >= ' ' && ch <= '~') return ch;
  return Array.from({ length: ch.length }, (_, i) => { const u = ch.charCodeAt(i); return `\\u${u > 32767 ? u - 65536 : u}?`; }).join('');
}).join('');

export const PIC = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/;
/** A picture as RTF keeps one: its bytes in hexadecimal, and its size in twentieths of a point. */
function pictRtf({ src, w, h }) {
  const m = PIC.exec(src); if (!m) return '';
  let raw = ''; try { raw = atob(m[2]); } catch { return ''; }
  const hex = Array.from(raw, (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').replace(/.{128}/g, '$&\n');
  return `{\\pict\\${m[1]}blip\\picw${w}\\pich${h}\\picwgoal${w * 15}\\pichgoal${h * 15}\n${hex}}`;
}
/** The other way. Only the two kinds a browser can show; the bytes themselves say which. */
function pictRead({ hex, w, h }) {
  const s = hex.length % 2 ? hex.slice(0, -1) : hex, kind = /^89504e47/i.test(s) ? 'png' : /^ffd8ff/i.test(s) ? 'jpeg' : null; if (!kind) return null;
  let raw = ''; for (let i = 0; i < s.length; i += 2) raw += String.fromCharCode(parseInt(s.slice(i, i + 2), 16));
  return picture(`data:image/${kind};base64,${btoa(raw)}`, w / 15, h / 15);
}

export function toRtf(input) {
  const doc = tidy(input), runs = doc.flatMap((p) => p.runs);
  const fonts = [...new Set([PLAIN.font, ...runs.map((r) => r.font)])], colors = [...new Set(runs.map((r) => r.color))].filter((c) => c !== PLAIN.color);
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const body = doc.map((p) => {
    const look = p.bullet ? '{\\pntext\\f0\\\'b7\\tab}{\\*\\pn\\pnlvlblt\\pnf0\\pnindent0{\\pntxtb\\\'b7}}\\fi-360\\li360' : [['left', 'li'], ['right', 'ri'], ['first', 'fi']].map(([k, w]) => (p[k] ? `\\${w}${Math.round(p[k] * 1440)}` : '')).join('') + p.tabs.map((t) => `\\tx${Math.round(t * 1440)}`).join('');
    return `\\pard${look}\\${ALIGN[p.align]} ${p.runs.map((r) => (r.pic ? pictRtf(r.pic) : `{\\f${fonts.indexOf(r.font)}\\fs${Math.round(r.size * 2)}\\cf${colors.indexOf(r.color) + 1}${r.b ? '\\b' : ''}${r.i ? '\\i' : ''}${r.u ? '\\ul' : ''}${r.s ? '\\strike' : ''} ${esc(r.text)}}`)).join('')}`;
  }).join('\\par\n');
  return `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl${fonts.map((f, i) => `{\\f${i}\\fnil ${esc(f)};}`).join('')}}\n{\\colortbl ;${colors.map((c) => { const [r, g, b] = rgb(c); return `\\red${r}\\green${g}\\blue${b};`; }).join('')}}\n\\viewkind4\\uc1${body}\n}\n`;
}

const HIDDEN = new Set(['info', 'stylesheet', 'nonshppict', 'header', 'footer', 'pntext', 'object', 'themedata', 'listtable', 'listoverridetable', 'generator', 'fldinst']);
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
    if (st.mode === 'pict') { if (/[0-9a-f]/i.test(t)) st.pic.hex += t; }
    else if (st.mode === 'body') para.runs.push({ ...run(t), ...Object.fromEntries(Object.keys(PLAIN).map((k) => [k, st[k]])) });
    else if (st.mode === 'fonttbl') { fonts[st.f] = (fonts[st.f] || '') + t; }
    else if (st.mode === 'colortbl' && t === ';') { colors.push(rgb); rgb = null; }
  };
  const end = () => { para.align = st.align; para.bullet = st.bullet; if (!st.bullet) Object.assign(para, indents(st), { tabs: tabStops(st.tabs) }); doc.push(para); para = paragraph(); };
  const word = (w, n) => {
    if (w === 'fonttbl' || w === 'colortbl') st.mode = w;
    else if (w === 'pict') { if (st.mode === 'body') { st.mode = 'pict'; st.pic = { hex: '', w: 0, h: 0 }; } }
    else if (HIDDEN.has(w)) st.mode = 'hidden';
    else if (st.mode === 'colortbl') { if (['red', 'green', 'blue'].includes(w)) { rgb ||= [0, 0, 0]; rgb[['red', 'green', 'blue'].indexOf(w)] = Math.min(255, Math.max(0, n || 0)); } }
    else if (w === 'pnlvlblt') { for (const s of [st, ...stack]) s.bullet = true; }
    else if (st.mode === 'pict') { const k = { picwgoal: 'w', pichgoal: 'h' }[w]; if (k) st.pic[k] = n || 0; }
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
  const re = /\\([a-zA-Z]+)(-?\d+)? ?|\\'([0-9a-fA-F]{2})|\\([^a-zA-Z])|([{}])|([\r\n]+)|([0-9a-fA-F]{32,}|[^\\{}\r\n])/g;
  for (const m of text.matchAll(re)) {
    if (m[1]) { if (m[1] === 'u' && m[2]) { eat = 0; put(String.fromCharCode((+m[2] + 65536) % 65536)); eat = st.skipN; } else { eat = 0; word(m[1], m[2] === undefined ? undefined : +m[2]); } }
    else if (m[3]) { const c = parseInt(m[3], 16); put(c >= 128 && c < 160 ? CP[c - 128] : String.fromCharCode(c)); }
    else if (m[4]) { if (m[4] === '*') st.star = true; else if ('\\{}'.includes(m[4])) put(m[4]); else if (m[4] === '\n' || m[4] === '\r') { if (st.mode === 'body') end(); } else if (CHARS[m[4]]) put(CHARS[m[4]]); }
    else if (m[5] === '{') { eat = 0; stack.push(st); st = { ...st }; }
    else if (m[5] === '}') { eat = 0; if (stack.length < 2) break; const was = st; st = stack.pop(); if (was.mode === 'pict' && st.mode !== 'pict') { const p = pictRead(was.pic); if (p) para.runs.push(p); } }
    else if (m[7]) { if (eat > 0 && m[7].length > 1) { const n = eat; eat = 0; put(m[7].slice(n)); } else put(m[7]); }
    if (st.star && m[1]) { st.star = false; if (st.mode === 'body' ? m[1] !== 'shppict' : st.mode === 'pict') st.mode = 'hidden'; }
  }
  end();
  return tidy(doc);
}
