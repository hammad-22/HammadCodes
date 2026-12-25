// Printing. Whatever is printed is copied into #print-root, which is the only
// thing the print stylesheet shows. With nothing prepared, the resume prints.
import { h, loadImage } from '../core/util.js';
import { resumeDocument } from '../apps/resume-view.js';

let prepared = null;
export function installPrinting(os) {
  const root = document.getElementById('print-root');
  addEventListener('beforeprint', () => { root.replaceChildren(prepared || resumeDocument()); });
  addEventListener('afterprint', () => { root.replaceChildren(); prepared = null; });
  os.print = (node) => {
    prepared = node || null;
    try { window.print(); } catch { os.dialogs.error('This browser cannot print from here. Use the browser menu instead.', 'Print'); }
  };
  os.printPicture = async (title, src) => { try { await loadImage(src); os.print(h('article', { class: 'print-picture' }, h('img', { src, alt: title }))); } catch (err) { os.dialogs.error(err.message, 'Print'); } };
  os.printText = (title, text) => os.print(h('article', { class: 'print-text' }, h('h1', null, title), h('pre', null, text)));
}
