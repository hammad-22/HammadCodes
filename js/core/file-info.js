// What a file says about itself besides its content: the Summary page of its
// Properties, and the size of a picture.
import { Emitter, loadImage } from './util.js';
import { isText, pictureSrc } from './pictures.js';

/** [key, label, most characters] in the order Windows XP had them. */
export const FIELDS = [['title', 'Title', 120], ['subject', 'Subject', 120], ['author', 'Author', 120], ['category', 'Category', 120], ['keywords', 'Keywords', 200], ['comments', 'Comments', 1000]];
/** Only the fields that say something, or null when none does. */
export function cleanInfo(info) {
  const out = {}; for (const [k, , most] of FIELDS) { const v = String(info?.[k] ?? '').trim().slice(0, most); if (v) out[k] = v; }
  return Object.keys(out).length ? out : null;
}
export const infoHas = (n, text, cased) => FIELDS.some(([k]) => { const v = n.info?.[k]; return typeof v === 'string' && (cased ? v.includes(text) : v.toLowerCase().includes(text.toLowerCase())); });

export const sizes = new Emitter(); // says 'sized' with a file's id once its picture was measured
const known = new Map(); // id: { content, text }
/** "640 x 480" for a picture. It is '' for other files, and until the picture was read. */
export function dimensions(n) {
  const src = n.type === 'file' && !n.app ? pictureSrc(n.content) : null; if (!src) return '';
  const had = known.get(n.id); if (had?.content === n.content) return had.text;
  const now = { content: n.content, text: '' }; if (known.size > 500) known.clear(); known.set(n.id, now);
  loadImage(src).then((p) => { now.text = `${p.naturalWidth} x ${p.naturalHeight}`; sizes.emit('sized', n.id); }, () => {});
  return '';
}
/** What the Advanced view adds: [property, value] pairs read from the content. */
export function facts(n) {
  if (pictureSrc(n.content)) { const [w, t] = dimensions(n).split(' x '); return w ? [['Width', `${w} pixels`], ['Height', `${t} pixels`]] : []; }
  if (!isText(n.content) || !/\.(txt|md|log|csv|html?|js|css|json|bat|cmd|reg)$/i.test(n.name)) return [];
  const t = n.content, count = (v) => v.toLocaleString('en-US'); return [['Lines', count(t ? t.replace(/\n$/, '').split('\n').length : 0)], ['Words', count(t.trim() ? t.trim().split(/\s+/).length : 0)], ['Characters', count([...t].length)]];
}
