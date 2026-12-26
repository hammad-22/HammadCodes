// Typing into a field for the person: the On-Screen Keyboard and StickyKeys use this.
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
