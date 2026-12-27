// Character Map: find a character, see it large, copy it.
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { FONTS } from '../core/rtf.js';
import { FALLBACK, FIRST, COUNT } from '../core/eudc.js';

const RANGES = [[0x21, 0x7e], [0xa1, 0x17f], [0x192, 0x192], [0x2c6, 0x2dd], [0x384, 0x386], [0x388, 0x38a], [0x38c, 0x38c], [0x38e, 0x3a1], [0x3a3, 0x3ce], [0x401, 0x45f], [0x2013, 0x2026], [0x2030, 0x2030], [0x2032, 0x2033], [0x2039, 0x203a], [0x20ac, 0x20ac], [0x2116, 0x2122], [0x215b, 0x215e], [0x2190, 0x2195], [0x2200, 0x2212], [0x2219, 0x221f], [0x2227, 0x222b], [0x2248, 0x2248], [0x2260, 0x2265], [0x2500, 0x2502], [0x2550, 0x256c], [0x2580, 0x2593], [0x25a0, 0x25cf], [0x263a, 0x263c], [0x2640, 0x2642], [0x2660, 0x2666], [0x266a, 0x266b]];
const CHARS = RANGES.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)).filter((c) => c !== 0xad);
const NAMES = `! Exclamation Mark|" Quotation Mark|# Number Sign|$ Dollar Sign|% Percent Sign|& Ampersand|' Apostrophe|( Left Parenthesis|) Right Parenthesis|* Asterisk|+ Plus Sign|, Comma|- Hyphen-Minus|. Full Stop|/ Solidus|: Colon|; Semicolon|< Less-Than Sign|= Equals Sign|> Greater-Than Sign|? Question Mark|@ Commercial At|[ Left Square Bracket|\\ Reverse Solidus|] Right Square Bracket|^ Circumflex Accent|_ Low Line|\` Grave Accent|{ Left Curly Bracket|~ Tilde|} Right Curly Bracket|\u00a1 Inverted Exclamation Mark|\u00a2 Cent Sign|\u00a3 Pound Sign|\u00a4 Currency Sign|\u00a5 Yen Sign|\u00a6 Broken Bar|\u00a7 Section Sign|\u00a8 Diaeresis|\u00a9 Copyright Sign|\u00ab Left-Pointing Double Angle Quotation Mark|\u00ac Not Sign|\u00ae Registered Sign|\u00b0 Degree Sign|\u00b1 Plus-Minus Sign|\u00b2 Superscript Two|\u00b3 Superscript Three|\u00b5 Micro Sign|\u00b6 Pilcrow Sign|\u00b7 Middle Dot|\u00b9 Superscript One|\u00bb Right-Pointing Double Angle Quotation Mark|\u00bc Vulgar Fraction One Quarter|\u00bd Vulgar Fraction One Half|\u00be Vulgar Fraction Three Quarters|\u00bf Inverted Question Mark|\u00d7 Multiplication Sign|\u00df Latin Small Letter Sharp S|\u00f7 Division Sign|\u2013 En Dash|\u2014 Em Dash|\u2018 Left Single Quotation Mark|\u2019 Right Single Quotation Mark|\u201c Left Double Quotation Mark|\u201d Right Double Quotation Mark|\u2020 Dagger|\u2021 Double Dagger|\u2022 Bullet|\u2026 Horizontal Ellipsis|\u20ac Euro Sign|\u2122 Trade Mark Sign|\u2190 Leftwards Arrow|\u2191 Upwards Arrow|\u2192 Rightwards Arrow|\u2193 Downwards Arrow|\u221a Square Root|\u221e Infinity|\u2260 Not Equal To|\u2264 Less-Than or Equal To|\u2265 Greater-Than or Equal To|\u263a White Smiling Face|\u263c White Sun With Rays|\u2660 Black Spade Suit|\u2663 Black Club Suit|\u2665 Black Heart Suit|\u2666 Black Diamond Suit|\u266a Eighth Note|\u266b Beamed Eighth Notes`.split('|').reduce((m, t) => m.set(t[0], t.slice(2)), new Map());
NAMES.set('|', 'Vertical Line');
// Unicode's own blocks, for the ones this map draws from.
export const BLOCKS = [['Basic Latin', 0x20, 0x7f], ['Latin-1 Supplement', 0xa0, 0xff], ['Latin Extended', 0x100, 0x24f], ['Spacing Modifier Letters', 0x2b0, 0x2ff], ['Greek', 0x370, 0x3ff], ['Cyrillic', 0x400, 0x4ff], ['General Punctuation', 0x2000, 0x206f], ['Currency Symbols', 0x20a0, 0x20cf], ['Letterlike Symbols', 0x2100, 0x214f], ['Number Forms', 0x2150, 0x218f], ['Arrows', 0x2190, 0x21ff], ['Mathematical Operators', 0x2200, 0x22ff], ['Box Drawing and Blocks', 0x2500, 0x259f], ['Geometric Shapes', 0x25a0, 0x25ff], ['Miscellaneous Symbols', 0x2600, 0x26ff]];
/** The characters of one block, or all of them. */
export const inBlock = (name) => { const b = BLOCKS.find((x) => x[0] === name); return b ? CHARS.filter((c) => c >= b[1] && c <= b[2]) : CHARS; };
const DIGITS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const MARKS = { '\u0300': 'Grave', '\u0301': 'Acute', '\u0302': 'Circumflex', '\u0303': 'Tilde', '\u0304': 'Macron', '\u0306': 'Breve', '\u0307': 'Dot Above', '\u0308': 'Diaeresis', '\u030a': 'Ring Above', '\u030b': 'Double Acute', '\u030c': 'Caron', '\u0327': 'Cedilla', '\u0328': 'Ogonek' };
/** The Unicode name where we know it for certain, otherwise an empty string. */
export function charName(ch) {
  if (NAMES.has(ch)) return NAMES.get(ch);
  if (ch >= '0' && ch <= '9') return `Digit ${DIGITS[+ch]}`;
  const [base, mark] = ch.normalize('NFD');
  if (/^[a-z]$/i.test(base) && (!mark || MARKS[mark])) return `Latin ${base === base.toUpperCase() ? 'Capital' : 'Small'} Letter ${base.toUpperCase()}${mark ? ` With ${MARKS[mark]}` : ''}`;
  return '';
}

// What Alt and a number on the keypad types in Windows, from 0128 up.
const ANSI = new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 128 }, (_, i) => i + 128));

register({
  id: 'charmap', name: 'Character Map', icon: 'charmap', category: 'Accessories', width: 500, height: 440, minWidth: 300, minHeight: 320, single: false, keywords: 'symbols accents special characters unicode copy',
  open(win, args, os) {
    const s = win.scope; let at = 0, list = CHARS, cols = 20, zoomed = false;
    const font = h('select', { class: 'field', 'aria-label': 'Font', onchange: () => { look(); } }, FONTS.map((f) => h('option', { value: f }, f))); font.value = 'Arial';
    const find = h('input', { type: 'text', class: 'field', 'aria-label': 'Search for a character by name', placeholder: 'Search, for example: heart', autocomplete: 'off', spellcheck: false });
    const grid = h('div', { class: 'cm-grid scroll', tabIndex: 0, role: 'listbox', 'aria-label': 'Characters', 'data-autofocus': '' });
    const out = h('input', { type: 'text', class: 'field', 'aria-label': 'Characters to copy', autocomplete: 'off', spellcheck: false });
    const big = h('div', { class: 'cm-zoom', hidden: true, 'aria-hidden': 'true' });
    const copy = h('button', { type: 'button', class: 'btn', disabled: true, onclick: doCopy }, 'Copy');
    const status = h('div', { class: 'statusbar' }, h('span'), h('span'));
    const ch = () => String.fromCodePoint(list[at]);
    const look = () => { for (const e of [grid, out, big]) e.style.fontFamily = `"${font.value}", ${FALLBACK}, sans-serif`; };
    const count = () => { copy.disabled = !out.value; };
    function mark(scroll = true) {
      grid.querySelector('.on')?.classList.remove('on');
      const e = grid.children[at];
      if (!e) { status.firstChild.textContent = group.value === 'private' && !find.value ? 'Draw some in Private Character Editor first.' : 'No characters match.'; status.lastChild.textContent = ''; grid.removeAttribute('aria-activedescendant'); big.hidden = true; return; }
      e.classList.add('on'); grid.setAttribute('aria-activedescendant', e.id); for (const o of grid.querySelectorAll('[aria-selected]')) o.removeAttribute('aria-selected'); e.setAttribute('aria-selected', 'true');
      if (scroll) { if (e.offsetTop < grid.scrollTop + grid.offsetTop) grid.scrollTop = e.offsetTop - grid.offsetTop; else if (e.offsetTop + e.offsetHeight > grid.scrollTop + grid.offsetTop + grid.clientHeight) grid.scrollTop = e.offsetTop + e.offsetHeight - grid.offsetTop - grid.clientHeight; }
      const name = charName(ch()) || (list[at] >= FIRST && list[at] < FIRST + COUNT ? 'Private Character' : ''); status.firstChild.textContent = `U+${list[at].toString(16).toUpperCase().padStart(4, '0')}${name ? `: ${name}` : ''}`; const key = ANSI.indexOf(ch()); status.lastChild.textContent = key >= 0 ? `Keystroke: Alt+0${key + 128}` : '';
      big.hidden = !zoomed;
      if (zoomed) { const r = e.getBoundingClientRect(), b = win.body.getBoundingClientRect(); big.textContent = ch(); big.style.left = `${Math.max(2, Math.min(b.width - 62, r.left - b.left + r.width / 2 - 29))}px`; big.style.top = `${Math.max(2, Math.min(b.height - 62, r.top - b.top + r.height / 2 - 29))}px`; }
    }
    function fill() {
      cols = win.body.clientWidth < 420 ? 8 : 20; grid.style.setProperty('--cols', cols);
      grid.replaceChildren(...list.map((c, i) => h('span', { id: `${win.id}-c${i}`, role: 'option', dataset: { i }, 'aria-label': charName(String.fromCodePoint(c)) || undefined }, String.fromCodePoint(c)))); at = Math.min(at, Math.max(0, list.length - 1)); mark();
    }
    const add = () => { if (!list.length) return; const [a, b] = [out.selectionStart ?? out.value.length, out.selectionEnd ?? out.value.length]; out.setRangeText(ch(), a, b, 'end'); count(); };
    async function doCopy() {
      if (!out.value) return;
      try { await navigator.clipboard.writeText(out.value); } catch { out.focus(); out.select(); if (!document.execCommand('copy')) { os.dialogs.alert({ title: 'Character Map', owner: win, text: 'This browser did not allow copying. The characters are selected, so press Ctrl+C or Command+C.' }); return; } }
      os.announce('Copied');  status.firstChild.textContent = 'Copied to the Clipboard.';
    }
    s.on(grid, 'pointerdown', (e) => { const c = e.target.closest('[data-i]'); if (!c) return; at = +c.dataset.i; zoomed = true; mark(); });
    s.on(grid, 'dblclick', (e) => { if (e.target.closest('[data-i]')) add(); });
    s.on(grid, 'scroll', () => { if (zoomed) mark(false); });
    s.on(grid, 'blur', () => { zoomed = false; big.hidden = true; });
    s.on(grid, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const page = cols * Math.max(1, Math.floor(grid.clientHeight / 26) - 1), to = { ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: at - cols, ArrowDown: at + cols, Home: 0, End: list.length - 1, PageUp: Math.max(0, at - page), PageDown: Math.min(list.length - 1, at + page) }[e.key];
      if (to !== undefined) { e.preventDefault(); if (to >= 0 && to < list.length) at = to; mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); add(); }
      else if (e.key === ' ') { e.preventDefault(); zoomed = !zoomed; mark(); }
    });
    const group = h('select', { class: 'field', 'aria-label': 'Group by' }, h('option', { value: '' }, 'All'), BLOCKS.map((b) => h('option', { value: b[0] }, b[0])), h('option', { value: 'private' }, 'Private Characters')), drawn = () => Object.keys(settings.get('eudc')).map((k) => parseInt(k, 16)).sort((a, b) => a - b);
    // Four digits jump to that character, as in Windows.
    const code = h('input', { type: 'text', class: 'field cm-code', maxLength: 4, 'aria-label': 'Go to Unicode', autocomplete: 'off', spellcheck: false, oninput: () => {
      if (!/^[0-9a-f]{4}$/i.test(code.value)) return; const want = parseInt(code.value, 16); if (!list.includes(want)) { find.value = ''; group.value = ''; seek(); }
      const i = list.indexOf(want); if (i < 0) { status.firstChild.textContent = `U+${code.value.toUpperCase()} is not in this list.`; status.lastChild.textContent = ''; return; } at = i; mark();
    } });
    const extra = h('div', { class: 'cm-extra' }, h('div', { class: 'cm-row' }, h('label', { class: 'cm-row' }, h('span', null, 'Group by:'), group), h('label', { class: 'cm-row cm-go' }, h('span', null, 'Go to Unicode:'), code)), h('div', { class: 'cm-row' }, find));
    const more = h('input', { type: 'checkbox', checked: settings.get('charmapAdvanced') });
    const advanced = () => { extra.hidden = !more.checked; if (!more.checked && (find.value || group.value)) { find.value = ''; group.value = ''; seek(); } };
    s.on(more, 'change', () => { settings.set('charmapAdvanced', more.checked); advanced(); });
    function seek() { const q = find.value.trim().toLowerCase(), hex = /^(?:u\+)?([0-9a-f]{4})$/.exec(q)?.[1]; const from = group.value === 'private' ? drawn() : inBlock(group.value); list = !q ? from : from.filter((c) => { const t = String.fromCodePoint(c); return t === find.value.trim() || c === parseInt(hex, 16) || charName(t).toLowerCase().includes(q); }); at = 0; zoomed = false; fill(); }
    s.on(find, 'input', seek); s.on(group, 'change', seek);
    s.on(out, 'input', count);
    win.body.append(h('div', { class: 'cm' }, h('div', { class: 'cm-row' }, h('span', { 'aria-hidden': 'true' }, 'Font:'), font, h('button', { type: 'button', class: 'btn', onclick: () => launch('help', { topic: 'charmap' }) }, 'Help')), grid,
      h('div', { class: 'cm-row' }, h('span', { 'aria-hidden': 'true' }, 'Characters to copy:'), out, h('button', { type: 'button', class: 'btn', onclick: add }, 'Select'), copy), h('label', { class: 'check-row' }, more, ' Advanced view'), extra), big, status);
    const start = (a) => { if (a.group !== 'private') return; more.checked = true; extra.hidden = false; group.value = 'private'; seek(); }; s.on(settings, 'eudc', () => { if (group.value === 'private') seek(); }); win.on('args', start);
    advanced(); look(); fill(); start(args);
    const ro = new ResizeObserver(() => { if ((win.body.clientWidth < 420 ? 8 : 20) !== cols) fill(); }); ro.observe(win.body); s.add(() => ro.disconnect());
  },
});
