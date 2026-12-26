// The mouse settings that a browser leaves to its computer: how quick a
// double-click must be, ClickLock, and how far the wheel scrolls.
import { settings } from '../core/settings.js';
import { play } from '../core/sound.js';

const TEXT = 'textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"]), [contenteditable="true"], iframe, select';
/** The computer's own double-click counts while the setting is where it started. */
const USUAL = 500;

function doubleClicks() {
  let last = null, pair = Infinity;
  const near = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) < 5;
  addEventListener('click', (e) => {
    const limit = settings.get('doubleClick'); if (!e.isTrusted || limit === USUAL || e.detail === 0) return;
    const now = { t: e.timeStamp, clientX: e.clientX, clientY: e.clientY, target: e.target }; pair = last && near(last, now) ? now.t - last.t : Infinity;
    // Slower than the computer allows, but quick enough for the setting: the second click still opens.
    if (e.detail === 1 && pair <= limit) { last = null; const { target } = e; setTimeout(() => target.isConnected && target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, composed: true, view: window, detail: 2, clientX: e.clientX, clientY: e.clientY }))); return; }
    last = now;
  }, true);
  addEventListener('dblclick', (e) => { if (e.isTrusted && settings.get('doubleClick') !== USUAL && pair > settings.get('doubleClick')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}

/** Hold the button for a moment and it stays down by itself until the next click. */
function clickLock(os) {
  let timer = 0, from = null, armed = false, held = null, swallow = false;
  const send = (e, type, buttons) => {
    const Kind = type.startsWith('pointer') ? PointerEvent : MouseEvent, el = held.isConnected ? held : document.body;
    el.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, composed: true, view: window, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, button: type.endsWith('move') ? -1 : 0, buttons, pointerId: e.pointerId ?? 1, pointerType: 'mouse', isPrimary: true, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey }));
  };
  const eat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const forget = () => { clearTimeout(timer); from = null; armed = false; };
  const on = (type, fn) => addEventListener(type, (e) => { if (e.isTrusted && (e.pointerType ?? 'mouse') !== 'touch') fn(e); }, true);
  on('pointerdown', (e) => {
    if (held) { eat(e); swallow = true; send(e, 'pointerup', 0); send(e, 'mouseup', 0); held = null; return; }
    forget(); swallow = false; if (!settings.get('clickLock') || e.button || e.target.closest?.(TEXT)) return;
    from = e; timer = setTimeout(() => { armed = true; play('keyHigh'); os.announce('ClickLock is on. Click to let go.'); }, settings.get('clickLockTime'));
  });
  on('pointermove', (e) => { if (held) { eat(e); send(e, 'pointermove', 1); send(e, 'mousemove', 1); } else if (from && !armed && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 5) forget(); });
  on('pointerup', (e) => { if (swallow) { eat(e); return; } if (armed) { held = from.target; swallow = true; eat(e); } forget(); });
  for (const type of ['mousedown', 'mouseup', 'click', 'lostpointercapture']) on(type, (e) => { if (held || swallow) { eat(e); if (type === 'click' && !held) swallow = false; } });
  on('mousemove', (e) => { if (held) eat(e); });
  addEventListener('blur', () => { if (held) { send({ clientX: 0, clientY: 0 }, 'pointercancel', 0); held = null; } forget(); swallow = false; });
}

function wheel() {
  const turn = (e) => {
    if (e.defaultPrevented || e.ctrlKey || !e.deltaY || e.shiftKey) return;
    for (let el = e.target; el && el !== document.documentElement; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
      const by = settings.get('wheelScreen') ? Math.sign(e.deltaY) * el.clientHeight * 0.9 * Math.min(1, Math.abs(e.deltaY) / 100) : e.deltaY * settings.get('wheelLines') / 3, was = el.scrollTop;
      el.scrollTop += by; if (el.scrollTop !== was) { e.preventDefault(); return; }
    }
  };
  // A page that listens for the wheel scrolls less smoothly, so this waits until it is wanted.
  const set = () => { removeEventListener('wheel', turn); if (settings.get('wheelScreen') || settings.get('wheelLines') !== 3) addEventListener('wheel', turn, { passive: false }); };
  settings.on('wheelLines', set); settings.on('wheelScreen', set); set();
}

export function installMouseWork(os) { doubleClicks(); clickLock(os); wheel(); }
