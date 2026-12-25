// The deck every card game shares.
import { h, svg } from '../core/util.js';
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
const BACK = '<svg viewBox="0 0 100 140" aria-hidden="true" preserveAspectRatio="none"><rect x="5" y="5" width="90" height="130" rx="5" fill="url(#g-orange)"/><rect x="5" y="5" width="90" height="130" rx="5" fill="none" stroke="#7b3506" stroke-width="1.500"/><g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.500"><circle cx="50" cy="70" r="13"/><circle cx="50" cy="70" r="25"/><circle cx="50" cy="70" r="38"/></g><g fill="#7b3506" fill-opacity=".6">' + Array.from({ length: 10 }, (_, i) => `<rect x="9" y="${11 + i * 12.200}" width="6" height="7" rx="1.500"/><rect x="85" y="${11 + i * 12.200}" width="6" height="7" rx="1.500"/>`).join('') + '</g><circle cx="50" cy="70" r="6" fill="url(#g-sun)"/></svg>';
export const cardName = (c) => `${NAMES[c.r - 1]} of ${SUITS[c.s]}`;
/** A card as an element: it shows its face while it has the class "up". */
export function cardEl(c) { const e = h('div', { class: 'card' }, h('div', { class: 'card-face' }, svg(faceArt(c))), h('div', { class: 'card-back' }, svg(BACK))); e._id = c.id; return e; }
