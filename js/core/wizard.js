// Back, Next and Cancel, as every XP wizard has them.
import { h } from './util.js';
import { icon } from './icons.js';

/** Dresses a page: the first and last have the blue side panel, the others a title strip. */
export function dress(page, cover, name, back, next) {
  back.classList.add('wizard-back'); next.classList.toggle('wizard-next', next.textContent === 'Next');
  page.classList.toggle('cover', cover); page.scrollTop = 0;
  page.prepend(h('div', { class: 'wizard-art', 'aria-hidden': 'true' }, icon(name, cover ? 64 : 32)));
}

/**
 * Each step is a function returning its content, or { body, ok() }: ok() may
 * return false (or a promise of it) to stay on the page. finish() runs last.
 */
export function wizard(win, steps, finish) {
  const button = (label, fn, extra = {}) => h('button', { type: 'button', class: 'btn', onclick: fn, ...extra }, label);
  const page = h('form', { class: 'wizard' }), back = button('Back', () => { at--; draw(); }), next = button('Next', () => page.requestSubmit(), { class: 'btn default' }), cancel = button('Cancel', () => win.close());
  let at = 0, step = null, busy = false;
  function draw() {
    const made = steps[at](); step = made.body ? made : { body: made };
    page.replaceChildren(...step.body); back.disabled = !at; next.textContent = at === steps.length - 1 ? 'Finish' : 'Next'; dress(page, !at || at === steps.length - 1, win.iconName, back, next);
    if (win.el.contains(document.activeElement) || document.activeElement === document.body) (page.querySelector('input:checked, input, select') || next).focus();
  }
  page.addEventListener('submit', async (e) => {
    e.preventDefault(); if (busy) return; busy = true;
    try {
      const said = step.ok?.(); let go = said;
      if (said?.then) { next.disabled = true; try { go = await said; } finally { next.disabled = false; if (document.activeElement === document.body) next.focus(); } } // a press while a page is still working would be lost
      if (go === false) return;
      if (at < steps.length - 1) { at++; draw(); } else { win.close(); finish(); } } finally { busy = false; }
  });
  win.keys({ Escape: () => win.close() });
  win.body.append(page, h('div', { class: 'button-row' }, back, next, cancel)); draw();
  (page.querySelector('input, select') || next).dataset.autofocus = '';
}
export const radio = (name, value, label, checked, pick) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name, value, checked, onchange: () => pick(value) }), h('span', null, label));
