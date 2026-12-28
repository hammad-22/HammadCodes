// Font files the visitor installed. Like their sounds, they live in this browser only.
import { bytesIn } from './user-sounds.js';
import { Emitter } from './util.js';

export const MAX_FONT = 12 * 1024 * 1024, MAX_FONTS = 60;
const KINDS = { 0x00010000: 'TrueType', 0x74727565: 'TrueType', 0x4f54544f: 'OpenType', 0x774f4646: 'Web font', 0x774f4632: 'Web font' };
/** A family name goes into style rules, so it keeps no quotes, brackets or slashes. */
const clean = (t) => t.replace(/[\u0000-\u001f"'\\;{}<>,]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
const styleOf = (t) => ({ bold: /bold|heavy|black/i.test(t), italic: /italic|oblique/i.test(t) });

/** The names inside a .ttf or .otf file: { 1: family, 2: style, 5: version, 0: copyright }. */
function names(view) {
  const out = {}, tables = view.getUint16(4);
  for (let i = 0; i < tables; i++) {
    const at = 12 + i * 16; if (view.getUint32(at) !== 0x6e616d65) continue; // 'name'
    const start = view.getUint32(at + 8), count = view.getUint16(start + 2), text = start + view.getUint16(start + 4);
    for (let k = 0; k < count; k++) {
      const r = start + 6 + k * 12, platform = view.getUint16(r), language = view.getUint16(r + 4), id = view.getUint16(r + 6), size = view.getUint16(r + 8), from = text + view.getUint16(r + 10);
      const wide = platform !== 1, english = platform === 3 ? language === 0x409 : platform === 1 ? language === 0 : true, rank = english ? (platform === 3 ? 3 : 2) : 1;
      if (![0, 1, 2, 5].includes(id) || (out[id]?.rank || 0) >= rank) continue;
      let s = ''; for (let b = 0; b + (wide ? 1 : 0) < size; b += wide ? 2 : 1) s += String.fromCharCode(wide ? view.getUint16(from + b) : view.getUint8(from + b));
      out[id] = { rank, s };
    }
  }
  return Object.fromEntries(Object.entries(out).map(([id, v]) => [id, v.s]));
}

/** What a font file says about itself, or null when it is not a font. */
export function readFont(bytes, file = '') {
  if (bytes.byteLength < 12) return null;
  const view = new DataView(bytes), kind = KINDS[view.getUint32(0)]; if (!kind) return null;
  let n = {}; if (kind !== 'Web font') { try { n = names(view); } catch { /* a cut short name list: the file's own name is used */ } }
  const plain = file.replace(/\.\w+$/, ''), style = styleOf(n[2] ?? plain), family = clean(n[1] || plain.replace(/[-_ ]*(regular|bold|italic|oblique)+$/i, '').replace(/[-_]+/g, ' '));
  return family ? { family, ...style, kind, version: (n[5] || '').replace(/^version\s*/i, '').slice(0, 60), copyright: (n[0] || '').slice(0, 300) } : null;
}
export const faceName = (f) => [f.family, f.bold && 'Bold', f.italic && 'Italic'].filter(Boolean).join(' ');

class UserFonts extends Emitter {
  /** full name -> { family, bold, italic, kind, version, copyright, file, bytes } */
  files = new Map();
  #faces = new Map();
  #disk = bytesIn('xp-fonts', 'fonts');
  ready = this.#load();
  async #load() {
    for (const [key, f] of await this.#disk.all()) { try { await this.#use(key, f); this.files.set(key, f); } catch { /* this browser cannot use it any more */ } }
    if (this.files.size) this.emit('change');
  }
  async #use(key, f) {
    const face = new FontFace(f.family, f.bytes, { weight: f.bold ? '700' : '400', style: f.italic ? 'italic' : 'normal' });
    await face.load(); document.fonts.add(face); this.#faces.set(key, face);
  }
  families() { return [...new Set([...this.files.values()].map((f) => f.family))]; }
  /** Every file of one family, the plain one first. */
  of(family) { return [...this.files].filter(([, f]) => f.family === family).sort((a, b) => a[0].length - b[0].length).map(([, f]) => f); }
  /** Returns whether the font will still be here next visit. Throws when the browser cannot read it. */
  async add(font) { const key = faceName(font); await this.#use(key, font); this.files.set(key, font); this.emit('change'); return this.#disk.put(key, font); }
  async remove(family) {
    for (const [key, f] of [...this.files]) if (f.family === family) { document.fonts.delete(this.#faces.get(key)); this.#faces.delete(key); this.files.delete(key); await this.#disk.remove(key); }
    this.emit('change');
  }
  clear() { return this.#disk.clear(); }
}
export const userFonts = new UserFonts();
/** A program's own list of fonts, with the installed ones in their places. */
export const withInstalled = (list) => [...new Set([...list, ...userFonts.families()])].sort((a, b) => a.localeCompare(b));
