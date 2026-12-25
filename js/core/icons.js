// Icon set. All artwork is original and drawn on a 48 x 48 grid.
// Each icon is a function of `d` (true when there is room for detail), so the
// 16px version drops fine lines instead of blurring them.
import { svg } from './util.js';

const GRADS = {
  blue: ['#8fc4ff', '#2f7de1', '#0f4aa8'], sky: ['#e2f3ff', '#8accf8', '#3b93dc'], green: ['#c3ee86', '#5db52f', '#2b7a17'],
  red: ['#ffb09a', '#e8452c', '#a51d10'], amber: ['#fff0a3', '#fcc22d', '#dd8500'], orange: ['#ffd29a', '#f98a24', '#c9530a'],
  steel: ['#ffffff', '#c9d3e2', '#8593ab'], dark: ['#76839c', '#3a4459', '#1a2030'], paper: ['#ffffff', '#f7faff', '#d8e2f2'],
  folder: ['#fff3b8', '#fbd463', '#e2a22a'], folderback: ['#f8d977', '#dfa630', '#b97b14'], purple: ['#dcc6ff', '#8f64d8', '#54309c'],
  teal: ['#b6f3ea', '#36b3a4', '#147167'], beige: ['#fffdf4', '#ebe5cf', '#bfb594'], pink: ['#ffd9e4', '#ee7da0', '#b33a64'],
  fr: ['#ff9a6b', '#ee4a1f', '#c4300d'], fg: ['#b6e36a', '#6cb927', '#3f8a10'], fb: ['#8fc0ff', '#3b82e6', '#1c55b8'], fy: ['#ffe680', '#fdc021', '#ee9a05'],
  lamp: ['#ffd0c2', '#ff5136', '#9c0f08'],
};

export function installIconDefs() {
  if (document.getElementById('icon-defs')) return;
  const stops = ([a, b, c]) => `<stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/>`;
  document.body.prepend(svg(`<svg id="icon-defs" width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
    ${Object.entries(GRADS).map(([k, v]) => `<linearGradient id="g-${k}" x1=".15" y1="0" x2=".7" y2="1">${stops(v)}</linearGradient>`).join('')}
    <radialGradient id="g-globe" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="#e6f7ff"/><stop offset=".45" stop-color="#4ea6ee"/><stop offset="1" stop-color="#0d3f96"/></radialGradient>
    <radialGradient id="g-ball" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#cdd6e4"/><stop offset="1" stop-color="#4d5a72"/></radialGradient>
    <radialGradient id="g-sun" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fffbd0"/><stop offset=".5" stop-color="#ffd23c"/><stop offset="1" stop-color="#f08a00"/></radialGradient>
  </defs></svg>`));
}

const F = (g) => `fill="url(#g-${g})"`;
const S = (c, w = 1.6) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const gloss = (p) => `<path d="${p}" fill="#fff" opacity=".45"/>`;

const page = (inner = '', d = true) => `
  <path d="M10 5.5 31 3l9 8.6V42a2 2 0 0 1-1.8 2L12 46a2 2 0 0 1-2-2z" ${F('paper')} ${S('#6c83ab')}/>
  <path d="M31 3l.6 7.4a1.6 1.6 0 0 0 1.7 1.5L40 11.6z" ${F('sky')} ${S('#6c83ab', 1.3)}/>${inner}`;
const lines = (d, y0 = 19, n = 5, c = '#8ba0c4') => Array.from({ length: d ? n : 3 }, (_, i) => {
  const y = y0 + i * (d ? 5 : 8);
  return `<path d="M15 ${y + .6}l${i === n - 1 ? 12 : 20}-1.2" ${S(c, d ? 1.8 : 3.4)} fill="none"/>`;
}).join('');
const folderBase = `
  <path d="M5 13.5A2.5 2.5 0 0 1 7.4 11l11-.8a3 3 0 0 1 2.4 1l2.8 3 15.6-.8a2.5 2.5 0 0 1 2.6 2.5V37L7 40z" ${F('folderback')} ${S('#8d5f0c')}/>`;
const folderFront = `
  <path d="M3.6 22.4A2.6 2.6 0 0 1 6 19.6l37-2.4a2.4 2.4 0 0 1 2.5 2.8l-3 19.6a3 3 0 0 1-2.7 2.5L9 44.2a2.6 2.6 0 0 1-2.7-2.1z" ${F('folder')} ${S('#96680f')}/>
  <path d="M5.8 21.8l37.4-2.4" ${S('#fffbe0', 1.6)} fill="none" opacity=".9"/>`;
const folder = (badge = '') => folderBase + folderFront + badge;
const monitor = (screen) => `
  <path d="M17 36h14l2.5 6.5h-19z" ${F('steel')} ${S('#5a6985')}/><path d="M11 42.5h26a1.6 1.6 0 0 1 0 3.2H11a1.6 1.6 0 0 1 0-3.2z" ${F('beige')} ${S('#7a7355', 1.3)}/>
  <rect x="4" y="4" width="40" height="33" rx="3.6" ${F('beige')} ${S('#7a7355')}/><rect x="8" y="8" width="32" height="24" rx="1.6" fill="#14305e"/>${screen}`;
const badgeCircle = (g, stroke, mark) => `<circle cx="24" cy="24" r="20" ${F(g)} ${S(stroke, 2)}/><path d="M8.5 19A16.5 16.5 0 0 1 39.5 19 28 28 0 0 1 8.5 19z" fill="#fff" opacity=".38"/>${mark}`;
const speaker = `<path d="M6 18h8l11-9.5v31L14 30H6a1.8 1.8 0 0 1-1.8-1.8v-8.4A1.8 1.8 0 0 1 6 18z" ${F('steel')} ${S('#46536d', 2)}/>`;

const ART = {
  // The Windows XP flag.
  logo: () => `<g transform="translate(1.600 -3.400) scale(1.130)"><path d="M9.6 10.2c4.4-1.9 8.6-2.200 13 .8l-3.500 12.300c-4.400-3-8.700-2.700-13-.8z" fill="url(#g-fr)"/><path d="M24.500 12c4.400 2.900 8.600 2.700 13 .8l-3.600 12.300c-4.400 1.900-8.600 2.200-13-.8z" fill="url(#g-fg)"/><path d="M5.600 24.400c4.300-1.900 8.600-2.200 13 .8l-3.500 12.300c-4.400-3-8.700-2.700-13-.8z" fill="url(#g-fb)"/><path d="M20.500 26.300c4.400 3 8.700 2.700 13 .8l-3.500 12.200c-4.400 1.900-8.700 2.200-13-.8z" fill="url(#g-fy)"/></g>`,

  computer: (d) => monitor(`<path d="M8 32V24q9-8 18-3t14-1v10.4a1.6 1.6 0 0 1-1.6 1.6z" ${F('green')}/><path d="M8 9.6A1.6 1.6 0 0 1 9.6 8h28.8A1.6 1.6 0 0 1 40 9.6V20q-5 4-14 1T8 24z" ${F('sky')}/>${d ? '<circle cx="33" cy="13" r="2.6" fill="url(#g-sun)"/><circle cx="39" cy="34.6" r="1" fill="#4fbf2a"/>' : ''}`),
  display: () => monitor(`<rect x="8" y="8" width="11" height="12" ${F('amber')}/><rect x="19" y="8" width="21" height="12" ${F('sky')}/><rect x="8" y="20" width="18" height="12" ${F('green')}/><rect x="26" y="20" width="14" height="12" ${F('pink')}/>`),
  taskmgr: (d) => monitor(`<path d="M9 26l5-1 3-9 4 13 4-17 4 14 3-5 7 1" fill="none" ${S('#7dff5a', d ? 2 : 3.6)}/>`),
  about: () => `<path d="M7 43c0-10 7-15 17-15s17 5 17 15a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z" ${F('blue')} ${S('#0b3a86')}/><path d="M18 29l6 7 6-7z" fill="#fff"/><circle cx="24" cy="16.5" r="11" ${F('amber')} ${S('#a8650a')}/><path d="M13 15C12 5 21 3 26 4.500S36 9 35 16c-3-1-5-3-6-5-4 3-10 4-16 4z" ${F('dark')} ${S('#151a27', 1.2)}/>`,
  resume: (d) => page(`<circle cx="18.500" cy="17" r="4" ${F('blue')}/><path d="M25 15l9-.6" ${S('#5b77a8', 2)}/>${lines(d, 27, 3)}<path d="M30 33l3.500-1 3.500 1-.5 11-3-2.600L30.500 44z" ${F('red')} ${S('#8f1a0f', 1.2)}/><circle cx="33.500" cy="32" r="5" ${F('amber')} ${S('#a8650a', 1.200)}/>`),
  projects: () => folder(`<path d="M25 24l14-1-.9 13.500-14 1.100z" ${F('blue')} ${S('#0b3a86', 1.300)}/><path d="M28 33l3-5 2.500 3.200 2-2 1.300 3.400z" fill="#fff"/>`),
  contact: () => `<path d="M8 6l28-2a2 2 0 0 1 2.200 2l1.600 34a2 2 0 0 1-2 2.200L11 45a2 2 0 0 1-2.200-2L6 8a2 2 0 0 1 2-2z" ${F('teal')} ${S('#0d5850')}/><path d="M38.500 10l4 .6v6.500l-3.700.2zM39 20l4 .6v6.500l-3.700.2zM39.500 30l4 .6v6.500l-3.700.2z" ${F('amber')} ${S('#a8650a', 1)}/><circle cx="23" cy="18" r="5.500" fill="#fff"/><path d="M13.500 34c0-7 4-9.500 9.800-9.900s10 2 10.300 8.700z" fill="#fff"/>`,
  mail: () => `<path d="M4 14l38-4 2 24.500L7 39z" ${F('paper')} ${S('#5f78a3', 1.8)}/><path d="M4 14l20.500 13L42 10" ${F('sky')} ${S('#5f78a3', 1.800)}/>`,
  people: () => `<circle cx="33" cy="17" r="7" ${F('orange')} ${S('#94420a', 1.300)}/><path d="M23 40c0-10 4-14 10-14s11 4 11 14z" ${F('green')} ${S('#256a13', 1.400)}/><circle cx="17" cy="15" r="8.500" ${F('amber')} ${S('#a8650a', 1.400)}/><path d="M3.500 43c0-12 6-16.500 13.500-16.500S30.500 31 30.500 43z" ${F('blue')} ${S('#0b3a86')}/>`,
  code: (d) => `<rect x="4" y="7" width="40" height="34" rx="4" ${F('dark')} ${S('#10141f')}/>${d ? '<path d="M4.800 14.500h38.400" stroke="#8c99b3"/><circle cx="9.500" cy="11" r="1.500" fill="#ff7a5c"/><circle cx="14.500" cy="11" r="1.500" fill="#ffd257"/>' : ''}<path d="M17 20l-7 6 7 6M31 20l7 6-7 6M27 18l-6 17" fill="none" ${S('#9be86a', 3)}/>`,
  chat: () => `<path d="M9 6h30a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5H24l-11 11 1.500-11H9a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5z" ${F('sky')} ${S('#1f66a8', 1.800)}/><path d="M12 14h24M12 20h24M12 26h14" ${S('#fff', 3)}/>`,

  folder: () => folder(),
  'folder-open': () => `${folderBase}<path d="M10 24.500a3 3 0 0 1 2.700-2.300L46 20l-6.700 20a3 3 0 0 1-2.600 2L6 44z" ${F('folder')} ${S('#96680f')}/>`,
  documents: () => folder(`<path d="M26 22.500l9-.7 4 3.600-.6 13-13.400 1z" ${F('paper')} ${S('#6c83ab', 1.300)}/><path d="M29 29l7-.5M29 33l7-.5" ${S('#7b93bd', 1.700)}/>`),
  pictures: () => folder(`<path d="M22.500 25l17.500-1.200-1 13.200-16.800 1.300z" ${F('sky')} ${S('#fff', 2)}/><path d="M23 35.500l5-5 4 3 3-2.500 4 4-.2 1.800-16 1.200z" ${F('green')}/><circle cx="34.500" cy="27.800" r="1.900" fill="url(#g-sun)"/>`),
  music: () => folder(`<path d="M28 36V25l10-1.800V34" fill="none" ${S('#0f4aa8', 2.600)}/><ellipse cx="25.500" cy="36.500" rx="3.600" ry="2.800" ${F('blue')}/><ellipse cx="35.500" cy="34.500" rx="3.600" ry="2.800" ${F('blue')}/>`),
  drive: (d) => `<path d="M9 17l28-3 7 13v11a2.500 2.500 0 0 1-2.200 2.500L7 43.500A2.500 2.500 0 0 1 4.200 41V29z" ${F('steel')} ${S('#56637d', 1.700)}/><path d="M4.500 29.500l39-2.700" ${S('#fff', 1.500)}/><path d="M9 35.500l17-1.200" ${S('#56637d', 2.400)}/>${d ? '<circle cx="37.500" cy="33.500" r="2.200" fill="#6ddc3a" stroke="#2b7a17"/>' : ''}`,
  recycle: () => `<path d="M9 14l30-2-4 29.500a3 3 0 0 1-2.800 2.500L17 45a3 3 0 0 1-3-2.500z" ${F('sky')} ${S('#3c6796', 1.700)} fill-opacity=".9"/><ellipse cx="24" cy="13" rx="15.500" ry="5" ${F('steel')} ${S('#3c6796', 1.700)}/><ellipse cx="24" cy="13.500" rx="11.500" ry="3" fill="#48658c"/><path d="M19 32.500a6.500 6.500 0 1 0 2-7.500" fill="none" ${S('#2f8f1c', 3)}/><path d="M18 22l1.500 6 5-3.500z" fill="#2f8f1c"/>`,
  'recycle-full': () => `<path d="M13 13L17 3.500 25 7l6-5 4.500 11z" ${F('paper')} ${S('#6c83ab', 1.300)}/><path d="M23 12l3-6 8 3-2 5z" ${F('amber')} ${S('#a8650a', 1)}/>${ART.recycle().replace(/<ellipse cx="24" cy="13.500"[^>]*>/, '').replace('ry="5"', 'ry="4"')}`,

  file: () => page(),
  text: (d) => page(lines(d)),
  doc: (d) => page(`<path d="M14 15.500l14-1" ${S('#2f7de1', 4)}/>${lines(d, 23, 4)}`),
  image: () => page(`<path d="M14 18l22-1.600.5 19L14 37.500z" ${F('sky')} ${S('#3b6ea8', 1.300)}/><path d="M14.500 33l7-7 5 4.500 4-3 5.500 6-.2 2.200-21.300 1.500z" ${F('green')}/><circle cx="30.500" cy="21.500" r="2.500" fill="url(#g-sun)"/>`),
  audio: () => page(`<path d="M21 36V20.500l13-2.300V33" fill="none" ${S('#0f4aa8', 3)}/><ellipse cx="17.500" cy="36.500" rx="4.300" ry="3.300" ${F('blue')}/><ellipse cx="30.500" cy="34" rx="4.300" ry="3.300" ${F('blue')}/>`),
  link: () => page(`<circle cx="24.500" cy="27" r="10" fill="url(#g-globe)" ${S('#0d3f96', 1.300)}/><path d="M14.700 27h19.600M24.500 17c-6 6-6 14 0 20M24.500 17c6 6 6 14 0 20" fill="none" stroke="#e6f7ff" stroke-width="1.300"/>`),
  sysfile: () => page(`<path d="M22.500 17h5l.7 3 3-.6 2.300 4-2.200 2.300 2.200 2.500-2.300 4-3-.7-.7 3h-5l-.8-3-3 .7-2.200-4 2.200-2.500-2.200-2.300 2.200-4 3 .6z" ${F('steel')} ${S('#46536d', 1.500)}/><circle cx="25" cy="25.800" r="3.600" fill="#fff" stroke="#46536d"/>`),

  notepad: (d) => `<path d="M9 9l27-3 4 34-28 4z" ${F('sky')} ${S('#24609f', 1.700)}/><path d="M12.500 12.500L34.500 10l3 27-22.500 3z" fill="#fff"/>${(d ? [17, 22, 27, 32] : [18, 27]).map((y) => `<path d="M16 ${y + 1}l16-1.900" ${S('#7b93bd', d ? 1.700 : 3)}/>`).join('')}${[13, 20, 27, 33].map((x) => `<path d="M${x} ${12 - x * .1}V${6.500 - x * .1}" ${S('#46536d', 2.200)}/>`).join('')}<path d="M41 17l4 2.500-11.500 18-5 3 .8-5.700z" ${F('amber')} ${S('#a8650a', 1.300)}/>`,
  paint: () => `<path d="M22 8C10 9 3 17 4 27s10 16 20 15c4-.5 4-4 3-6.500-1-3 1-5 4-5l6 .2c5 0 7.500-4 6.700-9C42 12 33 7 22 8z" ${F('beige')} ${S('#7a6a3c', 1.700)}/><circle cx="14" cy="20" r="3.700" ${F('red')}/><circle cx="24" cy="14.500" r="3.700" ${F('amber')}/><circle cx="34" cy="18.500" r="3.700" ${F('green')}/><circle cx="13" cy="30.500" r="3.700" ${F('blue')}/><path d="M44.500 5L30 25l-3 6.500 6-4L47 7.500z" ${F('orange')} ${S('#7b3506', 1.300)}/>`,
  cmd: (d) => `<path d="M4 9.500A3 3 0 0 1 6.800 6.500L41 5a3 3 0 0 1 3 3v29a3 3 0 0 1-2.800 3L7 42.500a3 3 0 0 1-3-3z" ${F('steel')} ${S('#56637d', 1.700)}/><path d="M7.500 13L40.500 11.500V36.500L7.500 39z" fill="#0c1018"/><path d="M12 20l6 4.500-6 5" fill="none" ${S('#e9f0fc', d ? 2.600 : 4)}/><path d="M21 31.500l9-.6" ${S('#e9f0fc', d ? 2.600 : 4)}/>`,
  media: () => `<circle cx="24" cy="24" r="20" ${F('orange')} ${S('#94420a', 1.800)}/><circle cx="24" cy="24" r="14.500" ${F('blue')} ${S('#fff', 1.800)}/><path d="M19 15.500L33 24 19 32.500z" fill="#fff"/><path d="M8 19a16.500 16.500 0 0 1 32 0Q24 25 8 19z" fill="#fff" opacity=".3"/>`,
  browser: () => `<circle cx="22" cy="24" r="18.500" fill="url(#g-globe)" ${S('#0d3f96', 1.600)}/><path d="M12 14q6-5 12-2l-2 5-7 3-3 6-6-3q1-5 6-9zM26 22l9-2 4 5-3 9-6 4-5-6zM14 31l6 2-1 7-6-3z" ${F('green')} opacity=".95"/><path d="M30 30l15 6-6.500 2.500L36 45z" fill="#fff" ${S('#223456', 1.800)}/>`,
  calculator: (d) => `<path d="M9 6l27-2 3 38-28 3z" ${F('steel')} ${S('#46536d', 1.700)}/><path d="M13 10l20-1.500.6 7.500-20 1.500z" ${F('green')} ${S('#2c5a1c', 1.200)}/>${(d ? [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]] : [[0, 0], [2, 0], [0, 2], [2, 2]]).map(([x, y]) => `<rect x="${14.500 + x * 6.800 + y * .5}" y="${21.500 + y * 6.700 - x * .500}" width="${d ? 5 : 7}" height="${d ? 4.500 : 6}" rx="1" ${F(x === 2 ? 'orange' : 'blue')}/>`).join('')}`,
  mines: (d) => `<rect x="4" y="4" width="40" height="40" rx="4" ${F('steel')} ${S('#56637d', 1.700)}/><circle cx="24" cy="25" r="10.500" ${F('dark')} ${S('#0a0d15', 1.200)}/><path d="M24 9v5M24 36v5M8 25h5M35 25h5M13 14l3.500 3.500M35 14l-3.500 3.500M13 36l3.500-3.500M35 36l-3.500-3.500" ${S('#1a2030', d ? 3 : 4)}/><circle cx="20.500" cy="21" r="3" fill="#fff" opacity=".85"/><circle cx="24" cy="25" r="3" fill="#ff5136"/>`,
  access: () => `${badgeCircle('blue', '#0b3a86', `<circle cx="24" cy="13.500" r="3.400" fill="#fff"/><path d="M13.500 19.500q10.500 3 21 0M24 21v8M24 28.500l-5 9.500M24 28.500l5 9.500" fill="none" ${S('#fff', 3.400)}/>`)}`,
  checkers: () => `<rect x="4" y="4" width="40" height="40" rx="3" fill="#f1dcae" ${S('#5b3a17', 1.700)}/><path d="M4.800 24H24V4.800h16.200a3 3 0 0 1 3 3V24H24v19.200H7.800a3 3 0 0 1-3-3z" fill="#8d5a2b"/><circle cx="33.700" cy="14.300" r="7.500" ${F('red')} ${S('#7d140a', 1.200)}/><circle cx="14.300" cy="33.700" r="7.500" ${F('dark')} ${S('#0a0d15', 1.200)}/><circle cx="33.700" cy="14.300" r="4.200" fill="none" stroke="#ffd0c4" stroke-width="1"/><circle cx="14.300" cy="33.700" r="4.200" fill="none" stroke="#8b95a8" stroke-width="1"/>`,
  reversi: () => `<rect x="4" y="4" width="40" height="40" rx="4" ${F('green')} ${S('#1f5a10', 1.700)}/><path d="M24 5v38M5 24h38" ${S('#1f5a10', 1.300)}/><circle cx="14.500" cy="14.500" r="7" ${F('dark')} ${S('#0a0d15', 1)}/><circle cx="33.500" cy="33.500" r="7" ${F('dark')} ${S('#0a0d15', 1)}/><circle cx="33.500" cy="14.500" r="7" ${F('paper')} ${S('#56637d', 1)}/><circle cx="14.500" cy="33.500" r="7" ${F('paper')} ${S('#56637d', 1)}/>`,
  solitaire: () => `<g transform="rotate(-12 18 26)"><rect x="6" y="8" width="23" height="33" rx="3" ${F('red')} ${S('#7d140a', 1.500)}/><rect x="9" y="11" width="17" height="27" rx="1.500" fill="none" stroke="#ffd9cd" stroke-width="1.500"/></g><g transform="rotate(9 30 26)"><rect x="19" y="8" width="23" height="33" rx="3" ${F('paper')} ${S('#56637d', 1.500)}/><path d="M30.500 15c4 5 8 8 8 12a4 4 0 0 1-7 2.500c.2 2.500 1 4 2.500 5h-7c1.500-1 2.300-2.500 2.500-5a4 4 0 0 1-7-2.500c0-4 4-7 8-12z" ${F('dark')}/></g>`,
  pinball: (d) => `<path d="M12 4h24a4 4 0 0 1 4 4v34a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V8a4 4 0 0 1 4-4z" ${F('dark')} ${S('#10141f', 1.700)}/><path d="M12 12Q24 2 36 12v22l-8 6h-8l-8-6z" ${F('lamp')}/><circle cx="18" cy="17" r="4" ${F('amber')}/><circle cx="30" cy="17" r="4" ${F('amber')}/>${d ? '<circle cx="24" cy="25" r="3.600" fill="#fff" opacity=".85"/>' : ''}<path d="M13.500 34l8 4M34.500 34l-8 4" ${S('#fff', 3.400)}/><circle cx="31" cy="28.500" r="4" fill="url(#g-ball)" stroke="#343d52"/>`,
  orbit: (d) => `<path d="M12 4h24a4 4 0 0 1 4 4v34a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V8a4 4 0 0 1 4-4z" ${F('dark')} ${S('#10141f', 1.700)}/><path d="M12 14Q24 2 36 14v28H12z" ${F('blue')}/>${d ? '<path d="M16 15h.1M31 13h.1M33 27h.1M15 29h.1M23 9.500h.1" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/>' : ''}<circle cx="24" cy="21" r="7.500" ${F('orange')} ${S('#94420a', 1.200)}/><path d="M17 23.500c-5 3-4.500 5 1 3.500 6-1.500 14-6 15.500-9 .8-1.800-1.500-2-4-1" fill="none" ${S('#ffe3a6', 2.200)}/><path d="M13.500 33l8 5M34.500 33l-8 5" ${S('#fff', 3.400)}/><circle cx="31.500" cy="29.500" r="3.800" fill="url(#g-ball)" stroke="#343d52"/>`,
  film: (d) => `<path d="M24 14h20v24H24z" ${F('dark')} ${S('#10141f', 1.300)}/>${d ? [17, 22.500, 28, 33.500].map((y) => `<rect x="40.500" y="${y}" width="2" height="2.500" fill="#e8edf7"/>`).join('') : ''}<rect x="28" y="19" width="10" height="14" rx="1" ${F('orange')}/><path d="M5 11h22v30H5z" ${F('amber')} ${S('#a8650a', 1.600)}/><path d="M5 20h22v12H5z" ${F('red')}/><rect x="3" y="7" width="26" height="5" rx="1.500" ${F('steel')} ${S('#46536d', 1.400)}/><rect x="3" y="40" width="26" height="5" rx="1.500" ${F('steel')} ${S('#46536d', 1.400)}/><rect x="12" y="3" width="8" height="5" ${F('dark')}/>`,
  house: () => `<path d="M9 22l15-13 15 13v20a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2z" ${F('beige')} ${S('#7a6a3c', 1.600)}/><path d="M3.500 24L24 5l20.500 19-4 3.500L24 12 7.500 27.500z" ${F('red')} ${S('#7d140a', 1.500)}/><circle cx="24" cy="30" r="8" ${F('green')} ${S('#256a13', 1.300)}/><path d="M27 26.500c-1-1.500-6-1.800-6 1 0 3 6.200 2 6.200 5 0 2.700-5 2.700-6.400.8M24 24v12" fill="none" ${S('#fff', 2)}/>`,
  hardhat: () => `<path d="M7 31C7 18 14 9 24 9s17 9 17 22z" ${F('amber')} ${S('#a8650a', 1.700)}/><path d="M19.500 10q4.500-4 9 0l1 15h-11z" ${F('orange')} ${S('#a8500a', 1.300)}/><path d="M3 33q0-3 4-3h34q4 0 4 3 0 5-6 5H9q-6 0-6-5z" ${F('amber')} ${S('#a8650a', 1.700)}/>${gloss('M11 27q1-9 7-13l.5 11z')}`,
  help: () => badgeCircle('blue', '#0b3a86', `<path d="M17.500 18.500c0-9 14-8 13 .5-.6 4.500-6 4.500-6.200 10" fill="none" ${S('#fff', 4)}/><circle cx="24.300" cy="35.500" r="2.700" fill="#fff"/>`),
  search: () => `<path d="M29 29l14 14" ${S('#7b3506', 7)}/><path d="M29 29l14 14" ${S('#f3a14c', 4)}/><circle cx="19" cy="19" r="14" ${F('sky')} ${S('#46536d', 3)}/>${gloss('M9 18a10.500 10.500 0 0 1 15-9q-5 7-15 9z')}`,
  run: () => `<path d="M5 11l34-3 3 26-34 4z" ${F('paper')} ${S('#46536d', 1.700)}/><path d="M5 11l34-3 .7 6L5.700 17.500z" ${F('blue')}/><path d="M22 23h12v-6l12 10-12 10v-6H22z" ${F('green')} ${S('#256a13', 1.600)}/>`,
  settings: () => `<path d="M20.500 4h7l1.300 5.200 3.800 1.600 4.700-2.700 5 5-2.700 4.600 1.600 3.800L46 23v6.500l-5 1.200-1.600 4 2.700 4.500-5 5-4.600-2.700-3.800 1.600L27.500 48h-7l-1.300-5-3.700-1.600-4.600 2.700-5-5 2.700-4.600L7 30.700l-5-1.200V23l5-1.500 1.600-3.800-2.700-4.600 5-5 4.600 2.700 3.700-1.600z" transform="translate(1.200 -1) scale(.95)" ${F('steel')} ${S('#46536d', 1.700)}/><circle cx="24" cy="23.700" r="8" ${F('blue')} ${S('#0b3a86', 1.700)}/>`,
  screensaver: () => monitor(`<circle cx="18" cy="18" r="5" ${F('purple')}/><circle cx="28" cy="23" r="6" ${F('teal')} opacity=".85"/><circle cx="33" cy="13" r="3" ${F('amber')}/>`),

  info: () => badgeCircle('blue', '#0b3a86', `<circle cx="24" cy="13.500" r="3" fill="#fff"/><path d="M24 21v14" ${S('#fff', 5)}/>`),
  question: () => ART.help(),
  error: () => badgeCircle('red', '#7d140a', `<path d="M16.500 16.500l15 15M31.500 16.500l-15 15" ${S('#fff', 5)}/>`),
  warning: () => `<path d="M21 6.500a3.500 3.500 0 0 1 6 0L44.500 38a3.500 3.500 0 0 1-3 5.200h-35a3.500 3.500 0 0 1-3-5.200z" ${F('amber')} ${S('#a8650a', 2)}/><path d="M24 17v12" ${S('#2b2205', 4.600)}/><circle cx="24" cy="36.500" r="2.700" fill="#2b2205"/>`,
  success: () => badgeCircle('green', '#256a13', `<path d="M14 25l7 7 13-15" fill="none" ${S('#fff', 5)}/>`),

  shutdown: () => `<rect x="4" y="4" width="40" height="40" rx="8" ${F('red')} ${S('#7d140a', 1.700)}/><path d="M16 17a11 11 0 1 0 16 0M24 11v13" fill="none" ${S('#fff', 4.400)}/>`,
  restart: () => `<rect x="4" y="4" width="40" height="40" rx="8" ${F('green')} ${S('#256a13', 1.700)}/><path d="M33 17a11.500 11.500 0 1 0 2.500 9" fill="none" ${S('#fff', 4.400)}/><path d="M36.500 10v10.500H26z" fill="#fff"/>`,
  logoff: () => `<rect x="4" y="4" width="40" height="40" rx="8" ${F('amber')} ${S('#a8650a', 1.700)}/><circle cx="19" cy="18" r="5.500" fill="none" ${S('#fff', 4)}/><path d="M23 22l12 12M31 30l4-4M27.500 26.500l3-3" fill="none" ${S('#fff', 4)}/>`,
  volume: () => `${speaker}<path d="M31 17q5 7 0 14M36.500 11.500q9 12.500 0 25" fill="none" ${S('#2f7de1', 3.400)}/>`,
  mute: () => `${speaker}<path d="M31 17.500l12 13M43 17.500l-12 13" ${S('#d8321c', 4)}/>`,
  network: () => `<rect x="18" y="4" width="26" height="19" rx="2" ${F('steel')} ${S('#46536d', 1.700)}/><rect x="21" y="7" width="20" height="12.500" ${F('blue')}/><rect x="4" y="21" width="28" height="20" rx="2" ${F('steel')} ${S('#46536d', 1.700)}/><rect x="7.500" y="24.500" width="21" height="13" ${F('sky')}/><path d="M12 45h12" ${S('#46536d', 3)}/>`,
  offline: () => `${ART.network()}<circle cx="36" cy="35" r="10" ${F('red')} ${S('#7d140a', 1.500)}/><path d="M32 31l8 8M40 31l-8 8" ${S('#fff', 3)}/>`,
  desktop: () => `<path d="M4 14l36-3 4 21-37 5z" ${F('beige')} ${S('#7a7355', 1.700)}/><path d="M8.500 17l28-2.300 2.800 14-28 3.700z" ${F('sky')}/><path d="M10.500 28q9-8 16-3t11-1l1.200 4.700-27.500 3.700z" ${F('green')}/><path d="M44 24L30 41l-7 3 2-7.500L39 19.500z" ${F('blue')} ${S('#0b3a86', 1.400)}/>`,

  back: () => badgeCircle('green', '#256a13', `<path d="M34 24H15M23 15l-9 9 9 9" fill="none" ${S('#fff', 5)}/>`),
  forward: () => badgeCircle('green', '#256a13', `<path d="M14 24h19M25 15l9 9-9 9" fill="none" ${S('#fff', 5)}/>`),
  up: () => folder(`<path d="M25 38V28h-5.500L30 17.500 40.500 28H35v10z" ${F('green')} ${S('#256a13', 1.500)}/>`),
  refresh: () => page(`<path d="M18 24a8 8 0 0 1 14-2M33 29a8 8 0 0 1-14 3" fill="none" ${S('#2f8f1c', 3.600)}/><path d="M35 16v9h-9zM16 37v-8h8z" fill="#2f8f1c"/>`),
  home: () => `<path d="M9 22l15-13 15 13v20a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2z" ${F('paper')} ${S('#6c83ab', 1.600)}/><path d="M3.500 24L24 5l20.500 19-4 3.500L24 12 7.500 27.500z" ${F('red')} ${S('#7d140a', 1.500)}/><path d="M20 44V31h9v13z" ${F('orange')} ${S('#94420a', 1.300)}/>`,
  star: () => `<path d="M24 4l6 13.500 14.500 1.500L33.500 29 37 43.500 24 36 11 43.500 14.500 29 3.500 19 18 17.500z" ${F('amber')} ${S('#a8650a', 1.800)}/>`,
  print: () => `<path d="M14 5l19-1 1 16H14z" ${F('paper')} ${S('#6c83ab', 1.500)}/><path d="M6 20a3 3 0 0 1 3-3h30a3 3 0 0 1 3 3v15H6z" ${F('steel')} ${S('#46536d', 1.700)}/><path d="M13 29h22l2 14H11z" ${F('paper')} ${S('#6c83ab', 1.500)}/><circle cx="36.500" cy="23" r="2" fill="#5fd02f"/>`,
  save: () => `<path d="M6 8a3 3 0 0 1 3-3h27l6 6v29a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" ${F('blue')} ${S('#0b3a86', 1.700)}/><rect x="13" y="5.500" width="20" height="13" ${F('steel')}/><rect x="26" y="7.500" width="4.500" height="8.500" fill="#24416f"/><rect x="12" y="25" width="24" height="17.500" ${F('paper')}/>`,
  cut: () => `<path d="M15 5l13 27M33 5L20 32" ${S('#7788a3', 4)}/><circle cx="15" cy="36" r="6" fill="none" ${S('#d8321c', 4)}/><circle cx="33" cy="36" r="6" fill="none" ${S('#d8321c', 4)}/>`,
  copy: () => `<g transform="translate(-4 -3) scale(.8)">${page(lines(false))}</g><g transform="translate(11 10) scale(.8)">${page(lines(false))}</g>`,
  paste: () => `<rect x="6" y="7" width="29" height="37" rx="3" ${F('orange')} ${S('#7b3506', 1.600)}/><rect x="13" y="3.500" width="15" height="8" rx="2" ${F('steel')} ${S('#46536d', 1.400)}/><g transform="translate(14 13) scale(.72)">${page(lines(false))}</g>`,
  delete: () => `<path d="M10 10l28 28M38 10L10 38" ${S('#7d140a', 9)}/><path d="M10 10l28 28M38 10L10 38" ${S('#f05a3f', 6)}/>`,
  shortcut: () => `<rect x="4" y="4" width="40" height="40" rx="3" fill="#fff" ${S('#46536d', 3)}/><path d="M14 36c0-12 6-17 14-17v-8l12 13-12 12v-8c-6 0-10 2-14 8z" ${F('blue')}/>`,
  crash: () => `<path d="M6 12l36-3 1 28-36 4z" ${F('dark')} ${S('#10141f', 1.700)}/><path d="M20 9.500l5 9-6 7 7 8-3 6" fill="none" ${S('#ff8a6d', 3)}/>`,
  control: (d) => `<rect x="4" y="7" width="40" height="33" rx="3" ${F('steel')} ${S('#46536d', 1.700)}/><rect x="8" y="11" width="32" height="25" rx="1.500" ${F('sky')} ${S('#24609f', 1.200)}/><path d="M8 28q12-8 32 0v8H8z" ${F('green')}/><path d="M13 14v14M22 14v14M31 14v14" ${S('#46536d', 2.200)}/><rect x="9.500" y="16" width="7" height="4.500" rx="1" ${F('orange')} ${S('#94420a', 1)}/><rect x="18.500" y="22" width="7" height="4.500" rx="1" ${F('amber')} ${S('#a8650a', 1)}/><rect x="27.500" y="15" width="7" height="4.500" rx="1" ${F('red')} ${S('#7d140a', 1)}/>${d ? '<path d="M16 44h16" stroke="#46536d" stroke-width="3" stroke-linecap="round"/>' : ''}`,
  sounds: () => `<rect x="9" y="3" width="22" height="42" rx="3" ${F('dark')} ${S('#10141f', 1.700)}/><circle cx="20" cy="13" r="5" ${F('steel')}/><circle cx="20" cy="30" r="9" ${F('steel')} ${S('#10141f', 1)}/><circle cx="20" cy="30" r="4" ${F('dark')}/><path d="M35 22q5 8 0 16M39.500 18q7 12 0 24" fill="none" ${S('#2f7de1', 3)}/>`,
  users: () => `<path d="M19 43c0-9 5-13 13-13s13 4 13 13z" ${F('green')} ${S('#256a13', 1.600)}/><circle cx="32" cy="20" r="8.500" ${F('beige')} ${S('#7a6a3c', 1.600)}/><path d="M23.500 19c0-8 5-11 9-11s8.500 3 8 10c-4 0-6-1-8-4-2 3-5 5-9 5z" ${F('orange')}/><path d="M3 45c0-10 5-14 13-14s13 4 13 14z" ${F('blue')} ${S('#0b3a86', 1.600)}/><circle cx="16" cy="21" r="8.500" ${F('amber')} ${S('#a8650a', 1.600)}/><path d="M7.500 20c0-8 5-11 9-11s8.500 3 8 10c-4 0-6-1-8-4-2 3-5 5-9 5z" ${F('dark')}/>`,
  mouse: () => `<path d="M24 12C24 4 34 8 38 2" fill="none" ${S('#56637d', 2.500)}/><path d="M11 24c0-8 5-12 13-12s13 4 13 12v8c0 9-5 13-13 13s-13-4-13-13z" ${F('steel')} ${S('#46536d', 1.700)}/><path d="M11 25h26M24 12v13" ${S('#46536d', 1.600)}/><rect x="21.500" y="15.500" width="5" height="8" rx="2.500" ${F('blue')} ${S('#0b3a86', 1)}/>`,
  datetime: () => `<rect x="4" y="7" width="29" height="30" rx="2" fill="#fff" ${S('#46536d', 1.700)}/><path d="M4 9a2 2 0 0 1 2-2h25a2 2 0 0 1 2 2v7H4z" ${F('red')} ${S('#7d140a', 1.300)}/><path d="M9 21h4M16 21h4M23 21h4M9 27h4M16 27h4M9 33h4" ${S('#7b93bd', 3)}/><circle cx="32" cy="32" r="12.500" ${F('paper')} ${S('#24609f', 2.400)}/><path d="M32 24v8l6 4" fill="none" ${S('#16316b', 2.600)}/>`,
  taskbar: () => `<rect x="3" y="12" width="42" height="25" rx="2" ${F('sky')} ${S('#24609f', 1.500)}/><path d="M3 27h42v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" ${F('blue')} ${S('#0b3a86', 1.300)}/><path d="M3 27h13q4 0 4 5t-4 5H5a2 2 0 0 1-2-2z" ${F('green')}/><path d="M23 30h10v4H23z" fill="#fff" opacity=".6"/>`,
  system: () => `<rect x="4" y="5" width="32" height="25" rx="3" ${F('steel')} ${S('#46536d', 1.700)}/><rect x="8" y="9" width="24" height="17" ${F('blue')}/><path d="M13 36h14l3 5H10z" ${F('steel')} ${S('#46536d', 1.500)}/><path d="M39 23a8 8 0 0 0-9 10L20 42l4 4 9.500-9.500A8 8 0 0 0 44 28l-5 4-4-4z" ${F('amber')} ${S('#a8650a', 1.500)}/>`,
  floppy: () => `<path d="M6 7a3 3 0 0 1 3-3h27l6 6v31a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" ${F('blue')} ${S('#0b3a86', 1.700)}/><path d="M14 4.500h19V17H14z" ${F('steel')}/><path d="M26 6.500h4.500V15H26z" fill="#1c55b8"/><rect x="11" y="24" width="26" height="19" fill="#fff"/><path d="M14 29.500h20M14 34h20M14 38.500h13" ${S('#8aa3cc', 1.800)}/>`,
  disc: () => `<circle cx="24" cy="24" r="20.500" ${F('steel')} ${S('#56637d', 1.600)}/><path d="M24 24L9 10A20 20 0 0 1 22 3.700zM24 24l15 14a20 20 0 0 1-13 6.300z" fill="#8fd4ff" opacity=".75"/><path d="M24 24L22 3.700A20 20 0 0 1 33 5.800zM24 24l2 20.300A20 20 0 0 1 15 42.200z" fill="#e7b6ff" opacity=".7"/><circle cx="24" cy="24" r="7" fill="#fff" ${S('#8593ab', 1.500)}/><circle cx="24" cy="24" r="3" fill="#46536d"/>`,
  standby: () => `<rect x="3" y="3" width="42" height="42" rx="8" ${F('amber')} ${S('#8a5200', 1.800)}/><path d="M31 29A12 12 0 1 1 20 12a10 10 0 0 0 11 17z" fill="#fff"/>`,
  osk: () => `<rect x="3" y="13" width="42" height="24" rx="4" ${F('beige')} ${S('#5b5648', 1.700)}/><g fill="#fff" ${S('#8b8672', 1)}><path d="M8 18h5v4H8zM16 18h5v4h-5zM24 18h5v4h-5zM32 18h8v4h-8zM8 25h5v4H8zM16 25h5v4h-5zM24 25h5v4h-5zM32 25h8v4h-8zM14 31h20v3H14z"/></g>`,
  hearts: () => `<rect x="6" y="4" width="26" height="37" rx="3" ${F('paper')} ${S('#56637d', 1.500)} transform="rotate(-8 19 22)"/><path d="M27 43C16 34 9 28 9 19.500 9 13 14 10 18.500 10c4 0 7 2.200 8.500 5.500C28.500 12.200 31.500 10 35.500 10 40 10 45 13 45 19.500 45 28 38 34 27 43z" ${F('red')} ${S('#7d1409', 1.500)}/><path d="M14 19c.5-3 2.500-4.500 5-4.500" fill="none" ${S('#fff', 2.200)}/>`,
  freecell: () => `<rect x="3" y="7" width="23" height="33" rx="3" ${F('paper')} ${S('#56637d', 1.500)}/><path d="M14.500 14c3.500 4.500 7 7 7 10.500a3.500 3.500 0 0 1-6 2.300c.2 2 .9 3.300 2 4h-6c1.200-.7 1.900-2 2-4a3.500 3.500 0 0 1-6-2.300c0-3.500 3.500-6 7-10.500z" ${F('dark')}/><path d="M22 20l19-3 5 25-20 4z" ${F('paper')} ${S('#56637d', 1.500)}/><path d="M34 39c-6-3-9-5.500-9-9.500 0-4.500 5.500-5.500 8-1.500 1.500-4.500 8-4 8 .5 0 4-3 7-7 10.500z" ${F('red')}/>`,
  spider: () => `<rect x="5" y="4" width="38" height="40" rx="4" ${F('paper')} ${S('#56637d', 1.700)}/><g fill="none" ${S('#10141f', 2.400)}><path d="M18 20l-8-6v-5M17 24H9l-3 4M18 28l-7 4v6M20 31l-3 6 1 5M30 20l8-6v-5M31 24h8l3 4M30 28l7 4v6M28 31l3 6-1 5"/></g><ellipse cx="24" cy="28" rx="7.500" ry="9" ${F('dark')}/><circle cx="24" cy="16.500" r="5" ${F('dark')}/><path d="M24 23l3 4-3 4-3-4z" fill="#e8452c"/><circle cx="22" cy="15.500" r="1" fill="#fff"/><circle cx="26" cy="15.500" r="1" fill="#fff"/>`,
  wordpad: () => `<path d="M9 4h24l7 7v33H9z" ${F('paper')} ${S('#56637d', 1.600)}/><path d="M33 4v7h7" fill="#cfd9ea" ${S('#56637d', 1.600)}/><path d="M14 17l4 14 4-11 4 11 4-14" fill="none" ${S('#1f58c4', 3.200)}/><path d="M14 36h21M14 40h15" ${S('#9aa8c0', 1.600)}/><path d="M41 18l5 5-15 16-7 3 2-7z" ${F('amber')} ${S('#8a5200', 1.300)}/>`,
  charmap: () => `<rect x="4" y="6" width="40" height="36" rx="4" ${F('paper')} ${S('#56637d', 1.700)}/><path d="M17 6v36M31 6v36M4 18h40M4 30h40" ${S('#aeb9cd', 1.300)}/><rect x="12" y="11" width="25" height="26" rx="3" ${F('blue')} ${S('#123c86', 1.500)}/><path d="M18 33h4v-2.500c-3-1.500-4.500-4-4.500-7 0-4.500 3-7.500 7-7.500s7 3 7 7.500c0 3-1.500 5.500-4.500 7V33h4" fill="none" ${S('#fff', 2.400)}/>`,
  viewer: () => `<rect x="4" y="7" width="34" height="27" rx="3" ${F('paper')} ${S('#56637d', 1.700)}/><rect x="8" y="11" width="26" height="19" fill="#8accf8"/><path d="M8 30v-6l7-6 6 5 5-4 8 7v4z" ${F('green')}/><circle cx="28" cy="15.500" r="2.500" fill="#ffd23c"/><circle cx="31" cy="31" r="8.500" fill="#dff0ff" fill-opacity=".85" ${S('#3a4459', 2.600)}/><path d="M37.500 37.500l6 6" ${S('#3a4459', 5)}/>`,
  'zoom-in': () => `<circle cx="20" cy="20" r="13" fill="#e8f4ff" ${S('#3a4459', 3)}/><path d="M30 30l12 12" ${S('#3a4459', 6)}/><path d="M14 20h12M20 14v12" ${S('#1f58c4', 3.600)}/>`,
  'zoom-out': () => `<circle cx="20" cy="20" r="13" fill="#e8f4ff" ${S('#3a4459', 3)}/><path d="M30 30l12 12" ${S('#3a4459', 6)}/><path d="M14 20h12" ${S('#1f58c4', 3.600)}/>`,
  'best-fit': () => `<rect x="5" y="8" width="38" height="32" rx="2" ${F('paper')} ${S('#56637d', 2)}/><path d="M12 21v-7h7M29 14h7v7M36 27v7h-7M19 34h-7v-7" fill="none" ${S('#1f58c4', 3.200)}/>`,
  'actual-size': () => `<rect x="5" y="8" width="38" height="32" rx="2" ${F('paper')} ${S('#56637d', 2)}/><path d="M13 19l4-3v16M31 19l4-3v16" fill="none" ${S('#1f58c4', 3.400)}/><circle cx="24.500" cy="21" r="1.800" fill="#1f58c4"/><circle cx="24.500" cy="29" r="1.800" fill="#1f58c4"/>`,
  slideshow: () => `<path d="M4 7h40" ${S('#3a4459', 4)}/><rect x="7" y="9" width="34" height="23" ${F('paper')} ${S('#56637d', 2)}/><path d="M20 14.500l10 6-10 6z" ${F('green')} ${S('#1e5c10', 1.200)}/><path d="M24 32v5M14 44l10-7 10 7" fill="none" ${S('#3a4459', 3)}/>`,
  'rotate-cw': () => `<path d="M10 40V18h20v22z" ${F('sky')} ${S('#0f4aa8', 2)}/><path d="M21 9c10-3 19 3 19 13" fill="none" ${S('#2b7a17', 4)}/><path d="M33 21h14l-7 9z" ${F('green')} ${S('#1e5c10', 1.300)}/>`,
  'rotate-ccw': () => `<path d="M18 40V18h20v22z" ${F('sky')} ${S('#0f4aa8', 2)}/><path d="M27 9C17 6 8 12 8 22" fill="none" ${S('#2b7a17', 4)}/><path d="M1 21h14l-7 9z" ${F('green')} ${S('#1e5c10', 1.300)}/>`,
  'align-left': () => `<path d="M7 11h34M7 20h22M7 29h34M7 38h22" ${S('#1a2030', 3.600)}/>`,
  'align-center': () => `<path d="M7 11h34M13 20h22M7 29h34M13 38h22" ${S('#1a2030', 3.600)}/>`,
  'align-right': () => `<path d="M7 11h34M19 20h22M7 29h34M19 38h22" ${S('#1a2030', 3.600)}/>`,
  pause: () => `<rect x="11" y="9" width="9" height="30" rx="2" ${F('blue')} ${S('#123c86', 1.500)}/><rect x="28" y="9" width="9" height="30" rx="2" ${F('blue')} ${S('#123c86', 1.500)}/>`,
  defrag: () => `<rect x="5" y="26" width="38" height="16" rx="3" ${F('steel')} ${S('#3a4459', 1.600)}/><circle cx="37" cy="36" r="2" fill="#5db52f"/><g ${S('#0f4aa8', 1)}><rect x="7" y="6" width="10" height="10" ${F('red')}/><rect x="19" y="6" width="10" height="10" ${F('blue')}/><rect x="31" y="6" width="10" height="10" ${F('blue')}/></g><path d="M12 19v3h24v-3M24 22v-5" fill="none" ${S('#3a4459', 2)}/>`,
  restore: () => `<rect x="4" y="6" width="33" height="26" rx="3" ${F('steel')} ${S('#3a4459', 1.600)}/><rect x="8" y="10" width="25" height="18" ${F('sky')}/><path d="M14 38h14l-2-6h-10z" ${F('steel')} ${S('#3a4459', 1.400)}/><circle cx="33" cy="33" r="11" ${F('green')} ${S('#1c5a0f', 1.600)}/><path d="M27 33a6 6 0 1 0 2-4.500M27.500 25v5h5" fill="none" ${S('#fff', 2.600)}/>`,
  addremove: () => `<path d="M4 16l18-7 18 7-18 8z" ${F('beige')} ${S('#7a6a3c', 1.500)}/><path d="M4 16v17l18 9V24z" ${F('amber')} ${S('#8a5200', 1.500)}/><path d="M40 16v17l-18 9V24z" ${F('orange')} ${S('#8a5200', 1.500)}/><circle cx="34" cy="13" r="10" fill="#fff" ${S('#46536d', 1.600)}/><circle cx="34" cy="13" r="2.600" ${F('blue')}/><path d="M34 5a8 8 0 0 1 7 4l-4 2z" fill="#8fc4ff"/>`,
  fonts: () => `<path d="M3 12a3 3 0 0 1 3-3h11l4 4h20a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" ${F('folder')} ${S('#a8650a', 1.600)}/><path d="M12 36l8-20h4l8 20M15.500 29h13" fill="none" ${S('#0b3a86', 3.200)}/><path d="M34 36V24" ${S('#c2281a', 3)}/>`,
  cleanup: () => `<rect x="4" y="28" width="32" height="14" rx="3" ${F('steel')} ${S('#3a4459', 1.600)}/><circle cx="30" cy="37" r="2" fill="#5db52f"/><path d="M42 4L28 22" ${S('#8a5200', 3.600)}/><path d="M22 18l11 8c-2 6-8 8-17 6 4-3 5-8 6-14z" ${F('amber')} ${S('#8a5200', 1.400)}/>`,
  recorder: () => `<rect x="3" y="12" width="28" height="26" rx="3" ${F('steel')} ${S('#3a4459', 1.600)}/><path d="M7 25h3l2-6 4 13 4-10 2 3h5" fill="none" ${S('#2b7a17', 2.200)}/><rect x="33" y="5" width="10" height="20" rx="5" ${F('dark')} ${S('#10141f', 1.300)}/><path d="M30 19c0 13 16 13 16 0M38 29v8M32 38h12" fill="none" ${S('#3a4459', 2.400)}/>`,
  go: () => `<rect x="4" y="4" width="40" height="40" rx="6" ${F('green')} ${S('#1e5c10', 1.800)}/><path d="M12 24h20M24 14l10 10-10 10" fill="none" ${S('#fff', 5)}/>`,
  bullets: () => `<circle cx="9" cy="12" r="4" fill="#1f58c4"/><circle cx="9" cy="24" r="4" fill="#1f58c4"/><circle cx="9" cy="36" r="4" fill="#1f58c4"/><path d="M19 12h23M19 24h23M19 36h23" ${S('#1a2030', 3.600)}/>`,
  sun: () => `<path d="M24 2v7M24 39v7M2 24h7M39 24h7M8.500 8.500l5 5M34.500 34.500l5 5M39.500 8.500l-5 5M13.500 34.500l-5 5" ${S('#f5a30d', 4)}/><circle cx="24" cy="24" r="12" fill="url(#g-sun)" ${S('#d97b00', 1.500)}/>`,
};

export const ICON_NAMES = Object.keys(ART);

/** Returns an <svg> element. Icons are decorative; label the control instead. */
export function icon(name, size = 16) {
  const art = ART[name];
  if (!art) throw new Error(`Unknown icon: ${name}`);
  return svg(`<svg class="icon icon-${size <= 20 ? 'sm' : 'lg'}" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" focusable="false">${art(size > 20)}</svg>`);
}
