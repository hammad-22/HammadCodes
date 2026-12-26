// The list that drops from an address bar while someone types in it.
import { h } from '../core/util.js';
let made = 0;
/** @param find  what was typed -> [{ url, name }]   @param go  called with a chosen address */
export function suggest(input, scope, { find, go }) {
  const id = `sg${++made}`, list = h('div', { class: 'suggest', role: 'listbox', id, 'aria-label': 'Suggestions', hidden: true }); let at = -1, typed = '', items = [];
  Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-controls': id, 'aria-expanded': 'false' }).forEach(([k, v]) => input.setAttribute(k, v));
  const close = () => { list.hidden = true; at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const mark = () => { [...list.children].forEach((o, i) => o.setAttribute('aria-selected', String(i === at))); if (at < 0) input.removeAttribute('aria-activedescendant'); else { input.setAttribute('aria-activedescendant', `${id}-${at}`); list.children[at].scrollIntoView({ block: 'nearest' }); } input.value = at < 0 ? typed : items[at].url; };
  scope.on(input, 'input', () => {
    typed = input.value; items = find(typed); at = -1; if (!items.length) { close(); return; }
    list.replaceChildren(...items.map((x, i) => h('div', { role: 'option', id: `${id}-${i}`, 'aria-selected': 'false', dataset: { i } }, h('span', null, x.url), x.name ? h('small', null, x.name) : null)));
    list.hidden = false; list.scrollTop = 0; input.setAttribute('aria-expanded', 'true'); input.removeAttribute('aria-activedescendant');
  });
  // These come before the bar's own keys, which take over once the list is closed.
  scope.on(input, 'keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = items.length + 1; at = ((at + 1 + (e.key === 'ArrowDown' ? 1 : -1) + n) % n) - 1; mark(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); input.value = typed; close(); } else if (e.key === 'Enter' || e.key === 'Tab') close();
  }, { capture: true });
  scope.on(list, 'pointerdown', (e) => { e.preventDefault(); }); scope.on(list, 'click', (e) => { const o = e.target.closest('[role="option"]'); if (o) { const { url } = items[+o.dataset.i]; close(); go(url); } });
  scope.on(input, 'blur', close);
  return { el: list, close };
}
