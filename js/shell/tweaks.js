// What the settings of Tweak UI do, and the Address toolbar.
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { timing, menuOpen } from '../core/menu.js';
import { runCommand } from '../apps/system.js';
import { Scope } from '../core/scope.js';
import { mirror } from './mirror.js';

export function installTweaks(os) {
  const { wm } = os, root = document.documentElement;
  const follow = (k, fn) => { settings.on(k, () => fn(settings.get(k))); fn(settings.get(k)); };
  follow('winMotion', (v) => { wm.motion = v; });
  follow('dragFull', (v) => { wm.dragFull = v; });
  const links = () => { if (settings.get('singleClick')) root.dataset.oneClick = settings.get('linkLines'); else delete root.dataset.oneClick; };
  follow('singleClick', links); follow('linkLines', links);
  follow('iconShadow', (v) => root.toggleAttribute('data-flat-labels', !v));
  follow('menuEffect', (v) => { root.dataset.menus = v; });
  follow('menuShadow', (v) => root.toggleAttribute('data-flat-menus', !v));
  // The underlined letters show from the first press of Alt or F10 until the mouse is used.
  const letters = (on) => root.toggleAttribute('data-letters', on || !settings.get('hideUnderlines'));
  follow('hideUnderlines', () => letters(false));
  addEventListener('keydown', (e) => { if (['Alt', 'F10', 'ContextMenu'].includes(e.key)) letters(true); }, true);
  addEventListener('pointerdown', () => letters(false), true);
  follow('menuDelay', (v) => { timing.hover = v; });
  follow('thumbSize', (v) => root.style.setProperty('--thumb', `${v}px`));
  follow('netSharing', (v) => root.toggleAttribute('data-unshared', !v));
  follow('shortcutMark', (v) => { root.dataset.mark = v; });

  const note = h('p', { class: 'desk-version', 'aria-hidden': 'true' }, 'Windows XP', h('br'), 'Version 5.1 (Hammad Shahid edition)');
  follow('showVersion', (v) => { if (v) document.getElementById('wallpaper').append(note); else note.remove(); });

  // Activation follows the mouse. It waits, so that crossing a window does not bring it up.
  let over = 0;
  document.addEventListener('pointerover', (e) => {
    clearTimeout(over);
    if (!settings.get('hoverFocus') || e.pointerType !== 'mouse' || e.buttons) return;
    const w = wm.windows.find((x) => x.el.contains(e.target));
    if (!w || w === wm.active) return;
    over = setTimeout(() => { if (!w.closed && w !== wm.active && !w.blocked && !menuOpen() && w.el.matches(':hover')) w.focus({ raise: settings.get('hoverRaise') }); }, settings.get('hoverDelay'));
  });

  // The Address toolbar opens whatever Run can open.
  const field = h('input', { type: 'text', class: 'field', 'aria-label': 'Address', placeholder: 'Address', autocomplete: 'off', spellcheck: false });
  const bar = h('form', { class: 'address-band', role: 'search', 'aria-label': 'Address toolbar', onsubmit: (e) => {
    e.preventDefault(); const v = field.value.trim(); if (!v) return;
    if (runCommand(os, v)) field.value = ''; else os.dialogs.error(`Windows cannot find "${v}". Make sure you typed the name correctly, and then try again.`, v.slice(0, 40)).then(() => field.select());
  } }, field, h('button', { type: 'submit', class: 'desk-btn', 'aria-label': 'Go', title: 'Go' }, icon('forward', 20)));
  // Taskbar Magnifier shows what is under the pointer. A click changes how large.
  const lens = h('button', { type: 'button', class: 'mag-band', onclick: () => settings.set('magBandLevel', { 2: 3, 3: 4, 4: 2 }[settings.get('magBandLevel')]) });
  let looking = null;
  function lensSays() { const t = `Taskbar Magnifier, ${settings.get('magBandLevel')} times larger`; lens.title = `${t}. Click to change.`; lens.setAttribute('aria-label', t); }
  function lensOn() {
    const on = settings.get('magBand') && !wm.compact; if (on === !!looking) return;
    if (!on) { looking.dispose(); looking = null; os.taskbar.band(lens, false); return; }
    looking = new Scope('taskbar magnifier'); const frame = h('iframe', { srcdoc: '<!DOCTYPE html><title>Magnified view</title>', tabIndex: -1, 'aria-hidden': 'true', title: 'Magnified view' }); lens.replaceChildren(frame);
    let at = { x: innerWidth / 2, y: innerHeight / 2 }, moved = true;
    const aim = () => { moved = false; const z = settings.get('magBandLevel'), w = lens.clientWidth, t = lens.clientHeight; frame.style.width = `${innerWidth}px`; frame.style.height = `${innerHeight}px`; frame.style.transform = `translate(${Math.min(0, Math.max(w - innerWidth * z, w / 2 - at.x * z))}px, ${Math.min(0, Math.max(t - innerHeight * z, t / 2 - at.y * z))}px) scale(${z})`; };
    looking.on(document, 'pointermove', (e) => { at = { x: e.clientX, y: e.clientY }; moved = true; }, { capture: true, passive: true });
    looking.on(document, 'focusin', (e) => { if (!e.target.matches(':focus-visible') || e.target === lens) return; const r = e.target.getBoundingClientRect(); at = { x: r.x + Math.min(r.width / 2, 100), y: r.y + Math.min(r.height / 2, 60) }; moved = true; });
    looking.on(window, 'resize', () => { moved = true; }); looking.on(settings, 'magBandLevel', () => { moved = true; });
    mirror(looking, frame, { every: 200, skip: lens }); looking.loop(() => { if (moved) aim(); });
    os.taskbar.band(lens, true); lensSays();
  }
  settings.on('magBand', lensOn); settings.on('magBandLevel', lensSays); matchMedia('(max-width: 640px), (max-height: 460px)').addEventListener('change', () => setTimeout(lensOn)); queueMicrotask(lensOn);
  const place = () => os.taskbar.band(bar, settings.get('addressBar') && !wm.compact);
  settings.on('addressBar', place); matchMedia('(max-width: 640px), (max-height: 460px)').addEventListener('change', () => setTimeout(place)); place();
}
