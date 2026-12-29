// Balloon notifications: one at a time, queued, paused while hovered or focused.
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { play } from '../core/sound.js';

export function createBalloons(anchor) {
  const queue = [];
  let current = null;
  const live = document.getElementById('announcer');

  function next() {
    if (current || !queue.length) return;
    const { title, text, icon: ic = 'info', action, sound = 'notify', ms = 9000 } = queue.shift();
    let left = ms, startAt = 0, timer = 0;
    const close = h('button', { type: 'button', class: 'balloon-close', 'aria-label': 'Close notification', onclick: (e) => { e.stopPropagation(); dismiss(); } }, '×');
    const body = h(action ? 'button' : 'div', { class: 'balloon-text', type: action ? 'button' : null, onclick: action ? () => { dismiss(); action(); } : null }, h('strong', null, title), h('span', null, text));
    const el = h('div', { class: 'balloon' }, icon(ic, 32), body, close);
    const run = () => { startAt = performance.now(); timer = setTimeout(dismiss, left); };
    const hold = () => { clearTimeout(timer); left = Math.max(1500, left - (performance.now() - startAt)); };
    function dismiss() { clearTimeout(timer); el.remove(); removeEventListener('resize', place); current = null; setTimeout(next, 250); }
    const place = () => { const r = anchor().getBoundingClientRect(); el.style.right = `${Math.max(6, innerWidth - r.right - 6)}px`; el.style.bottom = `${innerHeight - r.top + 10}px`; };
    for (const t of ['pointerenter', 'focusin']) el.addEventListener(t, hold);
    for (const t of ['pointerleave', 'focusout']) el.addEventListener(t, run);
    addEventListener('resize', place);
    document.getElementById('overlays').append(el);
    place();
    live.textContent = `${title}. ${text}`;
    if (sound === 'notify') play(sound);
    current = { dismiss };
    run();
  }
  return {
    show(o) {
      if (o.sound && o.sound !== 'notify') play(o.sound); // tied to what happened, so it does not wait for its turn
      if (!settings.get('balloonTips')) return; if (queue.length < 5) queue.push(o); next();
    },
    dismiss() { current?.dismiss(); },
    clear() { queue.length = 0; current?.dismiss(); },
  };
}
