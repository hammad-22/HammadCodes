// Page Setup, Print Preview and the Font window, shared by the programs that print.
import { h, clamp } from '../core/util.js';
import { settings } from '../core/settings.js';
import { PAPERS, sheetOf, tooWide, codes } from '../core/paper.js';

const DPI = 96;

/** Page Setup. Saves on OK. */
export function pageSetup(os, owner) {
  const p = { ...settings.get('pageSetup') };
  return os.dialogs.modal({ title: 'Page Setup', owner, width: 400, build(win, done) {
    const sample = h('div', { class: 'ps-sample', 'aria-hidden': 'true' }, h('div', null, h('i')));
    const problem = h('p', { class: 'field-error', role: 'alert' });
    const ok = h('button', { type: 'submit', class: 'btn' }, 'OK');
    const draw = () => {
      const [w, hh] = sheetOf(p), k = 96 / 14, page = sample.firstChild, bad = tooWide(p) || !['left', 'right', 'top', 'bottom'].every((s) => p[s] >= 0 && p[s] <= 5);
      Object.assign(page.style, { width: `${w * k}px`, height: `${hh * k}px` });
      if (!bad) Object.assign(page.firstChild.style, { inset: `${p.top * k}px ${p.right * k}px ${p.bottom * k}px ${p.left * k}px` });
      problem.textContent = bad ? 'The margins do not leave enough room to print.' : ''; ok.disabled = bad;
    };
    const id = (k) => `ps-${k}-${win.id}`;
    const paper = h('select', { class: 'field', id: id('paper'), 'data-autofocus': '' }, Object.entries(PAPERS).map(([k, [name, w, hh]]) => h('option', { value: k, selected: k === p.paper }, `${name} (${w} x ${hh} in)`)));
    paper.addEventListener('change', () => { p.paper = paper.value; draw(); });
    const turn = (v, label) => { const r = h('input', { type: 'radio', name: id('turn'), checked: p.landscape === v }); r.addEventListener('change', () => { p.landscape = v; draw(); }); return h('label', { class: 'check-row' }, r, ` ${label}`); };
    const margin = (k, label) => { const f = h('input', { class: 'field', id: id(k), type: 'number', min: 0, max: 5, step: 0.05, value: p[k] }); f.addEventListener('input', () => { p[k] = f.value === '' ? NaN : Number(f.value); draw(); }); return h('div', null, h('label', { for: id(k) }, label), f); };
    const line = (k, label) => { const f = h('input', { class: 'field', id: id(k), value: p[k], maxLength: 100, autocomplete: 'off' }); f.addEventListener('input', () => { p[k] = f.value; }); return h('div', { class: 'ps-line' }, h('label', { for: id(k) }, label), f); };
    win.body.append(h('form', { onsubmit: (e) => { e.preventDefault(); if (ok.disabled) return; settings.set('pageSetup', p); done(p); } }, h('div', { class: 'page-setup' }, sample,
      h('fieldset', null, h('legend', null, 'Paper'), h('div', { class: 'ps-line' }, h('label', { for: paper.id }, 'Size:'), paper)),
      h('div', { class: 'ps-pair' }, h('fieldset', null, h('legend', null, 'Orientation'), turn(false, 'Portrait'), turn(true, 'Landscape')), h('fieldset', null, h('legend', null, 'Margins (inches)'), h('div', { class: 'ps-margins' }, margin('left', 'Left:'), margin('right', 'Right:'), margin('top', 'Top:'), margin('bottom', 'Bottom:')))),
      line('header', 'Header:'), line('footer', 'Footer:'), h('p', { class: 'hint' }, '&f is the file name, &d the date, &t the time and &p the page number.'), problem),
    h('div', { class: 'button-row' }, ok, h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel'))));
    draw();
  } });
}

/** Print Preview: the document cut into sheets by the print stylesheet itself. */
export function printPreview(os, owner, { title, node, page = settings.get('pageSetup'), print }) {
  const [W, H] = sheetOf(page).map((x) => x * DPI), m = Object.fromEntries(['left', 'right', 'top', 'bottom'].map((k) => [k, page[k] * DPI])), wide = W - m.left - m.right, tall = H - m.top - m.bottom, gap = Math.max(m.left, m.right, 20);
  return os.dialogs.modal({ title: `${title} - Print Preview`, owner, width: 660, height: 540, resizable: true, className: 'print-preview', build(win, done) {
    win.min = { w: 300, h: 260 };
    let first = 0, two = false, zoom = 0, count = 1, ready = 0;
    const btn = (label, fn) => h('button', { type: 'button', class: 'btn small', onclick: fn }, label);
    const bPrint = btn('Print...', () => { done(null); print(); }), bNext = btn('Next Page', () => turn(1)), bPrev = btn('Prev Page', () => turn(-1)), bTwo = btn('Two Page', () => { two = !two; layout(); }), bIn = btn('Zoom In', () => { zoom = Math.min(2, zoom + 1); layout(); }), bOut = btn('Zoom Out', () => { zoom = Math.max(0, zoom - 1); layout(); });
    const sheets = h('div', { class: 'pp-sheets', tabIndex: 0, role: 'region', 'aria-label': 'Pages', 'data-autofocus': '' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const make = () => {
      const frame = h('iframe', { srcdoc: '<!DOCTYPE html><title>Page</title>', title: 'Page', tabIndex: -1, style: { width: `${W}px`, height: `${H}px` } }), head = h('div', { class: 'pp-head' }), foot = h('div', { class: 'pp-foot' }), el = h('div', { class: 'pp-sheet' }, frame, head, foot);
      const at = { el, frame, head, foot, root: null };
      frame.addEventListener('load', () => {
        const doc = frame.contentDocument; if (!doc) return;
        const pending = [];
        for (const s of document.head.querySelectorAll('link[rel="stylesheet"], style')) { const c = doc.importNode(s, true); if (c.media === 'print') c.media = 'all'; if (c.tagName === 'LINK') pending.push(new Promise((r) => { c.onload = c.onerror = r; })); doc.head.append(c); }
        const root = doc.createElement('div'); root.id = 'print-root'; root.append(doc.importNode(node, true)); doc.body.append(root);
        Object.assign(root.style, { position: 'absolute', left: `${m.left}px`, top: `${m.top}px`, width: `${wide}px`, height: `${tall}px`, columnWidth: `${wide}px`, columnGap: `${gap}px`, columnFill: 'auto' });
        const clip = doc.createElement('style'); clip.textContent = 'html, body { overflow: hidden !important; margin: 0; }'; doc.head.append(clip);
        at.root = root;
        Promise.all(pending).then(() => { if (win.closed) return; ready++; if (at === pages[0]) count = Math.max(1, Math.round((root.scrollWidth + gap) / (wide + gap))); layout(); });
      });
      return at;
    };
    const pages = [make(), make()];
    const text = (part, n) => codes(part, { file: title }).map((x) => (x.page ? String(n) : x)).join('');
    function turn(d) { first = clamp(first + d * (two ? 2 : 1), 0, count - 1); layout(); }
    function layout() {
      if (win.closed) return;
      const box = sheets.getBoundingClientRect(), side = two ? 2 : 1, fit = Math.min((box.height - 28) / H, (box.width - 16 - 14 * side) / (W * side)), k = [fit, Math.max(fit, 0.7), Math.max(fit, 1.2)][zoom];
      if (first >= count) first = count - 1;
      pages.forEach((p, i) => {
        const n = first + i; p.el.hidden = i >= side || n >= count; if (p.el.hidden) return;
        Object.assign(p.el.style, { width: `${W * k}px`, height: `${H * k}px` }); p.frame.style.transform = `scale(${k})`;
        if (p.root) p.root.style.transform = `translateX(${-n * (wide + gap)}px)`;
        for (const [el, part, y] of [[p.head, page.header, m.top / 2], [p.foot, page.footer, H - m.bottom / 2]]) { el.textContent = text(part, n + 1); el.style.top = `${y * k}px`; el.style.fontSize = `${12 * k}px`; }
      });
      const last = Math.min(count, first + side);
      status.firstChild.textContent = ready ? (last - first > 1 ? `Pages ${first + 1}-${last} of ${count}` : `Page ${first + 1} of ${count}`) : 'Preparing the pages...';
      bPrev.disabled = first === 0; bNext.disabled = first + side >= count; bTwo.disabled = count < 2 && !two; bTwo.textContent = two ? 'One Page' : 'Two Page'; bIn.disabled = zoom === 2; bOut.disabled = zoom === 0;
    }
    win.scope.on(sheets, 'keydown', (e) => { const d = { PageDown: 1, PageUp: -1 }[e.key]; if (d && zoom === 0) { e.preventDefault(); turn(d); } });
    win.scope.on(sheets, 'click', () => { zoom = zoom ? 0 : 2; layout(); });
    const see = new ResizeObserver(layout); see.observe(sheets); win.scope.add(() => see.disconnect());
    sheets.append(...pages.map((p) => p.el));
    win.body.append(h('div', { class: 'toolbar pp-tools', role: 'toolbar', 'aria-label': 'Print Preview' }, bPrint, bNext, bPrev, bTwo, bIn, bOut, btn('Close', () => done(null))), sheets, status);
    layout();
  } });
}

const STYLES = [['Regular', false, false], ['Italic', false, true], ['Bold', true, false], ['Bold Italic', true, true]];
export const POINTS = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
/** The Font window. Resolves { family, points, bold, italic } or null. */
export function chooseFont(os, owner, value, families) {
  const v = { ...value };
  return os.dialogs.modal({ title: 'Font', owner, width: 410, build(win, done) {
    const sample = h('div', { class: 'font-sample' }, 'AaBbYyZz');
    const draw = () => { sample.style.font = `${v.italic ? 'italic ' : ''}${v.bold ? 700 : 400} ${v.points * 96 / 72}px "${v.family}", var(--font-mono)`; };
    const list = (label, options, at, pick) => { const id = `font-${label.replace(/\W/g, '')}-${win.id}`, el = h('select', { class: 'font-list', id, size: 7 }, options.map(([k, text]) => h('option', { value: k, selected: k === at }, text))); el.addEventListener('change', () => { pick(el.value); draw(); }); return h('div', null, h('label', { for: id }, label), el); };
    const kinds = list('Font style:', STYLES.map(([n]) => [n, n]), STYLES.find(([, b, i]) => b === v.bold && i === v.italic)[0], (n) => { [, v.bold, v.italic] = STYLES.find(([x]) => x === n); });
    const names = list('Font:', families.map((f) => [f, f]), v.family, (f) => { v.family = f; }); names.lastChild.dataset.autofocus = '';
    win.body.append(h('form', { onsubmit: (e) => { e.preventDefault(); done(v); } }, h('div', { class: 'font-pick' }, names, kinds, list('Size:', POINTS.map((p) => [String(p), String(p)]), String(v.points), (p) => { v.points = Number(p); })),
      h('fieldset', { class: 'font-box' }, h('legend', null, 'Sample'), sample), h('p', { class: 'hint font-note' }, 'A font that is not on your computer shows as the closest one it has.'),
      h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel'))));
    draw();
  } });
}
