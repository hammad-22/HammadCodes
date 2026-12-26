// StickyKeys and FilterKeys. StickyKeys holds Shift, Ctrl or Alt for the next
// key, so no two keys need pressing at once. FilterKeys passes over keys that
// are pressed again by accident. Five presses of Shift, or Right Shift held for
// eight seconds, offer to turn them on.
import { FOCUSABLE, h, isEditable, isMac } from '../core/util.js';
import { settings } from '../core/settings.js';
import { play } from '../core/sound.js';
import { launch } from '../core/registry.js';
import { shifted, typeInto } from '../core/typing.js';

const MODS = { Shift: 'shiftKey', Control: 'ctrlKey', Alt: 'altKey', ...(isMac() ? { Meta: 'metaKey' } : {}) };
const NAMES = { Shift: 'Shift', Control: 'Ctrl', Alt: isMac() ? 'Option' : 'Alt', Meta: 'Command' };
const TAPS = 5, GAP = 1500, HOLD = 8000;

/** Does what the browser itself would have done with the key, had it been held with the others. */
function finish(target, key, on) {
  if (key === 'Tab' && on.has('Shift') && on.size === 1) {
    const all = [...document.querySelectorAll(FOCUSABLE)].filter((x) => x.tabIndex >= 0 && !x.closest('[inert]') && x.getClientRects().length), i = all.indexOf(target); all[(i < 0 ? all.length : i + all.length) - 1]?.focus(); return;
  }
  if (!isEditable(target) || target.tagName === 'SELECT') { if ((key === 'Enter' || key === ' ') && !on.has('Alt') && target.matches('button, a[href]')) target.click(); return; }
  if (on.has('Alt')) return;
  const far = on.has('Control') || on.has('Meta'), k = key.toLowerCase();
  const way = { ArrowLeft: ['backward', far ? 'word' : 'character'], ArrowRight: ['forward', far ? 'word' : 'character'], ArrowUp: ['backward', far ? 'paragraph' : 'line'], ArrowDown: ['forward', far ? 'paragraph' : 'line'], Home: ['backward', far ? 'documentboundary' : 'lineboundary'], End: ['forward', far ? 'documentboundary' : 'lineboundary'] }[key];
  if (way) { getSelection().modify?.(on.has('Shift') ? 'extend' : 'move', ...way); return; }
  if (!far) { if (key.length === 1) typeInto(target, key); else if (key === 'Enter' && target.tagName === 'TEXTAREA') typeInto(target, '\n'); else if (key === 'Backspace') document.execCommand('delete'); else if (key === 'Delete') document.execCommand('forwardDelete'); return; }
  if (k === 'v') navigator.clipboard?.readText?.().then((t) => typeInto(target, t.replace(/\r\n?/g, '\n')), () => {}); else { const does = { a: 'selectAll', c: 'copy', x: 'cut', z: on.has('Shift') ? 'redo' : 'undo', y: 'redo' }[k]; if (does) document.execCommand(does); }
}

export function installEasyKeys(os) {
  const latched = new Map(); // a key name, and whether it stays until it is pressed again
  const held = new Set(), last = new Map();
  let clean = null, taps = [], timer = 0, asking = false;
  const ready = () => os.shell.state === 'desktop' && !document.getElementById('crash');

  const lights = Object.keys(MODS).map((k) => h('i', { dataset: { k } }));
  const tray = h('button', { type: 'button', class: 'tray-btn sticky-tray', id: 'tray-sticky', onclick: () => launch('access', { tab: 'keyboard' }) }, h('span', { 'aria-hidden': 'true' }, lights));
  function paint() {
    for (const i of lights) i.className = latched.has(i.dataset.k) ? (latched.get(i.dataset.k) ? 'locked' : 'on') : '';
    const text = latched.size ? `StickyKeys: ${[...latched].map(([k, stays]) => `${NAMES[k]} ${stays ? 'locked' : 'held'}`).join(', ')}` : 'StickyKeys: on';
    tray.title = text; tray.setAttribute('aria-label', text);
    os.taskbar?.trayIcon(tray, settings.get('stickyKeys') && settings.get('stickyTray'));
  }
  const cue = (name) => { if (settings.get('stickySound')) play(name); };
  const letGo = (key) => { latched.delete(key); (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true })); };
  /** Drops the keys that were held for one press only. */
  const spend = () => { for (const [k, stays] of [...latched]) if (!stays) letGo(k); paint(); };
  function press(key) {
    if (!latched.has(key)) { latched.set(key, false); cue('keyLow'); } else if (!latched.get(key) && settings.get('stickyLock')) { latched.set(key, true); cue('keyHigh'); } else { letGo(key); cue('keyLow'); }
    paint(); os.announce(tray.title);
  }
  const off = () => { settings.set('stickyKeys', false); cue('keyLow'); };
  settings.on('stickyKeys', () => { for (const k of [...latched.keys()]) letGo(k); paint(); }); settings.on('stickyTray', paint);

  async function offer(key, name, how, does) {
    if (asking || !ready()) return; asking = true;
    const r = await os.dialogs.alert({ title: name, icon: 'access', sound: 'keyHigh', text: `${how}\n\n${does}\n\nTo turn on ${name}, click OK. To leave it off, click Cancel. To change these keys or stop this message, click Settings.`,
      buttons: [{ label: 'OK', value: 'on' }, { label: 'Cancel', value: null }, { label: '&Settings', value: 'set' }], cancel: null });
    asking = false; if (r === 'on') settings.set(key, true); else if (r === 'set') launch('access', { tab: 'keyboard' });
  }
  const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const forget = () => { taps = []; clearTimeout(timer); };

  addEventListener('keydown', (e) => {
    if (!e.isTrusted || e.isComposing || !ready()) return;
    const mod = MODS[e.key], now = performance.now();
    if (!mod && settings.get('filterKeys')) {
      const before = last.get(e.code); if (e.repeat || (before !== undefined && now - before < settings.get('filterWait'))) { swallow(e); return; }
      last.set(e.code, now);
    }
    if (e.key !== 'Shift') forget();
    else if (!e.repeat) { clearTimeout(timer); if (e.code === 'ShiftRight' && settings.get('filterHotkey') && !settings.get('filterKeys') && !os.wm.active?.ownsShift) timer = setTimeout(() => { clean = null; offer('filterKeys', 'FilterKeys', 'You held down the right SHIFT key for 8 seconds.', 'FilterKeys passes over keys that are pressed twice by accident or held down too long.'); }, HOLD); }
    if (mod) { if (e.repeat) return; clean = held.size ? null : e.key; held.add(e.key); if (settings.get('stickyKeys')) { if (e.key === 'Alt') e.preventDefault(); if (held.size > 1 && settings.get('stickyTwo')) off(); } return; }
    clean = null;
    if (!settings.get('stickyKeys')) return;
    if (held.size) { if (settings.get('stickyTwo')) off(); return; }
    if (!latched.size) return;
    swallow(e);
    const on = new Set(latched.keys()), key = on.has('Shift') ? shifted(e.key) : e.key, target = document.activeElement || document.body;
    const all = { key, code: e.code, location: e.location, bubbles: true, cancelable: true, composed: true, ...Object.fromEntries([...on].map((k) => [MODS[k], true])) };
    if (target.dispatchEvent(new KeyboardEvent('keydown', all))) finish(target, key, on);
    (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keyup', all)); spend();
  }, true);
  addEventListener('keyup', (e) => {
    if (!e.isTrusted || !MODS[e.key]) return;
    clearTimeout(timer); const tap = clean === e.key && held.has(e.key); held.delete(e.key); clean = null; if (!tap || !ready()) return;
    if (e.key === 'Shift' && settings.get('stickyHotkey') && !os.wm.active?.ownsShift) {
      const now = performance.now(); if (taps.length && now - taps.at(-1) > GAP) taps = []; taps.push(now);
      if (taps.length === TAPS) { taps = []; if (settings.get('stickyKeys')) off(); else offer('stickyKeys', 'StickyKeys', 'You pressed the SHIFT key 5 times.', 'StickyKeys lets you press SHIFT, CTRL or ALT first and the other key after it, instead of both at once.'); return; }
    }
    if (settings.get('stickyKeys')) press(e.key);
  }, true);
  // A click counts as the other key: Ctrl and then a click adds to a selection.
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'contextmenu']) addEventListener(type, (e) => {
    if (!e.isTrusted && !e.mouseKeys) return; if (type === 'pointerdown') { forget(); clean = null; }
    if (!settings.get('stickyKeys') || !latched.size || !ready()) return;
    for (const k of latched.keys()) Object.defineProperty(e, MODS[k], { value: true });
    if (type === 'click' || type === 'contextmenu') setTimeout(spend);
  }, true);
  addEventListener('blur', () => { held.clear(); clean = null; forget(); });
  queueMicrotask(paint);
}
