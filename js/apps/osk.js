// On-Screen Keyboard: types into whichever text field was used last.
import { register, launch } from '../core/registry.js';
import { h, isEditable } from '../core/util.js';
import { play } from '../core/sound.js';

const ROWS = ['`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'], UPPER = { '`': '~', 1: '!', 2: '@', 3: '#', 4: '$', 5: '%', 6: '^', 7: '&', 8: '*', 9: '(', 0: ')', '-': '_', '=': '+', '[': '{', ']': '}', '\\': '|', ';': ':', "'": '"', ',': '<', '.': '>', '/': '?' };
const TYPES = new Set(['text', 'search', 'url', 'email', 'tel', 'password', 'number', '']);

register({
  id: 'osk', name: 'On-Screen Keyboard', icon: 'osk', category: 'Accessories', width: 560, height: 0, resizable: false, single: true, keywords: 'accessibility typing touch',
  open(win, args, os) {
    const s = win.scope; let target = null, shift = false, caps = false, click = false;
    win.topmost = true;
    const usable = (e) => isEditable(e) && !win.el.contains(e) && (e.tagName !== 'INPUT' || TYPES.has(e.type)) && !e.readOnly && !e.disabled;
    const status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const tell = () => { const w = target?.isConnected && os.wm.windows.find((x) => x.el.contains(target)); status.firstChild.textContent = w ? `Typing in ${w.title}` : 'Click in a text box, then use these keys.'; };
    s.on(document, 'focusin', (e) => { if (usable(e.target)) { target = e.target; tell(); } });
    s.on(os.wm, 'change', tell);
    const keyEvent = (key) => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    function insert(text) {
      if (target.isContentEditable) { document.execCommand('insertText', false, text); return; }
      if (document.execCommand('insertText', false, text)) return;
      try { target.setRangeText(text, target.selectionStart, target.selectionEnd, 'end'); } catch { target.value += text; } target.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const step = (d) => { try { const at = Math.max(0, Math.min(target.value.length, (d < 0 ? target.selectionStart : target.selectionEnd) + d)); target.setSelectionRange(at, at); } catch { getSelection().modify?.('move', d < 0 ? 'backward' : 'forward', 'character'); } };
    function press(k) {
      if (click) play('click');
      if (k === 'shift') { shift = !shift; draw(); return; } if (k === 'caps') { caps = !caps; draw(); return; }
      if (!target?.isConnected || !usable(target)) { target = null; tell(); os.announce(status.textContent); return; }
      target.focus({ preventScroll: true });
      if (k === 'enter') { if (keyEvent('Enter')) { if (target.tagName === 'TEXTAREA') insert('\n'); else if (target.isContentEditable) document.execCommand('insertParagraph'); else target.form?.requestSubmit(); } }
      else if (k === 'back') { if (keyEvent('Backspace')) document.execCommand('delete'); }
      else if (k === 'tab') { if (keyEvent('Tab') && (target.tagName === 'TEXTAREA' || target.isContentEditable)) insert('\t'); }
      else if (k === 'esc') keyEvent('Escape');
      else if (k === 'left') step(-1); else if (k === 'right') step(1);
      else insert(k === 'space' ? ' ' : face(k));
      if (shift && !['left', 'right', 'back'].includes(k)) { shift = false; draw(); }
    }
    const face = (k) => (/[a-z]/.test(k) ? (shift !== caps ? k.toUpperCase() : k) : shift ? UPPER[k] : k);
    const board = h('div', { class: 'osk', role: 'group', 'aria-label': 'Keys' });
    const special = (id, label, size, on) => h('button', { type: 'button', class: 'word', dataset: { k: id }, style: { flexGrow: size }, 'aria-pressed': on === undefined ? undefined : String(on) }, label);
    function draw() {
      const had = document.activeElement?.dataset?.k, keys = (r) => [...r].map((k) => h('button', { type: 'button', dataset: { k } }, face(k)));
      board.replaceChildren(h('div', null, special('esc', 'Esc', 1), keys(ROWS[0]), special('back', 'Bksp', 1.7)), h('div', null, special('tab', 'Tab', 1.5), keys(ROWS[1])), h('div', null, special('caps', 'Caps', 1.8, caps), keys(ROWS[2]), special('enter', 'Enter', 1.8)),
        h('div', null, special('shift', 'Shift', 2.3, shift), keys(ROWS[3]), special('shift', 'Shift', 1.7, shift)), h('div', null, special('left', '\u2190', 1.2), special('space', 'Space', 7), special('right', '\u2192', 1.2)));
      for (const [k, name] of [['left', 'Left'], ['right', 'Right'], ['back', 'Backspace'], ['esc', 'Escape'], ['caps', 'Caps Lock']]) board.querySelector(`[data-k="${k}"]`).setAttribute('aria-label', name);
      if (had) [...board.querySelectorAll('button')].find((b) => b.dataset.k === had)?.focus();
    }
    s.on(board, 'click', (e) => { const b = e.target.closest('button'); if (b) press(b.dataset.k); });
    win.setMenu(() => [{ label: '&File', items: [{ label: 'E&xit', action: () => win.close() }] }, { label: '&Settings', items: [{ label: '&Always on Top', checked: win.topmost, action: () => { win.topmost = !win.topmost; win.focus(); os.wm.activate(win); } }, { label: '&Use Click Sound', checked: click, action: () => { click = !click; } }] }, { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] }]);
    const was = document.activeElement; if (usable(was)) target = was;
    win.body.append(board, status); draw(); tell();
    queueMicrotask(() => { if (!win.closed) win.setRect({ y: Math.max(0, os.wm.area().h - win.el.offsetHeight - 6) }); }); // low, so the text being typed stays in view
  },
});
