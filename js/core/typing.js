// Typing into a field for the person: the On-Screen Keyboard and StickyKeys use this.
import { FOCUSABLE, isEditable } from './util.js';

/** What Shift makes of a key on a US keyboard. */
export const UPPER = { '`': '~', 1: '!', 2: '@', 3: '#', 4: '$', 5: '%', 6: '^', 7: '&', 8: '*', 9: '(', 0: ')', '-': '_', '=': '+', '[': '{', ']': '}', '\\': '|', ';': ':', "'": '"', ',': '<', '.': '>', '/': '?' };
export const shifted = (key) => (key.length !== 1 ? key : UPPER[key] || (key === key.toLowerCase() ? key.toUpperCase() : key.toLowerCase()));
/** Puts text where the caret is, so that the browser can still undo it. */
export function typeInto(target, text) {
  if (target.isContentEditable) { document.execCommand('insertText', false, text); return; }
  if (document.execCommand('insertText', false, text)) return;
  try { target.setRangeText(text, target.selectionStart, target.selectionEnd, 'end'); } catch { target.value += text; }
  target.dispatchEvent(new Event('input', { bubbles: true }));
}
/** Does what the browser itself would have done with the key, had it been held with the others. */
export function finish(target, key, on) {
  if (key === 'Tab' && !on.has('Alt') && !on.has('Control') && !on.has('Meta')) {
    const all = [...document.querySelectorAll(FOCUSABLE)].filter((x) => x.tabIndex >= 0 && !x.closest('[inert], .osk') && x.getClientRects().length), i = all.indexOf(target); (on.has('Shift') ? all[(i < 0 ? all.length : i + all.length) - 1] : all[(i + 1) % all.length])?.focus(); return;
  }
  if (!isEditable(target) || target.tagName === 'SELECT') { if ((key === 'Enter' || key === ' ') && !on.has('Alt') && target.matches('button, a[href], input[type="checkbox"], input[type="radio"]')) target.click(); return; }
  if (on.has('Alt')) return;
  const far = on.has('Control') || on.has('Meta'), k = key.toLowerCase();
  const way = { ArrowLeft: ['backward', far ? 'word' : 'character'], ArrowRight: ['forward', far ? 'word' : 'character'], ArrowUp: ['backward', far ? 'paragraph' : 'line'], ArrowDown: ['forward', far ? 'paragraph' : 'line'], Home: ['backward', far ? 'documentboundary' : 'lineboundary'], End: ['forward', far ? 'documentboundary' : 'lineboundary'] }[key];
  if (way) { getSelection().modify?.(on.has('Shift') ? 'extend' : 'move', ...way); return; }
  if (!far) { if (key.length === 1) typeInto(target, key); else if (key === 'Enter') { if (target.tagName === 'TEXTAREA') typeInto(target, '\n'); else if (target.isContentEditable) document.execCommand('insertParagraph'); else target.form?.requestSubmit(); } else if (key === 'Backspace') document.execCommand('delete'); else if (key === 'Delete') document.execCommand('forwardDelete'); return; }
  if (k === 'v') navigator.clipboard?.readText?.().then((t) => typeInto(target, t.replace(/\r\n?/g, '\n')), () => {}); else { const does = { a: 'selectAll', c: 'copy', x: 'cut', z: on.has('Shift') ? 'redo' : 'undo', y: 'redo' }[k]; if (does) document.execCommand(does); }
}
