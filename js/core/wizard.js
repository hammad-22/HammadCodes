// Back, Next and Cancel, as every XP wizard has them.
import { h } from './util.js';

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
    page.replaceChildren(...step.body); back.disabled = !at; next.textContent = at === steps.length - 1 ? 'Finish' : 'Next';
    if (win.el.contains(document.activeElement) || document.activeElement === document.body) (page.querySelector('input:checked, input, select') || next).focus();
  }
  page.addEventListener('submit', async (e) => {
    e.preventDefault(); if (busy) return; busy = true;
    try { if (step.ok && (await step.ok()) === false) return; if (at < steps.length - 1) { at++; draw(); } else { win.close(); finish(); } } finally { busy = false; }
  });
  win.keys({ Escape: () => win.close() });
  win.body.append(page, h('div', { class: 'button-row' }, back, next, cancel)); draw();
  (page.querySelector('input, select') || next).dataset.autofocus = '';
}
export const radio = (name, value, label, checked, pick) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name, value, checked, onchange: () => pick(value) }), h('span', null, label));
