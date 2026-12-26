// An accessible tab strip used by property sheets.
import { h } from './util.js';
let n = 0;
/** defs: [{ id, label, build() }]. Panels are built once, on first view. */
export function tabs(defs, { label, onShow } = {}) {
  const uid = `tabs${++n}`;
  const strip = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label });
  const panel = h('div', { class: 'tabpanel', role: 'tabpanel', id: `${uid}-panel`, tabIndex: 0 });
  const built = new Map();
  let at = null;
  const buttons = defs.map((d) => h('button', { type: 'button', class: 'tab', role: 'tab', id: `${uid}-${d.id}`, 'aria-controls': panel.id, onclick: () => show(d.id) }, d.label));
  function show(id) {
    const i = defs.findIndex((d) => d.id === id);
    if (i < 0 || at === id) return;
    at = id;
    buttons.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; });
    if (!built.has(id)) built.set(id, defs[i].build());
    panel.setAttribute('aria-labelledby', buttons[i].id);
    panel.replaceChildren(...[built.get(id)].flat());
    panel.scrollTop = 0;
    onShow?.(id);
  }
  strip.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: -1 }[e.key];
    if (to === undefined || i < 0) return;
    e.preventDefault();
    const b = buttons.at(to % buttons.length);
    b.focus();
    b.click();
  });
  strip.append(...buttons);
  show(defs[0].id);
  /** Builds every tab again when it is next shown, except the one in view. */
  const forget = () => { for (const id of built.keys()) if (id !== at) built.delete(id); };
  /** Builds every tab again, the one in view included, and keeps the keyboard where it was. */
  const renew = () => {
    const id = at, all = () => [...panel.querySelectorAll('input, select, button, textarea, [tabindex]')], i = all().indexOf(document.activeElement), y = panel.scrollTop;
    built.clear(); at = null; show(id); panel.scrollTop = y; if (i >= 0) (all()[i] || panel).focus({ preventScroll: true });
  };
  return { strip, panel, show, forget, renew, get current() { return at; } };
}
