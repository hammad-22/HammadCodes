// What the settings of Tweak UI do, and the Address toolbar.
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { timing, menuOpen } from '../core/menu.js';
import { runCommand } from '../apps/system.js';

export function installTweaks(os) {
  const { wm } = os, root = document.documentElement;
  const follow = (k, fn) => { settings.on(k, () => fn(settings.get(k))); fn(settings.get(k)); };
  follow('winMotion', (v) => { wm.motion = v; });
  follow('menuDelay', (v) => { timing.hover = v; });
  follow('thumbSize', (v) => root.style.setProperty('--thumb', `${v}px`));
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
  const place = () => os.taskbar.band(bar, settings.get('addressBar') && !wm.compact);
  settings.on('addressBar', place); matchMedia('(max-width: 640px), (max-height: 460px)').addEventListener('change', () => setTimeout(place)); place();
}
