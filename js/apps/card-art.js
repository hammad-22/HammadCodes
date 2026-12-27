// The deck every card game shares.
import { h, svg } from '../core/util.js';
import { settings } from '../core/settings.js';
import { isRed } from '../core/klondike.js';

const NAMES = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
export const RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const PIP = [
  'M0-10C5-4 9-1 9 4A4.500 4.500 0 0 1 1.300 6.500Q1.500 9 4 11H-4Q-1.500 9-1.300 6.500A4.500 4.500 0 0 1-9 4C-9-1-5-4 0-10z',
  'M0 10C-6 5-10 1-10-4A5 5 0 0 1 0-6 5 5 0 0 1 10-4C10 1 6 5 0 10z',
  'M-1.200 4.500A4.700 4.700 0 1 1-5-3.500 4.700 4.700 0 1 1 5-3.500 4.700 4.700 0 1 1 1.200 4.500Q1.500 8.500 4 11H-4Q-1.500 8.500-1.200 4.500z',
  'M0-11L8 0 0 11-8 0z',
];
export const INK = ['#1a2233', '#cf2a17', '#1a2233', '#cf2a17'];
const SPOTS = { 1: [[0, 0]], 2: [[0, -2], [0, 2]], 3: [[0, -2], [0, 0], [0, 2]], 4: [[-1, -2], [1, -2], [-1, 2], [1, 2]], 5: [[-1, -2], [1, -2], [0, 0], [-1, 2], [1, 2]], 6: [[-1, -2], [1, -2], [-1, 0], [1, 0], [-1, 2], [1, 2]], 7: [[-1, -2], [1, -2], [0, -1], [-1, 0], [1, 0], [-1, 2], [1, 2]], 8: [[-1, -2], [1, -2], [0, -1], [-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]], 9: [[-1, -2], [1, -2], [-1, -.7], [1, -.7], [0, 0], [-1, .7], [1, .7], [-1, 2], [1, 2]], 10: [[-1, -2], [1, -2], [0, -1.350], [-1, -.7], [1, -.7], [-1, .7], [1, .7], [0, 1.350], [-1, 2], [1, 2]] };
const pip = (s, x, y, k, flip) => `<path d="${PIP[s]}" transform="translate(${x} ${y}) scale(${k})${flip ? ' rotate(180)' : ''}" fill="${INK[s]}"/>`;
// Court cards are photographers: the apprentice, the artist and the master, each with their tool.
const COURT = {
  11: (c) => `<path d="M30 50h40v22H30z" fill="url(#g-dark)"/><circle cx="50" cy="61" r="8.500" fill="url(#g-sky)" stroke="#fff" stroke-width="2"/><path d="M42 50l3-5h10l3 5z" fill="${c}"/><circle cx="50" cy="33" r="9" fill="#f3c79a" stroke="#7a4a1e"/><path d="M40 31q1-11 10-11t10 11q-10-5-20 0z" fill="${c}"/><path d="M58 29h8" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
  12: (c) => `<path d="M27 74q3-22 23-22t23 22z" fill="${c}"/><circle cx="50" cy="36" r="10" fill="#f3c79a" stroke="#7a4a1e"/><path d="M38 44q-3-20 12-21 15 1 12 21-4-3-5-10-8-1-12-5-1 10-7 15z" fill="#5b2f12"/><path d="M41 21l4 4 5-7 5 7 4-4-1 7H42z" fill="url(#g-amber)" stroke="#a8650a"/><path d="M44 52l6 9 6-9" fill="#fff" stroke="#fff"/><circle cx="50" cy="64" r="2.500" fill="url(#g-amber)"/>`,
  13: (c) => `<path d="M24 74q2-24 26-24t26 24z" fill="${c}"/><path d="M45 51h10v23H45z" fill="url(#g-amber)"/><circle cx="50" cy="35" r="10" fill="#f3c79a" stroke="#7a4a1e"/><path d="M40 37q0 14 10 15 10-1 10-15-4 5-10 4-6 1-10-4z" fill="#d9dde6" stroke="#8a93a6"/><path d="M37 27V14l7 6 6-9 6 9 7-6v13z" fill="url(#g-amber)" stroke="#a8650a"/>`,
};
function faceArt(c) {
  const col = INK[c.s], half = (flip) => `<g${flip ? ' transform="rotate(180 50 70)"' : ''}><text x="11" y="23" text-anchor="middle" font-size="${c.r === 10 ? 17 : 21}" font-weight="700" letter-spacing="${c.r === 10 ? -2 : 0}" fill="${col}">${RANK[c.r - 1]}</text>${pip(c.s, 11, 34, 0.72)}</g>`;
  let mid;
  if (c.r > 10) mid = `<rect x="22" y="14" width="56" height="112" rx="3" fill="${isRed(c) ? '#fff3ec' : '#eef3fc'}" stroke="${col}" stroke-opacity=".45"/>${[0, 180].map((a) => `<g transform="rotate(${a} 50 70)"><svg width="100" height="70" viewBox="0 0 100 70">${COURT[c.r](col)}${pip(c.s, 30, 25, 0.6)}</svg></g>`).join('')}<path d="M22 70h56" stroke="${col}" stroke-width="1.500"/>`;
  else if (c.r === 1) mid = `<circle cx="50" cy="70" r="27" fill="none" stroke="${col}" stroke-opacity=".25" stroke-width="2"/>${pip(c.s, 50, 70, 1.900)}`;
  else mid = SPOTS[c.r].map(([x, y]) => pip(c.s, 50 + x * 17, 70 + y * 22, 0.98, y > 0)).join('');
  return `<svg viewBox="0 0 100 140" aria-hidden="true" font-family="Georgia, serif">${mid}${half(false)}${half(true)}</svg>`;
}
const APERTURE = '<svg viewBox="0 0 100 140" aria-hidden="true" preserveAspectRatio="none"><rect x="5" y="5" width="90" height="130" rx="5" fill="url(#g-orange)"/><rect x="5" y="5" width="90" height="130" rx="5" fill="none" stroke="#7b3506" stroke-width="1.500"/><g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.500"><circle cx="50" cy="70" r="13"/><circle cx="50" cy="70" r="25"/><circle cx="50" cy="70" r="38"/></g><g fill="#7b3506" fill-opacity=".6">' + Array.from({ length: 10 }, (_, i) => `<rect x="9" y="${11 + i * 12.200}" width="6" height="7" rx="1.500"/><rect x="85" y="${11 + i * 12.200}" width="6" height="7" rx="1.500"/>`).join('') + '</g><circle cx="50" cy="70" r="6" fill="url(#g-sun)"/></svg>';
/** Card backs, all drawn for this site: [id, name, picture]. */
const plate = (fill, line, art) => `<svg viewBox="0 0 100 140" aria-hidden="true" preserveAspectRatio="none"><rect x="5" y="5" width="90" height="130" rx="5" fill="${fill}"/>${art}<rect x="5" y="5" width="90" height="130" rx="5" fill="none" stroke="${line}" stroke-width="1.500"/></svg>`;
const each = (cols, rows, fn) => Array.from({ length: cols * rows }, (_, i) => fn(i % cols, Math.floor(i / cols))).join('');
const weave = (fill, line) => plate(fill, line, `<path d="${each(6, 9, (x, y) => `M${12.500 + x * 15} ${10 + y * 15}l5 5-5 5-5-5z`)}" fill="#fff" fill-opacity=".85"/><path d="${each(5, 8, (x, y) => `M${20 + x * 15} ${18 + y * 15}l4.500 4.500-4.500 4.500-4.500-4.500z`)}" fill="${line}" fill-opacity=".55"/>`);
export const BACKS = [
  ['aperture', 'Aperture', APERTURE],
  ['weaveblue', 'Blue weave', weave('#2f6bd0', '#12327a')],
  ['weavered', 'Red weave', weave('#c93a2a', '#6d120a')],
  ['leaves', 'Leaves', plate('#2f8a3c', '#0f4a1b', each(4, 6, (x, y) => `<g transform="translate(${17.500 + x * 21.500} ${17 + y * 21}) rotate(${(x + y) % 2 ? 45 : -45})"><path d="M0-9Q7-2 0 9-7-2 0-9z" fill="#a9dd7a"/><path d="M0-6V11" stroke="#1d5f28" stroke-width="1.200"/></g>`))],
  ['blossom', 'Blossom', plate('#2b2350', '#120c2b', each(3, 4, (x, y) => `<g transform="translate(${21 + x * 29} ${22 + y * 32})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-7" rx="4.500" ry="6.500" transform="rotate(${a})" fill="${(x + y) % 2 ? '#ff9ec4' : '#ffd2e3'}"/>`).join('')}<circle r="3.200" fill="#ffd23f"/></g>`))],
  ['fish', 'Fish', plate('#1d86b8', '#0b3f63', each(3, 6, (x, y) => `<g transform="translate(${22 + x * 28} ${18 + y * 21}) scale(${y % 2 ? -1 : 1} 1)"><path d="M-10 0Q-2-8 7 0-2 8-10 0zM6 0l6-5v10z" fill="${y % 2 ? '#ffb347' : '#ffe08a'}"/><circle cx="-5" cy="-1.200" r="1.100" fill="#10324a"/></g>`))],
  ['shell', 'Shells', plate('#e9c9a2', '#8c5a2b', `<g fill="#f8e8cf" stroke="#b27b45" stroke-width="1.200">${each(4, 6, (x, y) => `<path d="M${17 + x * 22 - (y % 2 ? 4 : 0)} ${26 + y * 20}l-9-9a10 10 0 0 1 18 0zM${17 + x * 22 - (y % 2 ? 4 : 0)} ${26 + y * 20}v-14m0 14l-4.500-12.500m4.500 12.500l4.500-12.500"/>`)}</g>`)],
  ['robot', 'Robot', plate('#8fa3bd', '#2f3e55', '<path d="M50 22v12" stroke="#2f3e55" stroke-width="3"/><circle class="back-lamp" cx="50" cy="20" r="5" fill="#ff5a3c"/><g fill="#d9e2ee" stroke="#2f3e55" stroke-width="2"><rect x="29" y="33" width="42" height="30" rx="5"/><rect x="24" y="69" width="52" height="40" rx="5"/><path d="M33 109h11v17H33zM56 109h11v17H56zM13 72h8v28h-8zM79 72h8v28h-8z"/></g><circle cx="41" cy="46" r="5" fill="#1c6fd6"/><circle cx="59" cy="46" r="5" fill="#1c6fd6"/><path d="M41 57h18" stroke="#2f3e55" stroke-width="2.500"/><g class="back-lamp late"><circle cx="36" cy="80" r="3.500" fill="#4cc04c"/><circle cx="64" cy="80" r="3.500" fill="#ffc52e"/></g><path d="M34 99l7-8 6 5 8-9 11 7" fill="none" stroke="#c8371f" stroke-width="2"/>')],
  ['castle', 'Castle at night', plate('#26305e', '#0c1130', '<circle cx="72" cy="30" r="11" fill="#fff3c4"/><path d="M5 116q24-18 45-14t45 6v22a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5z" fill="#101735"/><path d="M24 112V66h5v5h5v-5h5v5h5v13h12V56h5v5h5v-5h5v5h5v51z" fill="#454f7e" stroke="#0c1130" stroke-width="1.500"/><path d="M31 80h5v8h-5zM63 70h6v9h-6z" fill="#ffd23f"/><path d="M47 112v-9a5 5 0 0 1 10 0v9z" fill="#0c1130"/><g class="back-bats" fill="#0c1130"><path d="M26 34q4-4 6 0 2-4 6 0-4 0-6 4-2-4-6-4zM44 48q3-3 5 0 2-3 5 0-3 0-5 3-2-3-5-3zM18 52q3-3 5 0 2-3 5 0-3 0-5 3-2-3-5-3z"/></g>')],
  ['beach', 'Palm beach', plate('#7fd0f2', '#1c5f86', '<circle cx="28" cy="30" r="11" fill="#ffd23f"/><path d="M5 84h90v24H5z" fill="#2a93c9"/><path d="M5 106q40-14 90 0v24a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5z" fill="#f3dda3"/><path d="M58 112q6-30-1-58" fill="none" stroke="#8a5a2c" stroke-width="5"/><path d="M57 54q-22-10-30 8 14-9 30-8zM57 54q22-10 30 8-14-9-30-8zM57 54q-14-20-27-13 14 1 27 13zM57 54q12-20 26-14-15 2-26 14zM57 54q-12 6-10 22 2-13 10-22zM57 54q12 6 10 22-2-13-10-22z" fill="#2f9a43" stroke="#17602a" stroke-width=".8"/>')],
  ['moon', 'Moon and stars', plate('#3a2a7c', '#170d40', `<path d="M58 40a32 32 0 1 0 14 48A27 27 0 1 1 58 40z" fill="#ffe08a"/><path d="${[[22, 24], [78, 28], [80, 66], [20, 112], [54, 120], [82, 112], [48, 20]].map(([x, y]) => `M${x} ${y - 5}l1.500 3.500 3.500 1.500-3.500 1.500-1.500 3.500-1.500-3.500-3.500-1.500 3.500-1.500z`).join('')}" fill="#fff"/>`)],
  ['film', 'Film strip', plate('#1b1e26', '#000', `<path d="${each(1, 12, (x, y) => `M10 ${10 + y * 10.400}h7v6h-7zM83 ${10 + y * 10.400}h7v6h-7z`)}" fill="#e8e4d6"/>${each(1, 4, (x, y) => `<rect x="22" y="${10 + y * 31}" width="56" height="27" rx="2" fill="url(#g-${['sky', 'orange', 'green', 'amber'][y]})"/>`)}`)],
];
const backArt = () => (BACKS.find((b) => b[0] === settings.get('cardBack')) || BACKS[0])[2];
/** Turns every card on the screen over to the back chosen now. */
export const newBacks = () => document.querySelectorAll('.card-back').forEach((e) => e.replaceChildren(svg(backArt())));
export const cardName = (c) => `${NAMES[c.r - 1]} of ${SUITS[c.s]}`;
/** A card as an element: it shows its face while it has the class "up". */
export function cardEl(c) { const e = h('div', { class: 'card' }, h('div', { class: 'card-face' }, svg(faceArt(c))), h('div', { class: 'card-back' }, svg(backArt()))); e._id = c.id; return e; }
/** The king who sits between FreeCell's cells and watches the pointer. He is drawn looking right. */
export const watcher = () => svg('<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M3 46q1-13 16-13t17 13z" fill="#a8261a"/><path d="M15 34h9v12h-9z" fill="url(#g-amber)"/><path d="M9 21q0-11 11-11t11 10l3 5-3 1q0 8-11 8T9 25z" fill="#f3c79a" stroke="#7a4a1e"/><path d="M9 23q2 4 6 5 3 1 6-1 4-2 10-1 0 13-11 13T9 27z" fill="#d9dde6" stroke="#8a93a6"/><path class="king-mouth" d="M22 31h7" stroke="#8f3b2a" stroke-width="1.600" stroke-linecap="round" fill="none"/><path class="king-smile" d="M18 30q6 6 12 0-6 2-12 0z" fill="#fff" stroke="#8f3b2a"/><circle cx="26" cy="20" r="1.700" fill="#1a2233"/><circle cx="19" cy="20" r="1.700" fill="#1a2233"/><path d="M16 16q3-2 5 0M24 16q3-2 5 0" fill="none" stroke="#8a93a6" stroke-width="1.500"/><path d="M8 14V3l6 5 6-7 6 7 6-5v11q-12-3-24 0z" fill="url(#g-amber)" stroke="#a8650a"/><circle cx="20" cy="9" r="1.800" fill="#cf2a17"/></svg>');
