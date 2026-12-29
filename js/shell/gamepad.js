// Lets a game controller press the keys that games and menus listen to, so that
// every game here can be played with one.
import { settings } from '../core/settings.js';
import { launch } from '../core/registry.js';
import { PAD_KEYS, keysDown, padName } from '../core/pad.js';

const FIRST = 420, AGAIN = 110; // milliseconds before a held key repeats, and between repeats
export const pads = () => { try { return [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected); } catch { return []; } }; // a page in a frame may not be allowed to ask

export function installGamepad(os) {
  const held = new Map(), told = new Set(), stale = new Set(); let on = false;
  function send(type, k, el, repeat = false) {
    const [, key, code] = PAD_KEYS[k], to = el?.isConnected ? el : document.activeElement || document.body, e = new KeyboardEvent(type, { key, code, repeat, bubbles: true, cancelable: true }), free = to.dispatchEvent(e);
    if (type !== 'keydown' || !free || repeat) return; if ((k === 'space' || k === 'enter') && to.matches('button, a[href], summary, input[type="checkbox"], input[type="radio"]')) to.click(); else if (k === 'tab') step(to);
  }
  /** What Tab does, which a page may not ask the browser for. */
  function step(from) { const top = from.closest('.window') || document.body, all = [...top.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex="0"]')].filter((q) => !q.disabled && q.tabIndex >= 0 && q.getClientRects().length); all[(all.indexOf(from) + 1) % all.length]?.focus(); }
  const letGo = () => { for (const [k, q] of held) { held.delete(k); send('keyup', k, q.el); } };
  function look() {
    const list = pads(); if (!list.length) { on = false; letGo(); return; } requestAnimationFrame(look); const now = new Set(list.flatMap((p) => [...keysDown(p, settings.get('padKeys'), settings.get('padDead'))])); if (document.hidden || !document.hasFocus() || !settings.get('padOn') || os.wm.active?.appId === 'joy') { letGo(); stale.clear(); for (const k of now) stale.add(k); return; }
    const t = performance.now(); for (const k of stale) if (now.has(k)) now.delete(k); else stale.delete(k); // a button held since before has to come up first
    for (const [k, q] of [...held]) if (!now.has(k)) { held.delete(k); send('keyup', k, q.el); } else if (t > q.next && !['space', 'enter', 'escape'].includes(k)) { q.next = t + AGAIN; send('keydown', k, null, true); }
    if (now.size) os.saver?.poke(); for (const k of now) if (!held.has(k)) { held.set(k, { el: document.activeElement, next: t + FIRST }); send('keydown', k); }
  }
  const start = () => { if (!on && pads().length) { on = true; look(); } };
  addEventListener('gamepadconnected', (e) => { start(); const name = padName(e.gamepad.id); if (told.has(name)) return; told.add(name); os.notify({ title: 'Found New Hardware', text: `${name} is ready to use. Every game can be played with it. Click here to see what its buttons do.`, icon: 'joystick', action: () => launch('joy') }); });
  start();
}
