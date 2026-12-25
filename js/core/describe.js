// What a screen reader says about a control: its name, what it is, and its state.
const KINDS = { button: 'button', link: 'link', checkbox: 'check box', radio: 'radio button', tab: 'tab', menuitem: 'menu item', menuitemcheckbox: 'menu item', menuitemradio: 'menu item', option: 'item', listbox: 'list', slider: 'slider', textbox: 'edit', combobox: 'combo box', treeitem: 'tree item', tree: 'tree', switch: 'switch', spinbutton: 'spin box', separator: 'splitter', application: 'game', region: 'area', grid: 'grid', gridcell: 'cell', summary: 'group' };
const tidy = (s = '') => s.replace(/\s+/g, ' ').trim();

function kindOf(el) {
  const role = el.getAttribute('role');
  if (role) return role;
  if (el.isContentEditable) return 'textbox';
  switch (el.tagName) {
    case 'BUTTON': return 'button';
    case 'A': return 'link';
    case 'TEXTAREA': return 'textbox';
    case 'SELECT': return el.size > 1 ? 'listbox' : 'combobox';
    case 'SUMMARY': return 'summary';
    case 'INPUT': return { checkbox: 'checkbox', radio: 'radio', range: 'slider', number: 'spinbutton', button: 'button', submit: 'button', color: 'button' }[el.type] || 'textbox';
    default: return '';
  }
}
const words = (el) => { const copy = el.cloneNode(true); for (const x of copy.querySelectorAll('[aria-hidden="true"], svg, input, select, textarea')) x.remove(); return tidy(copy.textContent); };

/** The name of a control, the way assistive technology finds it. */
export function nameOf(el) {
  const by = el.getAttribute('aria-labelledby');
  if (by) { const t = tidy(by.split(/\s+/).map((id) => el.ownerDocument.getElementById(id)?.textContent || '').join(' ')); if (t) return t; }
  const label = el.getAttribute('aria-label') || (el.labels?.[0] ? words(el.labels[0]) : '');
  if (label) return tidy(label).replace(/:$/, '');
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable) return tidy(el.title || el.placeholder || '');
  return words(el) || tidy(el.title || el.querySelector?.('img[alt]')?.alt || '');
}

/** One sentence about a control, such as "Use ToggleKeys, check box, checked". */
export function describe(el) {
  if (!el || el === el.ownerDocument.body) return '';
  const active = el.getAttribute('aria-activedescendant'), item = active && el.ownerDocument.getElementById(active);
  if (item) return describe(item);
  const kind = kindOf(el), out = [nameOf(el).slice(0, 300), KINDS[kind] || ''], is = (k) => el.getAttribute(`aria-${k}`);
  if (kind === 'checkbox' || kind === 'radio' || is('checked')) out.push((el.checked ?? is('checked') === 'true') ? 'checked' : 'not checked');
  if (is('pressed') === 'true') out.push('pressed');
  if ((kind === 'tab' || kind === 'option' || kind === 'treeitem') && is('selected') === 'true') out.push('selected');
  if (is('expanded') || kind === 'summary') out.push((kind === 'summary' ? el.parentElement.open : is('expanded') === 'true') ? 'expanded' : 'collapsed');
  if (el.type === 'password') out.push('protected');
  else if (kind === 'textbox') { const v = tidy(el.value ?? el.textContent); out.push(v ? (v.length > 160 ? `${v.slice(0, 160)}, and more` : v) : 'blank'); }
  else if (el.tagName === 'SELECT') out.push(tidy(el.selectedOptions[0]?.textContent));
  else if (kind === 'slider' || kind === 'spinbutton') out.push(is('valuetext') || el.value || is('valuenow') || '');
  if (el.disabled || is('disabled') === 'true') out.push('unavailable');
  return out.filter(Boolean).join(', ');
}

const KEYS = { ' ': 'space', Enter: 'enter', Backspace: 'backspace', Tab: 'tab', Escape: 'escape', Delete: 'delete', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end', PageUp: 'page up', PageDown: 'page down', '.': 'period', ',': 'comma', '?': 'question mark', '!': 'exclamation mark', '-': 'dash', '/': 'slash', '\\': 'backslash', '@': 'at', ':': 'colon', ';': 'semicolon', "'": 'apostrophe', '"': 'quote', '(': 'left parenthesis', ')': 'right parenthesis' };
/** How a typed key is read, or an empty string for keys that say nothing by themselves. */
export function keyName(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return '';
  if (KEYS[e.key]) return KEYS[e.key];
  return [...e.key].length === 1 ? (/\p{Lu}/u.test(e.key) ? `capital ${e.key}` : e.key) : /^F\d+$/.test(e.key) ? e.key : '';
}
