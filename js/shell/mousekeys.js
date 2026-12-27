// MouseKeys: the number pad moves a pointer, clicks, double-clicks and drags.
// A page cannot move the real pointer, so while the keys are in use it is
// hidden and one of our own takes its place, until the mouse moves again.
// The same presses serve a mouse whose buttons are switched in Mouse Properties.
import { FOCUSABLE, clamp, h, isMac } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { play } from '../core/sound.js';
import { launch } from '../core/registry.js';
import { original } from './pointer.js';

const WAYS = { Numpad7: [-1, -1], Numpad8: [0, -1], Numpad9: [1, -1], Numpad4: [-1, 0], Numpad6: [1, 0], Numpad1: [-1, 1], Numpad2: [0, 1], Numpad3: [1, 1] };
const BUTTONS = { NumpadDivide: 0, NumpadSubtract: 2 };
const TEXT = 'textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="color"], [type="file"])';

export function installMouseKeys(os) {
  const root = document.documentElement, on = () => settings.get('mouseKeys');
  const at = { x: innerWidth / 2, y: innerHeight / 2 }, moving = new Map();
  let button = 0, picture = null, spot = { x: 0, y: 0 }, over = null, hold = null, frame = 0, before = 0, since = 0;
  let real = false, pointer = 1; // `real` while the person's own mouse is pressing, with its buttons switched
  const ready = () => os.shell.state === 'desktop' && !document.getElementById('crash');
  const tray = h('button', { type: 'button', class: 'tray-btn', id: 'tray-mousekeys', onclick: () => launch('access', { tab: 'mouse' }) }, icon('mouse', 16));
  function paint() {
    const t = `MouseKeys: ${button ? 'right' : 'left'} button${hold ? ', held down' : ''}`; tray.title = t; tray.setAttribute('aria-label', t);
    os.taskbar?.trayIcon(tray, on() && settings.get('mouseKeysTray'));
  }

  let keys = {}; // Ctrl, Shift and Alt, as they are held during a switched press
  const send = (el, type, more = {}) => {
    const Kind = type.startsWith('pointer') ? PointerEvent : MouseEvent, quiet = /enter$|leave$/.test(type);
    const e = new Kind(type, { bubbles: !quiet, cancelable: !quiet, composed: true, view: window, clientX: at.x, clientY: at.y, screenX: at.x, screenY: at.y, button: 0, buttons: hold ? (hold.button ? 2 : 1) : 0, pointerId: pointer, pointerType: 'mouse', isPrimary: true, ...keys, ...more });
    e.mouseKeys = true; return el.dispatchEvent(e);
  };
  const under = () => document.elementFromPoint(at.x, at.y) || document.body;
  const line = (el) => { const l = []; for (let n = el; n; n = n.parentElement) l.push(n); return l; };
  /** Tells what is below the pointer that it came or went, as a mouse would. */
  function hover() {
    if (real) return; // the browser says so itself
    const now = under(); if (now === over) return; const was = over?.isConnected ? over : null, a = was ? line(was) : [], b = line(now);
    if (was) { send(was, 'pointerout', { relatedTarget: now }); send(was, 'mouseout', { relatedTarget: now }); for (const n of a) if (!b.includes(n)) { send(n, 'pointerleave'); send(n, 'mouseleave'); } }
    over = now; send(now, 'pointerover', { relatedTarget: was }); send(now, 'mouseover', { relatedTarget: was }); for (const n of b.toReversed()) if (!a.includes(n)) { send(n, 'pointerenter'); send(n, 'mouseenter'); }
  }
  function show() {
    if (real) return;
    if (!picture) { const o = original('arrow'); picture = h('img', { class: 'mk-pointer', alt: '', src: o?.url || 'data:,' }); spot = o || spot; document.body.append(picture); root.classList.add('mouse-keys'); }
    picture.style.transform = `translate(${at.x - spot.x}px, ${at.y - spot.y}px)`;
  }
  function hide() { picture?.remove(); picture = null; root.classList.remove('mouse-keys'); }
  function move(dx, dy) {
    at.x = clamp(at.x + dx, 0, innerWidth - 1); at.y = clamp(at.y + dy, 0, innerHeight - 1); show();
    const el = hold?.el.isConnected ? hold.el : under(); send(el, 'pointermove', { button: -1 }); send(el, 'mousemove'); if (!hold) hover();
  }
  function run(now) {
    frame = 0; if (!moving.size) return; const dt = Math.min(50, now - before); before = now;
    const top = settings.get('mouseKeysSpeed') * 90, ramp = [1600, 1000, 500][settings.get('mouseKeysAccel') - 1], fast = [...moving.values()].some((m) => m.ctrl) && settings.get('mouseKeysCtrl') ? 3 : [...moving.values()].some((m) => m.shift) && settings.get('mouseKeysCtrl') ? 0.2 : 1;
    const speed = top * fast * clamp((now - since) / ramp, 0.08, 1) * dt / 1000; let x = 0, y = 0; for (const { way } of moving.values()) { x += way[0]; y += way[1]; }
    move(clamp(x, -1, 1) * speed, clamp(y, -1, 1) * speed); frame = requestAnimationFrame(run);
  }

  /** What the browser does for a real press: the keyboard follows, and the caret goes to the place. */
  function focus(el) {
    const to = el.closest?.('label')?.control ? null : el.closest?.(`${FOCUSABLE}, [tabindex]`); if (to) to.focus({ preventScroll: true }); else if (!el.closest?.('label')) document.activeElement?.blur?.();
    if (to?.matches('select')) { try { to.showPicker?.(); } catch { /* the list opens with Alt and Down instead */ } }
    if (to?.matches(TEXT)) { const p = document.caretPositionFromPoint?.(at.x, at.y); if (p && (p.offsetNode === to || to.contains(p.offsetNode))) try { to.setSelectionRange(p.offset, p.offset); } catch { /* this kind of box has no caret to place */ } }
    if (to?.matches('input[type="range"]')) slideTo(to);
  }
  function slideTo(to) { const r = to.getBoundingClientRect(), lo = Number(to.min || 0), hi = Number(to.max || 100); to.value = String(lo + (hi - lo) * clamp((at.x - r.x) / r.width, 0, 1)); to.dispatchEvent(new Event('input', { bubbles: true })); to.dispatchEvent(new Event('change', { bubbles: true })); }
  function down(b = button) {
    show(); hover(); const el = under(); hold = { el, button: b };
    const go = send(el, 'pointerdown', { button: b }); if (send(el, 'mousedown', { button: b }) && go) focus(el);
    if (b && hold) send(el, 'contextmenu', { button: 2 }); paint();
  }
  function up(count = 1) {
    if (!hold) return; const { el, button: b } = hold; hold = null; const to = el.isConnected ? el : under();
    send(to, 'pointerup', { button: b }); send(to, 'mouseup', { button: b });
    for (const n of line(to)) if (n.hasPointerCapture?.(pointer)) try { n.releasePointerCapture(pointer); } catch { /* let go already */ }
    const end = under(), same = line(el).find((n) => n.contains(end)); if (!b && el.isConnected && same) { send(same, 'click', { detail: count }); if (count === 2) send(same, 'dblclick', { detail: 2 }); }
    hover(); paint();
  }
  const click = () => { down(); up(); };

  // ---- Switched buttons: every press of one is taken as a press of the other ----
  const switched = (e) => e.isTrusted && settings.get('swapButtons') && (e.pointerType ?? 'mouse') === 'mouse', drop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  let last = null, from = null;
  const spotIn = (el) => { const p = document.caretPositionFromPoint?.(at.x, at.y); return p && (p.offsetNode === el || el.contains(p.offsetNode)) ? p.offset : null; };
  const note = (e) => { at.x = e.clientX; at.y = e.clientY; pointer = e.pointerId; keys = { ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey }; };
  const mouse = (type, fn) => addEventListener(type, (e) => { if (switched(e)) fn(e); }, true);
  mouse('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 2) return; drop(e); hide(); note(e); real = true; down(e.button ? 0 : 2);
    const el = hold?.el.closest(TEXT), start = el && !hold.button ? spotIn(el) : null; from = start === null ? null : { el, start };
  });
  mouse('pointermove', (e) => {
    if (!real) return; drop(e); note(e); if (!hold) return; const el = hold.el.isConnected ? hold.el : under(); send(el, 'pointermove', { button: -1 }); send(el, 'mousemove');
    if (hold.button) return; if (el.matches('input[type="range"]')) slideTo(el);
    const now = from && spotIn(from.el); if (from && now !== null) try { from.el.setSelectionRange(Math.min(from.start, now), Math.max(from.start, now), now < from.start ? 'backward' : 'forward'); } catch { /* no text to select in this kind of box */ }
  });
  mouse('pointerup', (e) => {
    if (!real) return; drop(e); note(e); const primary = hold && !hold.button, near = last && e.timeStamp - last.t <= settings.get('doubleClick') && Math.hypot(at.x - last.x, at.y - last.y) < 5;
    up(primary && near ? 2 : 1); last = primary && !near ? { t: e.timeStamp, x: at.x, y: at.y } : null; real = false; from = null; keys = {}; pointer = 1;
  });
  mouse('pointercancel', () => { if (real) { up(); real = false; from = null; keys = {}; pointer = 1; } });
  for (const type of ['mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu']) mouse(type, (e) => { if (type === 'contextmenu' ? e.button === 2 : e.detail && e.button !== 1) drop(e); });
  mouse('mousemove', (e) => { if (real) drop(e); });

  function stop() { moving.clear(); up(); hide(); over = null; }
  settings.on('mouseKeys', () => { if (!on()) stop(); paint(); }); settings.on('mouseKeysTray', paint);

  let asking = false;
  async function offer() {
    if (asking) return; asking = true; const alt = isMac() ? 'Left OPTION' : 'left ALT';
    const r = await os.dialogs.alert({ title: 'MouseKeys', icon: 'mouse', sound: 'keyHigh', text: `You pressed ${alt}, left SHIFT and NUM LOCK.\n\nMouseKeys lets you move the pointer with the number pad on your keyboard.\n\nTo turn on MouseKeys, click OK. To leave it off, click Cancel. To change how it works, click Settings.`, buttons: [{ label: 'OK', value: 'on' }, { label: 'Cancel', value: null }, { label: '&Settings', value: 'set' }], cancel: null });
    asking = false; if (r === 'on') settings.set('mouseKeys', true); else if (r === 'set') launch('access', { tab: 'mouse' });
  }
  addEventListener('keydown', (e) => {
    if (!e.isTrusted || !ready()) return; const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.code === 'NumLock' && e.altKey && e.shiftKey && settings.get('mouseKeysHotkey')) { eat(); if (on()) { settings.set('mouseKeys', false); play('keyLow'); } else offer(); return; }
    if (!on() || !e.code.startsWith('Numpad') || (e.altKey || e.metaKey)) return;
    if (settings.get('mouseKeysNum') !== e.getModifierState('NumLock')) return;
    if (WAYS[e.code]) { eat(); if (e.repeat) return; if (!moving.size) { since = before = performance.now(); } moving.set(e.code, { way: WAYS[e.code], ctrl: e.ctrlKey, shift: e.shiftKey }); move(WAYS[e.code][0], WAYS[e.code][1]); if (!frame) frame = requestAnimationFrame(run); return; }
    const act = { Numpad5: () => { if (hold) up(); else click(); }, NumpadAdd: () => { if (hold) up(); click(); down(); up(2); }, Numpad0: () => { if (!hold) down(); }, NumpadDecimal: () => up() }[e.code];
    if (act) { eat(); if (!e.repeat) act(); } else if (e.code in BUTTONS) { eat(); button = BUTTONS[e.code]; paint(); os.announce(tray.title); }
  }, true);
  addEventListener('keyup', (e) => { if (moving.delete(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  addEventListener('pointermove', (e) => { if (!e.isTrusted || e.pointerType === 'touch') return; at.x = e.clientX; at.y = e.clientY; if (picture && (e.movementX || e.movementY)) { up(); hide(); } }, { capture: true, passive: true });
  addEventListener('blur', () => { moving.clear(); up(); });
  queueMicrotask(paint);
}
