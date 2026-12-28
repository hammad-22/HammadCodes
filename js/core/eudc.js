// Characters people draw themselves. Each is a 50 by 50 grid kept in the settings, and
// together they become a real TrueType font, made here, that every program can show.
export const SIZE = 50, FIRST = 0xe000, COUNT = 96, FAMILY = 'XP Private', FALLBACK = `"${FAMILY}"`;
const BYTES = Math.ceil(SIZE * SIZE / 8);
export const codeName = (c) => `U+${c.toString(16).toUpperCase()}`;
export const blank = () => new Uint8Array(SIZE * SIZE);
/** A grid of ones and zeros as short text, and back. */
export function pack(grid) { const b = new Uint8Array(BYTES); grid.forEach((v, i) => { if (v) b[i >> 3] |= 128 >> (i & 7); }); return btoa(String.fromCharCode(...b)); }
export function unpack(text) { const s = atob(text); return Uint8Array.from({ length: SIZE * SIZE }, (_, i) => (s.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1); }
export function isChars(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  return Object.entries(v).every(([k, t]) => /^E0[0-5][0-9A-F]$/.test(k) && typeof t === 'string' && /^[A-Za-z0-9+/]+=*$/.test(t) && t.length === Math.ceil(BYTES / 3) * 4);
}

/** The filled cells as few rectangles as a simple sweep finds: [x, y, width, height]. */
export function boxes(grid) {
  const out = []; let open = [];
  for (let y = 0; y < SIZE; y++) {
    const runs = []; for (let x = 0; x < SIZE; x++) if (grid[y * SIZE + x]) { const s = x; while (x < SIZE && grid[y * SIZE + x]) x++; runs.push([s, x - s]); }
    open = runs.map(([x, w]) => { const same = open.find((b) => b[0] === x && b[2] === w); if (same) { same[3]++; return same; } const b = [x, y, w, 1]; out.push(b); return b; });
  }
  return out;
}

const EM = 2000, CELL = EM / SIZE, DROP = 400; // the grid stands from 1600 above the line to 400 below it
class Out {
  b = []; u8(v) { this.b.push(v & 255); return this; } u16(v) { return this.u8(v >> 8).u8(v); } u32(v) { return this.u16(v >>> 16).u16(v); }
  many(...v) { for (const n of v) this.u16(n); return this; } text(t) { for (const c of t) this.u8(c.charCodeAt(0)); return this; } pad() { while (this.b.length % 4) this.u8(0); return this; }
}
function glyph(grid) {
  const list = grid ? boxes(grid) : [], o = new Out(); if (!list.length) return o;
  // Neighbors overlap by a hair, so no thin line shows between them.
  const r = list.map(([x, y, w, h]) => ({ l: x * CELL, r: Math.min(EM, (x + w) * CELL + 3), t: EM - DROP - y * CELL, b: Math.max(-DROP, EM - DROP - (y + h) * CELL - 3) }));
  o.many(r.length, Math.min(...r.map((k) => k.l)), Math.min(...r.map((k) => k.b)), Math.max(...r.map((k) => k.r)), Math.max(...r.map((k) => k.t))); r.forEach((_, i) => o.u16(i * 4 + 3)); o.u16(0);
  const pts = r.flatMap((k) => [[k.l, k.t], [k.r, k.t], [k.r, k.b], [k.l, k.b]]); pts.forEach((_, i) => o.u8(i ? 1 : 0x41)); let [px, py] = [0, 0];
  for (const [x] of pts) { o.u16(x - px); px = x; } for (const [, y] of pts) { o.u16(y - py); py = y; } return o.pad();
}
const sum = (b) => { let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + ((b[i] << 24) | (b[i + 1] << 16) | ((b[i + 2] || 0) << 8) | (b[i + 3] || 0))) >>> 0; return s; };

/** A TrueType font with one glyph for each drawn character. `chars` is { E000: packed grid }. */
export function buildFont(chars, family = FAMILY, style = 'Regular') {
  const codes = Object.keys(chars).map((k) => parseInt(k, 16)).sort((a, b) => a - b), n = codes.length + 1, glyphs = [glyph(null), ...codes.map((c) => glyph(unpack(chars[c.toString(16).toUpperCase()])))];
  const loca = new Out(), glyf = new Out(); let points = 4, contours = 1; for (const g of glyphs) { loca.u32(glyf.b.length); for (const v of g.b) glyf.b.push(v); if (g.b.length) { const c = (g.b[0] << 8) | g.b[1]; contours = Math.max(contours, c); points = Math.max(points, c * 4); } } loca.u32(glyf.b.length);
  const hmtx = new Out(); glyphs.forEach((g) => hmtx.many(EM, g.b.length ? (g.b[2] << 8) | g.b[3] : 0));
  const seg = codes.length + 1, k = Math.floor(Math.log2(seg)), cmap = new Out().many(0, 1, 3, 1).u32(12).many(4, 16 + seg * 8, 0, seg * 2, 2 ** k * 2, k, seg * 2 - 2 ** k * 2, ...codes, 0xffff, 0, ...codes, 0xffff, ...codes.map((c, i) => i + 1 - c), 1, ...Array(seg).fill(0));
  const names = [[1, family], [2, style], [3, family], [4, family], [5, 'Version 1.0'], [6, 'XPPrivate']], name = new Out().many(0, names.length, 6 + names.length * 12); let at = 0; for (const [id, t] of names) { name.many(3, 1, 0x409, id, t.length * 2, at); at += t.length * 2; } for (const [, t] of names) for (const c of t) name.u16(c.charCodeAt(0));
  const last = codes.at(-1) || FIRST, os2 = new Out().many(3, EM, 400, 5, 0, 1000, 1000, 0, 200, 1000, 1000, 0, 600, 100, 600, 0).many(0, 0, 0, 0, 0).u32(0).u32(0x10000000).u32(0).u32(0).text('XP  ').many(0x40, codes[0] || FIRST, last, EM - DROP, -DROP, 0, EM - DROP, DROP).u32(1).u32(0).many(1000, 1400, 0, 32, 1);
  const head = new Out().u32(0x10000).u32(0x10000).u32(0).u32(0x5f0f3cf5).many(3, EM).u32(0).u32(0).u32(0).u32(0).many(0, -DROP, EM, EM - DROP, 0, 8, 2, 1, 0);
  const T = { 'OS/2': os2, cmap, glyf: glyf.b.length ? glyf : new Out().u32(0), head, hhea: new Out().u32(0x10000).many(EM - DROP, -DROP, 0, EM, 0, 0, EM, 1, 0, 0, 0, 0, 0, 0, 0, n), hmtx, loca, maxp: new Out().u32(0x10000).many(n, points, contours, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0), name, post: new Out().u32(0x30000).u32(0).many(-200, 100).u32(1).u32(0).u32(0).u32(0).u32(0) };
  const tags = Object.keys(T), e = Math.floor(Math.log2(tags.length)), top = new Out().u32(0x10000).many(tags.length, 2 ** e * 16, e, tags.length * 16 - 2 ** e * 16), body = new Out(); let off = 12 + tags.length * 16;
  for (const t of tags) { const len = T[t].b.length; T[t].pad(); top.text(t).u32(sum(T[t].b)).u32(off).u32(len); off += T[t].b.length; for (const v of T[t].b) body.b.push(v); }
  const all = Uint8Array.from([...top.b, ...body.b]), adjust = (0xb1b0afba - sum(all)) >>> 0, h0 = 12 + tags.indexOf('head') * 16, start = (all[h0 + 8] << 24) | (all[h0 + 9] << 16) | (all[h0 + 10] << 8) | all[h0 + 11];
  [24, 16, 8, 0].forEach((s, i) => { all[start + 8 + i] = (adjust >>> s) & 255; }); return all;
}

let now = null;
/** Puts the drawn characters to use everywhere on the page. */
export async function useChars(chars) {
  const face = Object.keys(chars).length ? new FontFace(FAMILY, buildFont(chars), { unicodeRange: 'U+E000-E05F' }) : null;
  if (face) { await face.load(); document.fonts.add(face); } if (now) document.fonts.delete(now); now = face;
}
