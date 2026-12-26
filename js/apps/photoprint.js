// Photo Printing Wizard: several pictures on a sheet, printed through the browser.
import { register } from '../core/registry.js';
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { wizard } from '../core/wizard.js';
import { picturePicker } from './picture-picker.js';
import { PAPERS } from '../core/paper.js';
import { EDGE, LAYOUTS, frames, paginate, printable, turned } from '../core/photo-layouts.js';

const inch = (v) => `${Math.round(v * 1000) / 1000}in`;
/** One sheet. The same drawing is shown small in the wizard and printed. */
function sheet(pics, layout, paper) {
  const [W, H] = printable(paper);
  return h('section', { class: 'photo-sheet', style: { position: 'relative', overflow: 'hidden', width: inch(W), height: inch(H - 0.02) } }, frames(layout, paper).slice(0, pics.length).map((f, i) => {
    const p = pics[i], gap = layout.size ? 0 : layout.names ? 0.08 : 0, text = layout.names ? 0.2 : 0, w = f.w - gap * 2, hh = f.h - gap * 2 - text, turn = !layout.names && turned(p, f), [iw, ih] = turn ? [hh, w] : [w, hh];
    return h('figure', { style: { position: 'absolute', margin: 0, left: inch(f.x + gap), top: inch(f.y + gap), width: inch(w), height: inch(f.h - gap * 2), overflow: 'hidden' } },
      h('img', { src: p.src, alt: p.name, style: { position: 'absolute', left: inch((w - iw) / 2), top: inch((hh - ih) / 2), width: inch(iw), height: inch(ih), objectFit: layout.size ? 'cover' : 'contain', transform: turn ? 'rotate(90deg)' : '' } }),
      layout.names ? h('figcaption', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, font: '8pt/0.18in Tahoma, sans-serif', textAlign: 'center', color: '#000', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, p.name) : null);
  }));
}

register({
  id: 'photoprint', name: 'Photo Printing Wizard', icon: 'print', category: null, width: 540, height: 450, minWidth: 300, minHeight: 380, keywords: 'print pictures photos contact sheet wallet',
  open(win, args, os) {
    const pick = picturePicker(win, os, args), { pics, chosen } = pick;
    let layout = LAYOUTS[0], at = 0, paper = settings.get('pageSetup').paper;
    const small = (label, fn) => h('button', { type: 'button', class: 'btn', onclick: fn }, label);

    const papers = h('select', { class: 'field', id: `pw-p-${win.id}`, onchange: () => { paper = papers.value; } }, Object.entries(PAPERS).map(([k, [name, w, hh]]) => h('option', { value: k, selected: k === paper }, `${name} (${w} x ${hh} in)`)));
    const kinds = h('select', { class: 'field', size: 7, id: `pw-l-${win.id}`, onchange: () => { layout = LAYOUTS[kinds.selectedIndex]; at = 0; draw(); } }, LAYOUTS.map((l, i) => h('option', { value: l.id, selected: !i }, l.name)));
    const times = h('input', { class: 'field', type: 'number', min: 1, max: 20, value: 1, id: `pw-t-${win.id}`, oninput: () => { at = 0; draw(); } });
    const view = h('div', { class: 'pw-view', role: 'img' }), where = h('span', { role: 'status' }), note = h('p', { class: 'hint' });
    const prev = small('Previous', () => { at--; draw(); }), next = small('Next page', () => { at++; draw(); });
    const pages = () => paginate(chosen(), frames(layout, paper).length, Math.min(20, Math.max(1, Math.floor(times.valueAsNumber) || 1)));
    function draw() {
      const all = pages(), [W, H] = printable(paper); at = Math.min(at, all.length - 1); if (at < 0) return;
      const k = Math.min(190 / (W + EDGE * 2), 226 / (H + EDGE * 2)) / 96, s = sheet(all[at], layout, paper);
      Object.assign(s.style, { transform: `scale(${k})`, transformOrigin: '0 0', left: `${EDGE * 96 * k}px`, top: `${EDGE * 96 * k}px`, position: 'absolute' });
      Object.assign(view.style, { width: `${(W + EDGE * 2) * 96 * k}px`, height: `${(H + EDGE * 2) * 96 * k}px` });
      view.replaceChildren(s); view.setAttribute('aria-label', `Preview: ${layout.name}, ${all[at].length} on this page`);
      where.textContent = `Page ${at + 1} of ${all.length}`; note.textContent = layout.note; prev.disabled = !at; next.disabled = at >= all.length - 1;
    }
    const label = (el, text) => h('label', { for: el.id }, text);
    wizard(win, [
      () => [h('h2', null, 'Welcome to the Photo Printing Wizard'), h('p', null, 'This wizard helps you print pictures from this desktop.'), h('p', null, pics.length ? 'You choose the pictures, the paper and how many go on a page.' : 'There are no pictures in this folder. Open a folder with pictures and try again.')],
      () => pick.step('Only the pictures with a check mark are printed.', 'There is nothing to print here.'),
      () => [h('h2', null, 'Printing Options'), label(papers, 'Paper size:'), papers, h('p', null, 'The print window of your browser opens at the end. Choose your printer there, or save the pages as a PDF.'), h('p', { class: 'hint' }, 'Photo paper and the best quality setting give the best prints.')],
      () => { draw(); return [h('h2', null, 'Layout Selection'), h('div', { class: 'pw-layout' }, h('div', null, label(kinds, 'Available layouts:'), kinds, note, label(times, 'Number of times to use each picture:'), times), h('div', null, view, h('div', { class: 'pw-row' }, prev, where, next)))]; },
      () => { const n = pages().length; return [h('h2', null, 'Ready to print'), h('p', null, `${chosen().length} picture${chosen().length === 1 ? '' : 's'}, ${layout.name}, on ${n} page${n === 1 ? '' : 's'} of ${PAPERS[paper][0]} paper.`), h('p', null, 'To open the print window, click Finish.')]; },
    ], () => {
      const page = { paper, landscape: false, left: EDGE, right: EDGE, top: EDGE, bottom: EDGE, header: '', footer: '' };
      os.print(h('article', { class: 'photo-print' }, pages().map((p) => sheet(p, layout, paper))), 'Pictures', 'web', page);
    });
  },
});
