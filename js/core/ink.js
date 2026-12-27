// Digital ink for Windows Journal and Sticky Notes: strokes, what an eraser or a
// loop catches, and the .jnt note file. Drawing only needs a canvas context. No DOM.
export const PAGE_W = 816, PAGE_H = 1056, MAX_PAGES = 30, MAX_STROKES = 3000, MAX_TEXTS = 60;
export const PAPERS = { college: 'Ruled', wide: 'Ruled, wide', graph: 'Graph', dots: 'Dots', music: 'Music', blank: 'Blank' };
/** Strokes copied in one ink program, for pasting in another. */
export const clip = { strokes: [] };

const r1 = (n) => Math.round(n * 10) / 10, fine = (...n) => n.every(Number.isFinite);
// A stroke is { c: color, w: width, m: 1 for a highlighter, p: [x, y, pressure, x, y, pressure, ...] }.
export const isStroke = (s) => !!s && typeof s === 'object' && /^#[0-9a-f]{6}$/i.test(s.c) && s.w >= 0.5 && s.w <= 40 && (s.m === undefined || s.m === 1) && Array.isArray(s.p) && s.p.length >= 3 && s.p.length <= 9000 && s.p.length % 3 === 0 && fine(...s.p);
const isText = (t) => !!t && typeof t === 'object' && fine(t.x, t.y, t.w) && t.w >= 40 && t.w <= PAGE_W && typeof t.t === 'string' && t.t.length <= 5000 && /^#[0-9a-f]{6}$/i.test(t.c);
export const newPage = () => ({ strokes: [], texts: [] });
export const blankNote = (paper = 'college', now = Date.now()) => ({ paper, title: '', made: now, pages: [newPage()] });
export const writeNote = (n) => JSON.stringify({ journal: 1, paper: n.paper, title: n.title, made: n.made, pages: n.pages });
/** The note in a .jnt file, or null when it is not one. */
export function readNote(text) {
  let n; try { n = JSON.parse(text); } catch { return null; }
  if (n?.journal !== 1 || !Object.hasOwn(PAPERS, n.paper) || typeof n.title !== 'string' || !fine(n.made) || !Array.isArray(n.pages) || !n.pages.length || n.pages.length > MAX_PAGES) return null;
  if (!n.pages.every((p) => p && Array.isArray(p.strokes) && p.strokes.length <= MAX_STROKES && p.strokes.every(isStroke) && Array.isArray(p.texts) && p.texts.length <= MAX_TEXTS && p.texts.every(isText))) return null;
  return { paper: n.paper, title: n.title.slice(0, 120), made: n.made, pages: n.pages.map((p) => ({ strokes: p.strokes, texts: p.texts })) };
}

/** Leaves out the points a line can do without, so that a page of writing stays a small file. */
export function thin(p, off = 0.35) {
  const n = p.length / 3; if (n < 3) return p.map((v, i) => (i % 3 === 2 ? Math.round(v * 100) / 100 : r1(v)));
  const keep = new Uint8Array(n), todo = [[0, n - 1]]; keep[0] = keep[n - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), ax = p[a * 3], ay = p[a * 3 + 1], dx = p[b * 3] - ax, dy = p[b * 3 + 1] - ay, len = Math.hypot(dx, dy); let far = off, at = -1;
    for (let i = a + 1; i < b; i++) { const x = p[i * 3] - ax, y = p[i * 3 + 1] - ay, t = len ? Math.max(0, Math.min(1, (x * dx + y * dy) / (len * len))) : 0, d = Math.hypot(x - t * dx, y - t * dy); if (d > far) { far = d; at = i; } }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(r1(p[i * 3]), r1(p[i * 3 + 1]), Math.round(p[i * 3 + 2] * 100) / 100); return out;
}
/** The same line with a point at least every `step`. */
function dense(p, step) {
  const out = p.slice(0, 3);
  for (let i = 3; i < p.length; i += 3) { const n = Math.max(1, Math.ceil(Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]) / step)); for (let k = 1; k <= n; k++) for (let j = 0; j < 3; j++) out.push(p[i - 3 + j] + (p[i + j] - p[i - 3 + j]) * k / n); }
  return out;
}
export function bounds(list) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const { p, w } of list) for (let i = 0; i < p.length; i += 3) { a = Math.min(a, p[i] - w / 2); b = Math.min(b, p[i + 1] - w / 2); c = Math.max(c, p[i] + w / 2); d = Math.max(d, p[i + 1] + w / 2); }
  return list.length ? { x: a, y: b, w: c - a, h: d - b } : null;
}
const near = (s, x, y, r) => { const b = bounds([s]); return x >= b.x - r && x <= b.x + b.w + r && y >= b.y - r && y <= b.y + b.h + r; };
/** Whether a round tip at a point touches the stroke. */
export function touches(s, x, y, r) { if (!near(s, x, y, r)) return false; const q = dense(s.p, Math.max(1, r / 2)), reach = r + s.w / 2; for (let i = 0; i < q.length; i += 3) if (Math.hypot(q[i] - x, q[i + 1] - y) <= reach) return true; return false; }
/** Rubs out what a round eraser covers: whole strokes, or only the part under it. The same list comes back when it touched nothing. */
export function rub(list, x, y, r, whole) {
  let hit = false; const out = [];
  for (const s of list) {
    if (!touches(s, x, y, r)) { out.push(s); continue; }
    hit = true; if (whole) continue;
    const q = dense(s.p, 2), reach = r + s.w / 2; let part = [];
    const end = () => { if (part.length >= 6) out.push({ ...s, p: thin(part) }); part = []; };
    for (let i = 0; i < q.length; i += 3) if (Math.hypot(q[i] - x, q[i + 1] - y) <= reach) end(); else part.push(q[i], q[i + 1], q[i + 2]);
    end();
  }
  return hit ? out : list;
}
const inside = (loop, x, y) => { let on = false; for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) { const [a, b] = loop[i], [c, d] = loop[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; };
/** The strokes that lie mostly inside a loop. */
export const caught = (list, loop) => (loop.length < 3 ? [] : list.filter((s) => { const q = dense(s.p, 4); let n = 0; for (let i = 0; i < q.length; i += 3) if (inside(loop, q[i], q[i + 1])) n++; return n / (q.length / 3) >= 0.6; }));
export const moved = (s, dx, dy) => ({ ...s, p: s.p.map((v, i) => (i % 3 === 0 ? r1(v + dx) : i % 3 === 1 ? r1(v + dy) : v)) });
export const scaled = (s, x, y, k) => ({ ...s, w: Math.max(0.5, Math.min(40, r1(s.w * k))), p: s.p.map((v, i) => (i % 3 === 0 ? r1(x + (v - x) * k) : i % 3 === 1 ? r1(y + (v - y) * k) : v)) });

export function drawStroke(x, { c, w, m, p }) {
  x.save(); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = c; if (m) x.globalCompositeOperation = 'multiply';
  const n = p.length / 3, size = (f) => w * (0.5 + f);
  if (n === 1) { x.beginPath(); x.arc(p[0], p[1], size(p[2]) / 2, 0, 7); x.fill(); }
  else if (m || p.every((v, i) => i % 3 !== 2 || v === p[2])) {
    x.lineWidth = m ? w : size(p[2]); x.beginPath(); x.moveTo(p[0], p[1]);
    for (let i = 3; i < p.length - 3; i += 3) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 3]) / 2, (p[i + 1] + p[i + 4]) / 2); x.lineTo(p[p.length - 3], p[p.length - 2]); x.stroke();
  } else {
    let a = p[0], b = p[1]; // each piece as wide as the pen pressed there
    for (let i = 3; i < p.length; i += 3) { const last = i === p.length - 3, u = last ? p[i] : (p[i] + p[i + 3]) / 2, v = last ? p[i + 1] : (p[i + 1] + p[i + 4]) / 2; x.lineWidth = size((p[i - 1] + p[i + 2]) / 2); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(p[i], p[i + 1], u, v); x.stroke(); a = u; b = v; }
  }
  x.restore();
}
/** The sheet itself. The first page has a box for the title. */
export function drawPaper(x, kind, first) {
  const top = first ? 150 : 72, line = (a, b, c, d, color, w = 1) => { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  x.fillStyle = kind === 'college' || kind === 'wide' ? '#fffff4' : '#fff'; x.fillRect(0, 0, PAGE_W, PAGE_H);
  if (kind === 'college' || kind === 'wide') { for (let y = top; y < PAGE_H - 30; y += kind === 'wide' ? 38 : 28) line(0, y, PAGE_W, y, '#b9d2ee'); line(96, 0, 96, PAGE_H, '#eda3a3', 1.5); }
  else if (kind === 'graph') { for (let v = 24; v < PAGE_W; v += 24) line(v, 0, v, PAGE_H, '#d5e4f3'); for (let v = 24; v < PAGE_H; v += 24) line(0, v, PAGE_W, v, '#d5e4f3'); }
  else if (kind === 'dots') { x.fillStyle = '#a9bdd6'; for (let v = 24; v < PAGE_H; v += 24) for (let u = 24; u < PAGE_W; u += 24) x.fillRect(u - 1, v - 1, 2, 2); }
  else if (kind === 'music') for (let y = top + 10; y < PAGE_H - 90; y += 92) for (let i = 0; i < 5; i++) line(48, y + i * 11, PAGE_W - 48, y + i * 11, '#7d8797');
  if (first) { x.fillStyle = '#ffffff'; x.strokeStyle = '#9fb6d3'; x.lineWidth = 1; x.fillRect(110.5, 36.5, 595, 74); x.strokeRect(110.5, 36.5, 595, 74); }
}
/** Text broken into lines no wider than `width`, as a text box on the page breaks it. */
export function wrapLines(x, text, width) {
  return text.split('\n').flatMap((para) => {
    const out = []; let now = '';
    for (const word of para.split(/(?<=\s)/)) {
      if (now && x.measureText((now + word).trimEnd()).width > width) { out.push(now); now = ''; }
      now += word; while (x.measureText(now.trimEnd()).width > width && now.length > 1) { let k = now.length - 1; while (k > 1 && x.measureText(now.slice(0, k)).width > width) k--; out.push(now.slice(0, k)); now = now.slice(k); }
    }
    return [...out, now];
  });
}
