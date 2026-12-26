// Still pictures of open windows, for Desktop Manager and Alt+Tab. A picture is
// a copy of the page's own elements that nothing can press, read out or run.
import { h } from '../core/util.js';

const FIELDS = 'input, textarea, select, canvas, video, iframe, [id], [name]';
/** A copy of an element, and `settle()`, which puts its lists back where they were scrolled once it is on the page. */
export function copyOf(el) {
  const copy = el.cloneNode(true), scrolled = [];
  const from = [el, ...el.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
  from.forEach((a, i) => {
    const b = to[i];
    if (a.scrollTop || a.scrollLeft) scrolled.push([b, a.scrollLeft, a.scrollTop]);
    if (!a.matches(FIELDS)) return;
    // Ids and names must stay unique: a copied radio button would switch off the real one.
    b.removeAttribute('id'); b.removeAttribute('name'); b.removeAttribute('data-autofocus');
    if (a.matches('canvas')) { if (a.width && a.height) try { b.getContext('2d').drawImage(a, 0, 0); } catch { /* the picture stays blank */ } } else if (a.matches('iframe')) b.replaceWith(h('div', { class: a.className, style: { background: '#fff', width: `${a.offsetWidth}px`, height: `${a.offsetHeight}px` } }));
    else if (a.matches('video')) { b.removeAttribute('autoplay'); b.removeAttribute('src'); } else if (a.matches('textarea, input:not([type="file"])')) { b.value = a.value; if ('checked' in a) b.checked = a.checked; } else if (a.matches('select')) b.selectedIndex = a.selectedIndex;
  });
  copy.setAttribute('aria-hidden', 'true'); copy.inert = true;
  return { el: copy, settle: () => { for (const [b, x, y] of scrolled) { b.scrollLeft = x; b.scrollTop = y; } } };
}
/** A window at its own size, even while it is minimized or on another desktop. */
export function pictureOf(w) {
  const c = copyOf(w.el);
  c.el.hidden = false; c.el.classList.add('snapshot');
  return c;
}
