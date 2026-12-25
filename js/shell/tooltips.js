// Yellow info tips. They take over the browser's own title tips while a mouse is
// over something, and put the title back afterwards.
import { h, clamp } from '../core/util.js';

export function installTooltips() {
  let el = null, text = '', timer = 0, tip = null, warm = 0;
  const hide = () => {
    clearTimeout(timer);
    if (tip) { tip.remove(); tip = null; warm = performance.now(); }
    if (el) { if (!el.title) el.title = text; el = null; }
  };
  const show = (x, y) => {
    if (!el?.isConnected) { hide(); return; }
    if (el.title) { text = el.title; el.removeAttribute('title'); } // changed while the mouse was here
    tip = h('div', { class: 'tooltip', 'aria-hidden': 'true' }, text);
    document.body.append(tip);
    tip.style.left = `${clamp(x + 2, 2, innerWidth - tip.offsetWidth - 2)}px`;
    tip.style.top = `${y + 20 + tip.offsetHeight > innerHeight - 2 ? y - tip.offsetHeight - 6 : y + 20}px`;
    timer = setTimeout(hide, 6000);
  };
  let at = [0, 0];
  addEventListener('pointermove', (e) => { at = [e.clientX, e.clientY]; }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    const next = e.pointerType === 'mouse' ? e.target.closest?.('[title]') : null;
    if (el && el.contains(e.target) && (!next || next === el)) return;
    hide();
    if (!next?.title) return;
    el = next; text = next.title; next.removeAttribute('title');
    timer = setTimeout(() => show(...at), performance.now() - warm < 300 ? 60 : 600);
  });
  for (const t of ['pointerdown', 'keydown', 'wheel', 'blur']) addEventListener(t, hide, { capture: true, passive: true });
  document.documentElement.addEventListener('pointerleave', hide);
}
