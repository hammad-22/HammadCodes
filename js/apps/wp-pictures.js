// Pictures in a WordPad document: putting them in, selecting, resizing and measuring them.
import { h, loadImage, pickFiles, readAsDataURL } from '../core/util.js';
import { pictureSrc } from '../core/pictures.js';
import { PIC, picture } from '../core/rtf.js';

const PX = 96, SHOWN = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg'];
/** One picture on the page. The size is kept beside the style, which a narrow page may shrink. */
export const pictureNode = ({ src, w, h: tall }) => h('img', { class: 'wp-pic', src, alt: 'Picture', draggable: false, dataset: { w, h: tall }, style: { width: `${w}px`, aspectRatio: `${w} / ${tall}` } });
export const pictureRun = (img) => (PIC.test(img.getAttribute('src') || '') ? picture(img.getAttribute('src'), +img.dataset.w || img.width, +img.dataset.h || img.height) : null);

/** A PNG or a JPEG of a sensible size, since a document keeps every byte twice over. */
async function fit(src, max = 1000) {
  const img = await loadImage(src), w = img.naturalWidth || 300, tall = img.naturalHeight || 150, k = Math.min(1, max / Math.max(w, tall));
  if (k === 1 && PIC.test(src) && src.length < 700_000) return { src, w, h: tall };
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(tall * k)); const x = c.getContext('2d');
  x.drawImage(img, 0, 0, c.width, c.height); let out = c.toDataURL('image/png');
  if (out.length > 400_000) { x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', 0.86); }
  return { src: out, w: c.width, h: c.height };
}

export function pictures(win, os, page, { exec, back }) {
  const s = win.scope, { dialogs } = os, sorry = () => dialogs.error('WordPad cannot read that picture.', 'WordPad', win);
  const put = (nodes) => exec('insertHTML', h('div', null, nodes).innerHTML);
  async function add(src) {
    let p; try { p = await fit(src); } catch { if (!win.closed) sorry(); return; }
    if (win.closed) return;
    const k = Math.min(1, Math.max(60, Math.min(6 * PX, page.clientWidth - 28)) / p.w); put(pictureNode(picture(p.src, p.w * k, p.h * k).pic));
  }
  const addFile = async (f) => { if (f.size > 20_000_000) { dialogs.error('That picture is larger than 20 MB, which is too big for WordPad.', 'WordPad', win); return; } let src; try { src = await readAsDataURL(f); } catch { sorry(); return; } await add(src); };
  const fromDisk = async () => { const r = await dialogs.file({ mode: 'open', owner: win, folder: 'pictures', filters: [{ label: 'Pictures', exts: SHOWN }] }), src = r && pictureSrc(r.node.content); if (!r || win.closed) return; if (src) await add(src); else sorry(); };
  const fromComputer = async () => { const [f] = await pickFiles('image/*'); if (f && !win.closed) await addFile(f); };
  /** What was copied from a WordPad page: its words, and its pictures where they stood. False when there are none. */
  function fromHtml(html) {
    const d = new DOMParser().parseFromString(html, 'text/html'), out = [], has = [...d.images].some(pictureRun); if (!has) return false;
    const walk = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
    while ((n = walk.nextNode())) { if (n.nodeType === 3) { if (n.data.trim() || !n.data.includes('\n')) out.push(document.createTextNode(n.data)); } else if (n.tagName === 'IMG') { const r = pictureRun(n); if (r) out.push(pictureNode(r.pic)); } else if (n.tagName === 'BR' || (n.tagName === 'P' && out.length)) out.push(h('br')); }
    put(out); return true;
  }

  // The frame around the selected picture. It lies over the page, so it is never part of the document.
  const grips = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((k) => h('i', { class: k, dataset: { k } })), frame = h('div', { class: 'wp-frame', hidden: true, 'aria-hidden': 'true' }, grips);
  const picked = () => { const sel = getSelection(); if (!sel.rangeCount || sel.isCollapsed || !page.contains(sel.anchorNode) || sel.toString().trim()) return null; const r = sel.getRangeAt(0), hit = [...page.querySelectorAll('img')].filter((i) => r.intersectsNode(i)); return hit.length === 1 ? hit[0] : null; };
  let at = null, drag = false;
  function place() {
    if (drag) return; if (!at || !page.contains(at)) { at = null; frame.hidden = true; return; }
    const a = at.getBoundingClientRect(), b = page.getBoundingClientRect(), k = b.width / page.offsetWidth || 1;
    frame.hidden = false; Object.assign(frame.style, { left: `${(a.left - b.left) / k}px`, top: `${(a.top - b.top) / k}px`, width: `${a.width / k}px`, height: `${a.height / k}px` });
  }
  const choose = (img) => { const r = document.createRange(); r.selectNode(img); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); at = img; place(); };
  /** A new size goes in as an edit, so Undo takes it back. */
  function resize(img, w, tall) {
    const all = () => [...page.querySelectorAll('img')], i = all().indexOf(img), run = pictureRun(img); if (!run) return;
    page.focus(); choose(img); put(pictureNode(picture(run.pic.src, w, tall).pic)); const now = all()[i]; if (now) choose(now);
  }
  s.on(document, 'selectionchange', () => { if (page.contains(getSelection().anchorNode)) { at = picked(); place(); } });
  s.on(page, 'click', (e) => { if (e.target.tagName === 'IMG') choose(e.target); });
  s.on(page, 'dblclick', (e) => { if (e.target.tagName === 'IMG') { e.preventDefault(); choose(e.target); properties(); } });
  s.on(page, 'dragstart', (e) => { if (e.target.tagName === 'IMG') e.preventDefault(); });
  s.on(page, 'scroll', place); s.on(page, 'input', place); s.on(page, 'load', place, true);
  for (const g of grips) s.on(g, 'pointerdown', (e) => {
    if (e.button || !at) return; e.preventDefault(); e.stopPropagation(); g.setPointerCapture(e.pointerId); drag = true;
    const k = g.dataset.k, w = frame.offsetWidth, tall = frame.offsetHeight, scale = page.getBoundingClientRect().width / page.offsetWidth || 1, x0 = e.clientX, y0 = e.clientY; let nw = w, nh = tall;
    const move = (ev) => {
      const dx = (ev.clientX - x0) / scale * (k.includes('w') ? -1 : k.includes('e') ? 1 : 0), dy = (ev.clientY - y0) / scale * (k.includes('n') ? -1 : k.includes('s') ? 1 : 0);
      if (k.length === 2) { const f = Math.max(8 / Math.min(w, tall), Math.abs(dx / w) > Math.abs(dy / tall) ? 1 + dx / w : 1 + dy / tall); nw = w * f; nh = tall * f; } else { nw = Math.max(8, w + dx); nh = Math.max(8, tall + dy); }
      frame.style.width = `${nw}px`; frame.style.height = `${nh}px`; if (k.includes('w')) frame.style.translate = `${w - nw}px ${k.includes('n') ? tall - nh : 0}px`; else if (k.includes('n')) frame.style.translate = `0 ${tall - nh}px`;
    };
    const up = (ev) => { g.removeEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) g.removeEventListener(t, up); drag = false; frame.style.translate = ''; if (ev.type === 'pointerup' && (nw !== w || nh !== tall)) resize(at, nw, nh); else place(); };
    g.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) g.addEventListener(t, up);
  });

  async function properties() {
    back(); const img = picked() || at; if (!img) return; const run = pictureRun(img); if (!run) return; const { w, h: tall } = run.pic, inches = (n) => Math.round(n / PX * 100) / 100;
    const got = await dialogs.modal({ title: 'Object Properties', owner: win, width: 290, build(d, done) {
      const field = (id, v) => h('input', { class: 'field', id: `wo-${id}-${d.id}`, type: 'number', min: 0.09, max: 20.8, step: 0.01, value: inches(v) }), fw = field('w', w), fh = field('h', tall), keep = h('input', { type: 'checkbox', checked: true }); fw.dataset.autofocus = '';
      fw.addEventListener('input', () => { if (keep.checked && fw.valueAsNumber > 0) fh.value = Math.round(fw.valueAsNumber * tall / w * 100) / 100; }); fh.addEventListener('input', () => { if (keep.checked && fh.valueAsNumber > 0) fw.value = Math.round(fh.valueAsNumber * w / tall * 100) / 100; });
      d.body.append(h('form', { onsubmit: (e) => { e.preventDefault(); done({ w: fw.valueAsNumber === inches(w) ? w : fw.valueAsNumber * PX, h: fh.valueAsNumber === inches(tall) ? tall : fh.valueAsNumber * PX }); } }, h('div', { class: 'wp-para' }, h('fieldset', null, h('legend', null, 'Size (inches)'), h('div', { class: 'nv-grid' }, h('label', { for: fw.id }, 'Width:'), fw, h('label', { for: fh.id }, 'Height:'), fh), h('label', { class: 'check-row' }, keep, h('span', null, 'Keep the shape')))), h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), dialogs.button('Cancel', () => done(null)))));
    } });
    if (got && !win.closed && page.contains(img)) resize(img, got.w, got.h);
  }
  return { frame, place, add, addFile, fromDisk, fromComputer, fromHtml, properties, picked: () => at };
}
