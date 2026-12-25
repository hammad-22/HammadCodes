// Account pictures for the Welcome screen and Start menu. Original artwork.
import { h, svg } from './util.js';
import { icon } from './icons.js';
import { settings } from './settings.js';
import { storage } from './storage.js';

const sky = (a, b) => `<rect width="48" height="48" fill="${a}"/><path d="M0 34h48v14H0z" fill="${b}"/>`;
const ART = {
  rocket: ['Rocket', `<rect width="48" height="48" fill="#152a66"/><path d="M8 10h.1M39 8h.1M42 28h.1M6 32h.1M14 40h.1M33 41h.1" stroke="#fff" stroke-width="2" stroke-linecap="round"/><g transform="rotate(32 24 24)"><path d="M18 34l-7 8 1-13zM30 34l7 8-1-13z" fill="#d63a22"/><path d="M24 3c8 7 9 20 6 32H18C15 23 16 10 24 3z" fill="#f4f7fd" stroke="#8d9ab3"/><path d="M24 3c4 3.500 6 8 6.900 12H17.100C18 11 20 6.500 24 3z" fill="#ef5135"/><circle cx="24" cy="21" r="4" fill="#4ea6ee" stroke="#46536d" stroke-width="1.500"/><path d="M20 36h8l-4 10z" fill="#fdc02c"/></g>`],
  camera: ['Film camera', `${sky('#f5b04a', '#c96b1c')}<rect x="6" y="15" width="36" height="23" rx="3" fill="#2a3040"/><path d="M6 20h36v10H6z" fill="#454e64"/><path d="M17 15l3-5h9l3 5z" fill="#cfd6e4"/><rect x="9" y="11" width="6" height="4" rx="1" fill="#cfd6e4"/><circle cx="24" cy="26" r="9.500" fill="#11151f" stroke="#cfd6e4" stroke-width="2"/><circle cx="24" cy="26" r="5.500" fill="#2f7de1"/><circle cx="22" cy="24" r="2" fill="#fff"/><circle cx="37" cy="18" r="1.600" fill="#ff5136"/>`],
  ball: ['Soccer ball', `${sky('#8fd0f7', '#4fa52b')}<circle cx="24" cy="25" r="15" fill="#fff" stroke="#56637d" stroke-width="1.500"/><path d="M24 18l6.500 4.700-2.500 7.600h-8l-2.500-7.600zM24 10l4 2.500-4 3-4-3zM38.500 23l-4 1.500-.5-5 3-1.500zM9.500 23l4 1.500.5-5-3-1.500zM33 36l-3-3 4-2.500 1.500 3zM15 36l3-3-4-2.500-1.500 3z" fill="#1d2433"/>`],
  cat: ['Cat', `<rect width="48" height="48" fill="#b9d76b"/><path d="M8 6l10 8h12l10-8 1 20c0 12-8 18-17 18S7 38 7 26z" fill="#f29b3a" stroke="#99510b" stroke-width="1.500"/><path d="M24 14v7M18 14l1.500 5M30 14l-1.500 5" stroke="#b9631a" stroke-width="2.500" stroke-linecap="round"/><ellipse cx="16.500" cy="26" rx="3.500" ry="4.500" fill="#e9ffb0"/><ellipse cx="31.500" cy="26" rx="3.500" ry="4.500" fill="#e9ffb0"/><path d="M16.500 22.500v7M31.500 22.500v7" stroke="#17202e" stroke-width="2.500" stroke-linecap="round"/><path d="M22 32h4l-2 2.500z" fill="#e06a7d"/><path d="M24 34.500c-1 3-5 3-6 1M24 34.500c1 3 5 3 6 1M4 30l9 2M4 36l9-1M44 30l-9 2M44 36l-9-1" fill="none" stroke="#6e3a0a" stroke-width="1.200"/>`],
  palm: ['Palm beach', `<rect width="48" height="48" fill="#ffb667"/><path d="M0 0h48v18H0z" fill="#ff8f5c"/><circle cx="35" cy="22" r="8" fill="#fff0a8"/><path d="M0 28h48v8H0z" fill="#2c8fb8"/><path d="M0 34q20-6 48 4v10H0z" fill="#f5dc9a"/><path d="M17 40q-2-12 3-24" fill="none" stroke="#6b4316" stroke-width="3.500"/><path d="M20 16q-9-7-16 1 8-2 16-1zM20 16q-6-11-1-14 5 5 1 14zM20 16q4-10 15-7-9 2-15 7zM20 16q10-1 13 8-7-6-13-8zM20 16q-9 2-10 10 5-7 10-10z" fill="#2d8a2b"/>`],
  guitar: ['Guitar', `<rect width="48" height="48" fill="#7b4fc4"/><circle cx="24" cy="24" r="20" fill="#9a72dd"/><g transform="rotate(38 24 24)"><path d="M22 1h4v27h-4z" fill="#5b3310"/><path d="M20.500 0h7v7h-7z" fill="#3a1f08"/><path d="M24 22c6 0 8 3 7 7-.6 2.500 4 4 4 9 0 6-5 9-11 9s-11-3-11-9c0-5 4.600-6.500 4-9-1-4 1-7 7-7z" fill="#e8862c" stroke="#7a3d0a" stroke-width="1.500"/><circle cx="24" cy="33" r="3.500" fill="#3a1f08"/><path d="M20 40.500h8" stroke="#3a1f08" stroke-width="2"/><path d="M23 5v35M25 5v35" stroke="#fff" stroke-width=".7"/></g>`],
  robot: ['Robot', `<rect width="48" height="48" fill="#3aa79a"/><path d="M24 4v7" stroke="#e8edf7" stroke-width="2.500"/><circle cx="24" cy="4.500" r="3" fill="#ff6a4a"/><rect x="8" y="11" width="32" height="26" rx="6" fill="#d8e0ee" stroke="#56637d" stroke-width="1.500"/><rect x="3" y="19" width="5" height="10" rx="2" fill="#8593ab"/><rect x="40" y="19" width="5" height="10" rx="2" fill="#8593ab"/><circle cx="17" cy="22" r="5" fill="#122034"/><circle cx="31" cy="22" r="5" fill="#122034"/><circle cx="18" cy="21" r="2" fill="#6bf0ff"/><circle cx="32" cy="21" r="2" fill="#6bf0ff"/><path d="M15 31h18" stroke="#46536d" stroke-width="3" stroke-dasharray="3 2"/><path d="M12 48q0-9 12-9t12 9z" fill="#8593ab"/>`],
  sunflower: ['Sunflower', `${sky('#69b4ef', '#4b9b2a')}<path d="M24 26v22" stroke="#2b7a17" stroke-width="3.500"/><path d="M24 42q8-8 13-3-6 5-13 3z" fill="#5db52f"/><g fill="#fdc02c" stroke="#c97a00" stroke-width=".8">${Array.from({ length: 12 }, (_, i) => `<ellipse cx="24" cy="9.500" rx="3.600" ry="7.500" transform="rotate(${i * 30} 24 20)"/>`).join('')}</g><circle cx="24" cy="20" r="6.500" fill="#6b3b10"/><circle cx="24" cy="20" r="3.500" fill="#3d1f06"/>`],
};
export const PICTURES = [{ id: 'person', name: 'Person' }, ...Object.entries(ART).map(([id, [name]]) => ({ id, name }))];

/** The visitor's own picture, already shrunk, as a data URL. */
export const ownPicture = () => storage.read('picture', null, (v) => typeof v === 'string' && v.startsWith('data:image/'));

export function pictureOf(id, size) {
  const own = id === 'own' && ownPicture();
  if (own) return h('img', { src: own, alt: '', width: size, height: size });
  return ART[id] ? svg(`<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" focusable="false">${ART[id][1]}</svg>`) : icon('about', size);
}
/** The framed picture of the current account. */
export const avatar = (size, cls = '') => { const id = settings.get('userPicture'); return h('span', { class: `avatar ${cls}${id === 'person' ? '' : ' photo'}`.trim() }, pictureOf(id, size)); };

/** Crops a picture to a square and shrinks it. */
export async function squarePicture(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'), n = Math.min(img.naturalWidth, img.naturalHeight); c.width = c.height = 192;
    if (!n) throw new Error('Empty picture');
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, (img.naturalWidth - n) / 2, (img.naturalHeight - n) / 2, n, n, 0, 0, 192, 192);
    return c.toDataURL('image/jpeg', 0.88);
  } finally { URL.revokeObjectURL(url); }
}
