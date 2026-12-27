// Draws the labels of a CD case as SVG text: the front cover, the back card and
// the disc. Sizes are in points, 72 to the inch, as they come out on paper.
export const KINDS = { front: { name: 'Front cover', w: 342, h: 342 }, back: { name: 'Back card', w: 428, h: 333 }, disc: { name: 'Disc label', w: 333, h: 333 } };
export const PALETTES = { sunset: ['#ff8a3d', '#c02942', '#2b0f2e', '#ffffff'], ocean: ['#5fd0e8', '#1a6fc4', '#0b1f4d', '#ffffff'], meadow: ['#c7e46a', '#4a9c2d', '#143d1a', '#ffffff'], steel: ['#e8ecf4', '#8d9ab5', '#2b3345', '#ffffff'], paper: ['#fff8e3', '#f0dba8', '#8a5a1e', '#2a1a08'], ink: ['#4b4f5c', '#23252e', '#0c0d12', '#ffd23a'] };
export const DESIGNS = { sunburst: 'Sunburst', rings: 'Rings', waves: 'Waves', stripes: 'Stripes', blocks: 'Blocks', plain: 'Plain', picture: 'My picture' };
export const MAX_TRACKS = 30, SPINE = 18;
const text = (v, max) => typeof v === 'string' && v.length <= max;
export const isLabel = (d) => !!d && typeof d === 'object' && text(d.title, 80) && text(d.artist, 80) && Array.isArray(d.tracks) && d.tracks.length <= MAX_TRACKS && d.tracks.every((t) => text(t, 90)) && Object.hasOwn(DESIGNS, d.design) && Object.hasOwn(PALETTES, d.colors) && ['Tahoma', 'Georgia', 'Impact', 'Courier New'].includes(d.font) && (d.picture === '' || (typeof d.picture === 'string' && d.picture.startsWith('data:image/') && d.picture.length < 1_500_000));

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const r1 = (n) => Math.round(n * 10) / 10;
/** The largest size at which a line should fit, by a cautious guess of how wide letters are. */
export const fitSize = (s, width, most, least = 6) => Math.max(least, Math.min(most, Math.floor((width / (Math.max(1, [...s].length) * 0.6)) * 2) / 2));
/** Cuts a line that would not fit even at that size. */
const cut = (s, width, size) => { const n = Math.floor(width / (size * 0.56)); return [...s].length > n ? `${[...s].slice(0, Math.max(1, n - 1)).join('')}\u2026` : s; };
const line = (s, x, y, size, width, { fill, anchor = 'start', weight = 400, font } = {}) => (s ? `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" font-family="${esc(font)}, sans-serif">${esc(cut(s, width, size))}</text>` : '');

const ART = {
  plain: (w, h, [a]) => `<rect width="${w}" height="${h}" fill="${a}" opacity=".25"/>`,
  sunburst: (w, h, [a]) => { const x = w * 0.72, y = h * 0.62, R = w * 1.4; return `<g fill="${a}" opacity=".55">${Array.from({ length: 14 }, (_, i) => { const t = i * Math.PI / 7, u = t + Math.PI / 14; return `<path d="M${r1(x)} ${r1(y)}L${r1(x + Math.cos(t) * R)} ${r1(y + Math.sin(t) * R)}L${r1(x + Math.cos(u) * R)} ${r1(y + Math.sin(u) * R)}z"/>`; }).join('')}</g><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(w * 0.17)}" fill="${a}"/>`; },
  rings: (w, h, [a, , c]) => `<g fill="none" stroke-width="${r1(w * 0.035)}">${Array.from({ length: 9 }, (_, i) => `<circle cx="${r1(w * 0.3)}" cy="${r1(h * 0.68)}" r="${r1(w * (0.06 + i * 0.085))}" stroke="${i % 3 ? a : c}" opacity="${r1(0.9 - i * 0.08)}"/>`).join('')}</g>`,
  waves: (w, h, [a, , c]) => Array.from({ length: 5 }, (_, i) => { const y = h * (0.42 + i * 0.13), k = h * 0.09; return `<path d="M0 ${r1(y)}C${r1(w * 0.25)} ${r1(y - k * 1.6)} ${r1(w * 0.4)} ${r1(y + k * 1.4)} ${r1(w * 0.62)} ${r1(y)}S${r1(w * 0.9)} ${r1(y - k)} ${w} ${r1(y + k * 0.4)}V${h}H0z" fill="${i % 2 ? c : a}" opacity="${r1(0.3 + i * 0.08)}"/>`; }).join(''),
  stripes: (w, h, [a, , c]) => `<g transform="rotate(-28 ${r1(w / 2)} ${r1(h / 2)})">${Array.from({ length: 12 }, (_, i) => `<rect x="${r1(-w * 0.3)}" y="${r1(h * (i * 0.13 - 0.3))}" width="${r1(w * 1.6)}" height="${r1(h * (0.02 + (i % 4) * 0.018))}" fill="${i % 3 ? a : c}" opacity=".6"/>`).join('')}</g>`,
  blocks: (w, h, [a, b, c]) => Array.from({ length: 36 }, (_, i) => { const k = (i * 29 + 7) % 11; return `<rect x="${r1((i % 6) * w / 6)}" y="${r1(Math.floor(i / 6) * h / 6)}" width="${r1(w / 6 + 0.5)}" height="${r1(h / 6 + 0.5)}" fill="${[a, b, c][k % 3]}" opacity="${r1(0.25 + (k % 5) * 0.12)}"/>`; }).join(''),
};
function ground(d, w, h, id) {
  const p = PALETTES[d.colors];
  if (d.design === 'picture' && d.picture) return `<image href="${esc(d.picture)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
  return `<linearGradient id="${id}" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${p[1]}"/><stop offset="1" stop-color="${p[2]}"/></linearGradient><rect width="${w}" height="${h}" fill="url(#${id})"/>${(ART[d.design] || ART.plain)(w, h, p)}`;
}
const band = (x, y, w, h, p) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${p[3] === '#ffffff' || p[3] === '#ffd23a' ? '#000' : '#fff'}" opacity=".45"/>`;

/** One label as a whole <svg>. `id` keeps the names inside apart when several are on a page. */
export function drawLabel(kind, d, id = 'cd') {
  const { w, h, name } = KINDS[kind], p = PALETTES[d.colors], ink = { fill: p[3], font: d.font }, bold = { ...ink, weight: 700 }; let inside = `<clipPath id="${id}-e"><rect width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id}-e)">${ground(d, w, h, `${id}-g`)}</g>`;
  if (kind === 'front') { const size = fitSize(d.title, w - 40, 38, 11); inside += band(0, 26, w, size + 40, p) + line(d.title, 20, 30 + size, size, w - 34, bold) + line(d.artist, 20, 50 + size, fitSize(d.artist, w - 40, 15, 8), w - 40, ink); }
  if (kind === 'back') {
    const L = SPINE + 14, room = w - SPINE * 2 - 28, two = d.tracks.length > 14, per = two ? Math.ceil(d.tracks.length / 2) : d.tracks.length, step = Math.min(18, (h - 86) / Math.max(1, per)), size = Math.min(11, step * 0.68), wide = two ? room / 2 - 8 : room, head = fitSize(d.title, room, 20, 9);
    inside += band(SPINE, 0, w - SPINE * 2, h, p) + line(d.title, L, 34, head, room, bold) + line(d.artist, L, 50, fitSize(d.artist, room, 11, 7), room, ink) + d.tracks.map((t, i) => line(`${i + 1}. ${t}`, L + (i >= per ? room / 2 + 8 : 0), 74 + (i % per) * step, r1(size), wide, ink)).join('');
    const back = [d.title, d.artist].filter(Boolean).join('  /  '), s = fitSize(back, h - 30, 10, 6);
    for (const [x, turn] of [[0, -90], [w - SPINE, 90]]) inside += `<g><rect x="${x}" width="${SPINE}" height="${h}" fill="${p[2]}"/><g transform="translate(${x + SPINE / 2} ${h / 2}) rotate(${turn})">${line(back, 0, s * 0.36, s, h - 20, { ...bold, fill: '#ffffff', anchor: 'middle' })}</g></g><path d="M${x ? x : SPINE} 0V${h}" stroke="#fff" stroke-width=".5" stroke-dasharray="4 3" opacity=".7"/>`;
  }
  if (kind === 'disc') {
    const c = w / 2, size = fitSize(d.title, 200, 24, 8), few = d.tracks.slice(0, 9), step = 10.5;
    inside = `<clipPath id="${id}-c"><path clip-rule="evenodd" d="M${c} 0a${c} ${c} 0 1 1 0 ${h}a${c} ${c} 0 1 1 0 ${-h}zM${c} ${c - 54}a54 54 0 1 0 0 108a54 54 0 1 0 0 -108z"/></clipPath><g clip-path="url(#${id}-c)">${inside}${band(0, 44, w, 58, p)}${line(d.title, c, 74, size, 214, { ...bold, anchor: 'middle' })}${line(d.artist, c, 91, fitSize(d.artist, 210, 11, 7), 220, { ...ink, anchor: 'middle' })}${few.length ? band(0, c + 62, w, few.length * step + 9, p) : ''}${few.map((t, i) => line(`${i + 1}. ${t}`, c, c + 73 + i * step, 7.5, 2 * Math.sqrt(Math.max(0, c * c - (66 + i * step) ** 2)) - 26, { ...ink, anchor: 'middle' })).join('')}</g><circle cx="${c}" cy="${c}" r="${c - 0.4}" fill="none" stroke="#555" stroke-width=".6"/><circle cx="${c}" cy="${c}" r="54" fill="none" stroke="#555" stroke-width=".6"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}pt" height="${h}pt" role="img" aria-label="${esc(`${name}: ${d.title || 'no title'}`)}">${inside}</svg>`;
}
