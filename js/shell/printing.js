// Printing. Whatever is printed is copied into #print-root, which is the only
// thing the print stylesheet shows. With nothing prepared, the resume prints.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { services } from '../core/services.js';
import { pageRule } from '../core/paper.js';
import { PrintQueue, installPrintTray } from './printqueue.js';
import { resumeDocument } from '../apps/resume-view.js';

let prepared = null, rule = '';
export function installPrinting(os) {
  os.printQueue = new PrintQueue({ web: toBrowser, text: ({ node, title }) => toFile(node, title) }); installPrintTray(os);
  const root = document.getElementById('print-root');
  addEventListener('beforeprint', () => { root.replaceChildren(prepared || resumeDocument()); if (prepared && rule) root.append(h('style', null, rule)); });
  addEventListener('afterprint', () => { root.replaceChildren(); prepared = null; rule = ''; });
  /** Prints through the browser, or into a text file when that printer is chosen. */
  os.print = (node, title = '', printer = null, page = null) => {
    if (!services.running('spooler')) { os.dialogs.error('Windows cannot print because the Print Spooler service is not running. You can start it in Services, under Administrative Tools.', 'Print'); return; }
    const { text, def } = settings.get('printers');
    if ((printer || def) === 'text' && text && node && !node.querySelector('img')) { os.printQueue.add('text', title, node); return; }
    os.printQueue.add('web', title || (node ? '' : 'Resume'), node, page);
  };
  function toBrowser({ node, title, page }) {
    prepared = node || null;
    rule = page ? pageRule(page, { file: title }) : node?.matches('.print-text, .wp-print') ? pageRule(settings.get('pageSetup'), { file: title }) : ''; // Page Setup is for documents; the resume and pictures have their own
    try { window.print(); } catch { os.dialogs.error('This browser cannot print from here. Use the browser menu instead.', 'Print'); }
  }
  function toFile(node, title) {
    const page = h('div', { class: 'print-measure', 'aria-hidden': 'true' }, node); document.body.append(page); // line breaks only exist once it is laid out
    const text = page.innerText.trim(); page.remove();
    const name = `${(title || node.querySelector('h1, h2')?.textContent || 'Document').replace(/[\\/:*?"<>|]/g, ' ').replace(/\.\w{1,4}$/, '').trim().slice(0, 60) || 'Document'} (printed).txt`;
    try {
      const file = os.vfs.create('documents', { name, type: 'file', content: `${text}\n` }, { unique: true });
      os.notify({ title: 'Printing complete', icon: 'print', sound: 'print', text: `"${file.name}" is in My Documents. Click here to open it.`, action: () => os.files.open(file) });
    } catch (err) { os.dialogs.error(err.message, 'Print'); }
  }
  os.printText = (title, text) => os.print(h('article', { class: 'print-text' }, h('h1', null, title), h('pre', null, text)), title);
}
