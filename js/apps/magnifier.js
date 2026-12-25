// Magnifier: a strip across the top of the screen that shows the part being
// used, enlarged. The strip holds a live copy of the desktop in a frame of the
// same size as the page, so the enlarged text stays sharp.
import { register } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { h, clamp, isEditable } from '../core/util.js';

const MIN = 60;
const EVERY = 100; // ms between looks at what changed

/** Where typing happens in a field, in page coordinates. */
function caretPoint(el, lab) {
  if (el.isContentEditable) {
    const sel = getSelection();
    const r = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
    return r && (r.x || r.y) ? { x: r.x, y: r.y + r.height / 2 } : null;
  }
  let at; try { at = el.selectionEnd; } catch { return null; }
  if (at === null || at === undefined) return null;
  const box = el.getBoundingClientRect(), from = getComputedStyle(el), twin = lab.createElement('div'), mark = lab.createElement('span');
  for (const k of ['font', 'letterSpacing', 'padding', 'border', 'boxSizing', 'textIndent', 'textAlign', 'tabSize']) twin.style[k] = from[k];
  const lines = el.tagName === 'TEXTAREA';
  Object.assign(twin.style, { position: 'absolute', left: '0', top: '0', visibility: 'hidden', width: lines ? `${el.clientWidth + el.clientLeft * 2}px` : 'max-content', whiteSpace: lines && from.whiteSpace !== 'pre' ? 'pre-wrap' : 'pre', overflowWrap: 'break-word' });
  mark.textContent = '\u200b';
  twin.append(el.value.slice(0, at), mark);
  lab.body.append(twin);
  const p = { x: mark.offsetLeft, y: mark.offsetTop + mark.offsetHeight / 2 };
  twin.remove();
  return { x: clamp(box.x + p.x - el.scrollLeft, box.x, box.right), y: clamp(lines ? box.y + p.y - el.scrollTop : box.y + box.height / 2, box.y, box.bottom) };
}

/** The strip itself. Everything it makes belongs to `scope`. */
function openStrip(scope) {
  const root = document.documentElement, desk = document.getElementById('desk');
  const frame = h('iframe', { srcdoc: '<!DOCTYPE html><title>Magnified view</title>', tabIndex: -1, 'aria-hidden': 'true', title: 'Magnified view' });
  const pointer = h('i', { class: 'mag-pointer' });
  const edge = h('div', { class: 'mag-edge', role: 'separator', 'aria-orientation': 'horizontal', 'aria-label': 'Height of the magnified area', tabIndex: 0 });
  const el = h('div', { class: 'magnifier', role: 'region', 'aria-label': 'Magnifier' }, h('div', { class: 'mag-view' }, frame, pointer), edge);
  let at = { x: innerWidth / 2, y: innerHeight / 2 }, mouse = null, stale = true, moved = true, pairs = [];
  const copy = () => frame.contentDocument;

  const tall = () => clamp(settings.get('magHeight'), MIN, Math.max(MIN, Math.round(innerHeight / (innerWidth <= 640 ? 6 : 2))));
  function size() {
    const px = tall();
    el.style.height = `${px}px`;
    root.style.setProperty('--mag-h', `${px}px`);
    frame.style.width = `${innerWidth}px`; frame.style.height = `${innerHeight}px`;
    edge.setAttribute('aria-valuenow', px); edge.setAttribute('aria-valuemin', MIN); edge.setAttribute('aria-valuemax', Math.round(innerHeight / 2));
    dispatchEvent(new Event('resize')); // the desktop is shorter now
    moved = stale = true;
  }
  function aim() {
    moved = false;
    const z = settings.get('magLevel'), w = innerWidth, hh = tall();
    const x = clamp(w / 2 - at.x * z, w - w * z, 0), y = clamp(hh / 2 - at.y * z, hh - innerHeight * z, 0);
    frame.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    pointer.hidden = !mouse;
    if (mouse) pointer.style.transform = `translate(${mouse.x * z + x}px, ${mouse.y * z + y}px) scale(${z})`;
  }
  function paint(from, to) { if (!from.width || !from.height) return; if (to.width !== from.width || to.height !== from.height) { to.width = from.width; to.height = from.height; } const c = to.getContext('2d'); c.clearRect(0, 0, to.width, to.height); try { c.drawImage(from, 0, 0); } catch { /* a canvas that cannot be read stays blank */ } }
  function refresh() {
    stale = false;
    const doc = copy(), twin = desk.cloneNode(true);
    const real = desk.getElementsByTagName('*'), made = twin.getElementsByTagName('*');
    const scrolled = [];
    pairs = [];
    for (let i = 0; i < real.length; i++) {
      const a = real[i], b = made[i];
      if (a.scrollTop || a.scrollLeft) scrolled.push([b, a.scrollLeft, a.scrollTop]);
      if (a.tagName === 'CANVAS') pairs.push([a, b]);
      else if (a.tagName === 'SELECT') b.selectedIndex = a.selectedIndex;
      else if (a.tagName === 'IFRAME') { b.removeAttribute('src'); b.removeAttribute('srcdoc'); } // never load a site twice
      else if (a.tagName === 'AUDIO' || a.tagName === 'VIDEO') { b.removeAttribute('src'); b.removeAttribute('autoplay'); }
      if (a === document.activeElement) b.classList.add('mag-focus');
    }
    for (const { name, value } of root.attributes) if (doc.documentElement.getAttribute(name) !== value) doc.documentElement.setAttribute(name, value);
    doc.body.className = document.body.className;
    twin.inert = true;
    const defs = document.getElementById('icon-defs').cloneNode(true);
    doc.body.replaceChildren(defs, twin);
    for (const [a, b] of pairs) paint(a, b);
    for (const [b, x, y] of scrolled) { b.scrollLeft = x; b.scrollTop = y; }
  }
  function look(p) { if (p) { at = p; moved = true; } }

  scope.on(frame, 'load', () => {
    const doc = copy();
    for (const s of document.head.querySelectorAll('link[rel="stylesheet"], style')) doc.head.append(doc.importNode(s, true));
    // Copies are made many times a second, so nothing in them may start moving.
    const still = doc.createElement('style');
    still.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; } .mag-focus { outline: 1px dotted #000; }';
    doc.head.append(still);
    size();
    const see = new MutationObserver(() => { stale = true; });
    see.observe(desk, { subtree: true, childList: true, characterData: true, attributes: true });
    scope.add(() => see.disconnect());
    for (const t of ['input', 'scroll', 'change', 'focusin']) scope.on(document, t, () => { stale = true; }, { capture: true, passive: true });
    scope.interval(() => { if (document.hidden) return; if (stale) refresh(); else for (const [a, b] of pairs) paint(a, b); }, EVERY);
    scope.loop(() => { if (moved) aim(); });
  });
  scope.on(document, 'pointermove', (e) => { mouse = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY }; if (settings.get('magMouse')) look({ x: e.clientX, y: e.clientY }); else moved = true; }, { capture: true, passive: true });
  scope.on(document, 'pointerdown', (e) => { if (e.pointerType === 'touch' && settings.get('magMouse')) look({ x: e.clientX, y: e.clientY }); }, { capture: true, passive: true });
  scope.on(document, 'focusin', (e) => { if (!settings.get('magFocus') || !e.target.matches(':focus-visible') || el.contains(e.target)) return; const r = e.target.getBoundingClientRect(); look({ x: r.x + Math.min(r.width / 2, 200), y: r.y + Math.min(r.height / 2, 100) }); });
  const typing = () => { const t = document.activeElement; if (settings.get('magText') && t && isEditable(t) && copy()?.body) look(caretPoint(t, copy())); };
  for (const t of ['input', 'keyup']) scope.on(document, t, typing, { capture: true });

  scope.on(edge, 'pointerdown', (e) => { e.preventDefault(); edge.setPointerCapture(e.pointerId); });
  scope.on(edge, 'pointermove', (e) => { if (edge.hasPointerCapture(e.pointerId)) settings.set('magHeight', clamp(Math.round(e.clientY), MIN, Math.max(MIN, Math.round(innerHeight / 2)))); });
  scope.on(edge, 'keydown', (e) => { const d = { ArrowUp: -10, ArrowDown: 10 }[e.key]; if (!d) return; e.preventDefault(); settings.set('magHeight', clamp(tall() + d, MIN, Math.round(innerHeight / 2))); });
  scope.on(settings, 'magHeight', size);
  scope.on(settings, 'magLevel', () => { moved = true; });
  const invert = () => el.classList.toggle('invert', settings.get('magInvert'));
  scope.on(settings, 'magInvert', invert);
  let last = `${innerWidth}x${innerHeight}`;
  scope.on(window, 'resize', () => { const now = `${innerWidth}x${innerHeight}`; if (now !== last) { last = now; size(); } });
  scope.add(() => { el.remove(); root.style.removeProperty('--mag-h'); dispatchEvent(new Event('resize')); });
  invert();
  document.body.append(el);
  size(); // make room at once, so the settings window opens below the strip
}

register({
  id: 'magnifier', name: 'Magnifier', icon: 'magnifier', category: 'Accessories', width: 330, height: 0, minWidth: 280, resizable: false, single: true, keywords: 'accessibility zoom enlarge larger bigger see screen',
  open(win) {
    const s = win.scope;
    let strip = null;
    const showing = (on) => { if (on === !!strip) return; if (on) { strip = s.child('magnified view'); openStrip(strip); } else { strip.dispose(); strip = null; } };
    const check = (key, label) => { const box = h('input', { type: 'checkbox', checked: settings.get(key) }); s.on(box, 'change', () => settings.set(key, box.checked)); return h('label', { class: 'check-row' }, box, ` ${label}`); };
    const level = h('select', { class: 'field', id: `mag-${win.id}`, 'data-autofocus': '' }, Array.from({ length: 9 }, (_, i) => h('option', { value: i + 1, selected: settings.get('magLevel') === i + 1 }, String(i + 1))));
    s.on(level, 'change', () => settings.set('magLevel', Number(level.value)));
    const show = h('input', { type: 'checkbox', checked: true });
    s.on(show, 'change', () => showing(show.checked));
    win.body.append(h('div', { class: 'mag-settings' },
      h('div', { class: 'mag-level' }, h('label', { for: level.id }, 'Magnification level:'), level),
      h('fieldset', null, h('legend', null, 'Tracking'), check('magMouse', 'Follow mouse cursor'), check('magFocus', 'Follow keyboard focus'), check('magText', 'Follow text editing')),
      h('fieldset', null, h('legend', null, 'Presentation'), check('magInvert', 'Invert colors'), h('label', { class: 'check-row' }, show, ' Show Magnifier')),
      h('p', { class: 'hint' }, 'Drag the lower edge of the magnified area to change its height. Close this window to stop Magnifier.'),
      h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'Exit'))));
    showing(true);
  },
});
