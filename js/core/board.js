// What is on a whiteboard, and the small changes that keep two of them the same.
// A board is { pages: [{ id, items }] }. Every change is an op that can be sent
// to another tab, applied there, and undone. No DOM apart from draw().
import { drawStroke, touches, wrapLines } from './ink.js';

export const W = 800, H = 560, MAX_PAGES = 40, MAX_ITEMS = 1500, TEXT = 22;
export const KINDS = ['pen', 'mark', 'line', 'rect', 'fill', 'oval', 'disc', 'text'];
const num = (v) => Number.isFinite(v) && v > -4000 && v < 4000, isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 40;
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
/** The first page has the same name on every board, so that two opened at the same moment still understand each other. */
export const newBoard = () => ({ pages: [{ id: 'first', items: [] }] });
/** Ink is x, y, pressure and so on. Shapes are two corners. Text is its place and width. */
export function isItem(v) {
  if (!v || typeof v !== 'object' || !isId(v.id) || !KINDS.includes(v.k) || !/^#[0-9a-f]{6}$/.test(v.c) || !(v.w >= 1 && v.w <= 40) || !Array.isArray(v.p) || !v.p.every(num)) return false;
  if (v.k === 'pen' || v.k === 'mark') return v.p.length >= 3 && v.p.length <= 9000 && v.p.length % 3 === 0;
  return v.k === 'text' ? v.p.length === 3 && v.p[2] >= 20 && typeof v.t === 'string' && v.t.length > 0 && v.t.length <= 3000 : v.p.length === 4;
}
const isPage = (p) => !!p && typeof p === 'object' && isId(p.id) && Array.isArray(p.items) && p.items.length <= MAX_ITEMS && p.items.every(isItem);
export const isBoard = (b) => !!b && typeof b === 'object' && Array.isArray(b.pages) && b.pages.length > 0 && b.pages.length <= MAX_PAGES && b.pages.every(isPage) && new Set(b.pages.map((p) => p.id)).size === b.pages.length;
export const writeBoard = (b) => JSON.stringify({ whiteboard: 1, pages: b.pages });
export function readBoard(text) { try { const d = JSON.parse(text); return d?.whiteboard === 1 && isBoard(d) ? { pages: d.pages.map(({ id, items }) => ({ id, items })) } : null; } catch { return null; } }

/**
 * Applies one change and returns { board, back }, where `back` undoes it, or null when it changes nothing.
 * { op: 'put', page, items, at } adds items or replaces those with the same ids. { op: 'del', page, ids }.
 * { op: 'page', page, items, at } adds a page. { op: 'unpage', page } takes one away; the last one stays.
 */
export function apply(board, o) {
  if (!o || typeof o !== 'object' || !isId(o.page)) return null;
  const i = board.pages.findIndex((p) => p.id === o.page), page = board.pages[i], swap = (items) => ({ pages: board.pages.map((p, n) => (n === i ? { ...p, items } : p)) });
  if (o.op === 'page') {
    const made = { id: o.page, items: o.items || [] }; if (page || board.pages.length >= MAX_PAGES || !isPage(made)) return null;
    const at = Number.isInteger(o.at) ? Math.max(0, Math.min(board.pages.length, o.at)) : board.pages.length; return { board: { pages: board.pages.toSpliced(at, 0, made) }, back: [{ op: 'unpage', page: o.page }] };
  }
  if (!page) return null;
  if (o.op === 'unpage') return board.pages.length < 2 ? null : { board: { pages: board.pages.toSpliced(i, 1) }, back: [{ op: 'page', page: page.id, items: page.items, at: i }] };
  if (o.op === 'del') {
    const gone = new Set(Array.isArray(o.ids) ? o.ids : []), back = []; page.items.forEach((v, at) => { if (gone.has(v.id)) back.push({ op: 'put', page: page.id, items: [v], at }); });
    return back.length ? { board: swap(page.items.filter((v) => !gone.has(v.id))), back } : null;
  }
  if (o.op !== 'put' || !Array.isArray(o.items) || !o.items.length || !o.items.every(isItem)) return null;
  const items = [...page.items], old = [], added = []; let at = Number.isInteger(o.at) ? o.at : items.length;
  for (const v of o.items) { const n = items.findIndex((x) => x.id === v.id); if (n >= 0) { old.push(items[n]); items[n] = v; } else { added.push(v.id); items.splice(Math.max(0, Math.min(items.length, at++)), 0, v); } }
  if (items.length > MAX_ITEMS) return null;
  return { board: swap(items), back: [...(old.length ? [{ op: 'put', page: page.id, items: old }] : []), ...(added.length ? [{ op: 'del', page: page.id, ids: added }] : [])] };
}

const font = (v) => `${TEXT * v.w}px Arial, "XP Private", sans-serif`;
let ruler; const linesOf = (v, x = (ruler ??= document.createElement('canvas').getContext('2d'))) => { x.font = font(v); return wrapLines(x, v.t, v.p[2]); };
/** The box around an item. `lines` says how many lines text has, where nothing can measure it. */
export function boxOf(v, lines = null) {
  if (v.k === 'text') return { x: v.p[0], y: v.p[1], w: v.p[2], h: (lines ?? linesOf(v).length) * TEXT * v.w * 1.25 };
  const step = v.k === 'pen' || v.k === 'mark' ? 3 : 2; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < v.p.length; i += step) { a = Math.min(a, v.p[i]); c = Math.max(c, v.p[i]); b = Math.min(b, v.p[i + 1]); d = Math.max(d, v.p[i + 1]); }
  const r = v.k === 'fill' || v.k === 'disc' ? 0 : v.w / 2; return { x: a - r, y: b - r, w: c - a + r * 2, h: d - b + r * 2 };
}
const toLine = (x, y, [a, b, c, d]) => { const l = (c - a) ** 2 + (d - b) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0; return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); };
export function hits(v, x, y, r = 6, lines = null) {
  const b = boxOf(v, lines); if (x < b.x - r || y < b.y - r || x > b.x + b.w + r || y > b.y + b.h + r) return false;
  if (v.k === 'pen' || v.k === 'mark') return touches(v, x, y, r); if (v.k === 'line') return toLine(x, y, v.p) <= r + v.w / 2; if (v.k === 'text' || v.k === 'fill') return true;
  if (v.k === 'rect') return !(x > b.x + v.w + r && x < b.x + b.w - v.w - r && y > b.y + v.w + r && y < b.y + b.h - v.w - r);
  const at = Math.hypot((x - b.x - b.w / 2) / Math.max(1, b.w / 2), (y - b.y - b.h / 2) / Math.max(1, b.h / 2)), slack = (r + v.w) / Math.max(8, Math.min(b.w, b.h) / 2); return v.k === 'disc' ? at <= 1 + slack : Math.abs(at - 1) <= slack;
}
/** The item on top at a point. */
export const itemAt = (items, x, y, r) => items.findLast((v) => hits(v, x, y, r)) || null;
export const shifted = (v, dx, dy) => { const step = v.k === 'pen' || v.k === 'mark' ? 3 : 2; return { ...v, p: v.p.map((n, i) => (v.k === 'text' && i === 2 ? n : i % step === 0 ? n + dx : i % step === 1 ? n + dy : n)) }; };
/** How far something can move and still be on the board. */
export function kept(box, dx, dy) { const hold = (at, size, d, max) => Math.max(20 - size - at, Math.min(max - 20 - at, d)); return [hold(box.x, box.w, dx, W), hold(box.y, box.h, dy, H)]; }

export function draw(x, v) {
  const [a, b, c, d] = v.p; x.save(); x.strokeStyle = x.fillStyle = v.c; x.lineWidth = v.w; x.lineJoin = 'miter'; x.lineCap = 'round';
  if (v.k === 'pen' || v.k === 'mark') drawStroke(x, v.k === 'mark' ? { ...v, m: 1 } : v);
  else if (v.k === 'line') { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  else if (v.k === 'rect') x.strokeRect(Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b));
  else if (v.k === 'fill') x.fillRect(Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b));
  else if (v.k === 'text') { x.textBaseline = 'top'; linesOf(v, x).forEach((t, i) => x.fillText(t, a, b + i * TEXT * v.w * 1.25 + 2)); }
  else { x.beginPath(); x.ellipse((a + c) / 2, (b + d) / 2, Math.abs(c - a) / 2, Math.abs(d - b) / 2, 0, 0, Math.PI * 2); if (v.k === 'disc') x.fill(); else x.stroke(); }
  x.restore();
}
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** The page in words, for people who cannot see it. */
export const inWords = (items) => { const text = items.filter((v) => v.k === 'text').map((v) => v.t.replace(/\s+/g, ' ')), n = items.length - text.length; return items.length ? [n ? plural(n, 'drawing') : '', ...text.map((t) => `Text: ${t}`)].filter(Boolean).join('. ') : 'Empty'; };

/**
 * Keeps this board the same as the ones in other tabs and windows of this browser.
 * `on` is told: op (a change), board (what the others have), pointer, lock, and people (how many others).
 */
export class Meeting {
  constructor(on, { board, Channel = globalThis.BroadcastChannel } = {}) {
    this.me = newId(); this.on = on; this.board = board; this.others = new Set(); this.joined = false;
    this.line = new Channel('xp.whiteboard'); this.line.onmessage = (e) => this.#take(e.data); this.send({ op: 'hello' });
    this.wait = setTimeout(() => { this.joined = true; }, 600); // nobody answered: this one is the first
  }
  send(o) { this.line?.postMessage({ from: this.me, ...o }); }
  #met(id) { if (!this.others.has(id)) { this.others.add(id); this.on.people(this.others.size); } }
  #take(m) {
    if (!m || typeof m !== 'object' || !isId(m.from) || m.from === this.me || (m.to && m.to !== this.me)) return;
    if (m.op === 'bye') { if (this.others.delete(m.from)) { this.on.people(this.others.size); this.on.pointer(m.from, null); } return; }
    this.#met(m.from);
    if (m.op === 'hello') this.send({ op: 'here', to: m.from, ...(this.joined ? this.board() : {}) });
    else if (m.op === 'here') { if (!this.joined && isBoard({ pages: m.pages })) { this.joined = true; clearTimeout(this.wait); this.on.board({ pages: m.pages }, m.lock === true ? m.locker || m.from : null); } }
    else if (m.op === 'point') this.on.pointer(m.from, isId(m.page) && num(m.x) && num(m.y) ? { page: m.page, x: m.x, y: m.y } : null);
    else if (m.op === 'lock') this.on.lock(m.lock === true ? m.from : null);
    else if (this.joined) this.on.op(m);
  }
  end() { if (!this.line) return; clearTimeout(this.wait); this.send({ op: 'bye' }); this.line.close(); this.line = null; }
}
