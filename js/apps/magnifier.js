// Magnifier: a strip across the top of the screen that shows the part being
// used, enlarged. The strip holds a live copy of the desktop in a frame of the
// same size as the page, so the enlarged text stays sharp.
import { register } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { h, clamp, isEditable } from '../core/util.js';
import { mirror } from '../shell/mirror.js';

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
  const root = document.documentElement;
  const frame = h('iframe', { srcdoc: '<!DOCTYPE html><title>Magnified view</title>', tabIndex: -1, 'aria-hidden': 'true', title: 'Magnified view' });
  const pointer = h('i', { class: 'mag-pointer' });
  const edge = h('div', { class: 'mag-edge', role: 'separator', 'aria-orientation': 'horizontal', 'aria-label': 'Height of the magnified area', tabIndex: 0 });
  const el = h('div', { class: 'magnifier', role: 'region', 'aria-label': 'Magnifier' }, h('div', { class: 'mag-view' }, frame, pointer), edge);
  let at = { x: innerWidth / 2, y: innerHeight / 2 }, mouse = null, moved = true;
  const copy = () => frame.contentDocument;

  const tall = () => clamp(settings.get('magHeight'), MIN, Math.max(MIN, Math.round(innerHeight / (innerWidth <= 640 ? 6 : 2))));
  function size() {
    const px = tall();
    el.style.height = `${px}px`;
    root.style.setProperty('--mag-h', `${px}px`);
    frame.style.width = `${innerWidth}px`; frame.style.height = `${innerHeight}px`;
    edge.setAttribute('aria-valuenow', px); edge.setAttribute('aria-valuemin', MIN); edge.setAttribute('aria-valuemax', Math.round(innerHeight / 2));
    dispatchEvent(new Event('resize')); // the desktop is shorter now
    moved = true; twin?.touch();
  }
  function aim() {
    moved = false;
    const z = settings.get('magLevel'), w = innerWidth, hh = tall();
    const x = clamp(w / 2 - at.x * z, w - w * z, 0), y = clamp(hh / 2 - at.y * z, hh - innerHeight * z, 0);
    frame.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    pointer.hidden = !mouse;
    if (mouse) pointer.style.transform = `translate(${mouse.x * z + x}px, ${mouse.y * z + y}px) scale(${z})`;
  }
  function look(p) { if (p) { at = p; moved = true; } }

  const twin = mirror(scope, frame, { every: EVERY, ready: () => { size(); scope.loop(() => { if (moved) aim(); }); } });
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
