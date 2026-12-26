// Virtual Desktop Manager: four desktops with their own windows and background,
// a small toolbar on the taskbar, and a view of all four at once.
import { h, reducedMotion } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { openMenu, closeMenus } from '../core/menu.js';
import { launch } from '../core/registry.js';
import { copyOf, pictureOf } from './snapshot.js';

export const DESKS = 4;

export function createDesks(os) {
  const { wm } = os, on = () => settings.get('deskTools') && !wm.compact;
  let view = null;
  const count = (i) => wm.topLevel().filter((w) => w.desk === i).length;
  const says = (i) => `Desktop ${i + 1}, ${count(i) === 1 ? '1 window' : `${count(i)} windows`}`;

  // ---- The toolbar ----
  const all = h('button', { type: 'button', class: 'desk-btn desk-all', title: 'Preview all desktops', 'aria-label': 'Preview all desktops', onclick: () => preview() }, icon('desks', 20));
  const buttons = Array.from({ length: DESKS }, (_, i) => h('button', { type: 'button', class: 'desk-btn', onclick: () => go(i) }, i + 1));
  const band = h('div', { class: 'desk-band', role: 'toolbar', 'aria-label': 'Desktop Manager' }, all, ...buttons);
  band.addEventListener('contextmenu', (e) => {
    e.preventDefault(); e.stopPropagation();
    openMenu([
      { label: '&Preview All Desktops', bold: true, icon: 'desks', action: () => preview() }, { sep: true },
      ...buttons.map((_, i) => ({ label: `Desktop &${i + 1}`, radio: wm.desk === i, shortcut: `Ctrl+Alt+${i + 1}`, action: () => go(i) })), { sep: true },
      { label: '&Shared Desktops', checked: settings.get('deskShared'), action: () => settings.set('deskShared', !settings.get('deskShared')) },
      { label: 'Use &Animations', checked: settings.get('deskMotion'), action: () => settings.set('deskMotion', !settings.get('deskMotion')) }, { sep: true },
      { label: '&Configure Desktops...', action: () => launch('deskman') },
    ], { x: e.clientX || band.getBoundingClientRect().left, y: e.clientY || band.getBoundingClientRect().top }, { label: 'Desktop Manager menu' });
  });
  function paint() {
    buttons.forEach((b, i) => { b.setAttribute('aria-pressed', String(wm.desk === i)); b.title = says(i); b.setAttribute('aria-label', says(i)); b.classList.toggle('full', count(i) > 0); });
  }

  // ---- Changing desktops ----
  function go(i) {
    if (!on() || i === wm.desk || i < 0 || i >= DESKS) return;
    const from = wm.desk; closeMenus({ refocus: false }); wm.switchDesk(i);
    os.announce(says(i));
    if (settings.get('deskMotion') && !reducedMotion()) document.getElementById('windows').animate([{ transform: `translateX(${i > from ? 60 : -60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' });
  }

  /** All four desktops, a quarter of the screen each. */
  function preview() {
    if (view || !on()) return;
    const back = document.activeElement, a = wm.area(), settle = [], icons = document.getElementById('icons');
    const fit = getComputedStyle(document.getElementById('wallpaper'));
    const cells = Array.from({ length: DESKS }, (_, i) => {
      const scene = h('div', { class: 'desk-scene', inert: true, 'aria-hidden': 'true', style: { width: `${a.w}px`, height: `${a.h}px` } }), src = os.wallpaper.source(os.wallpaper.paperOf(i));
      Object.assign(scene.style, { backgroundColor: fit.backgroundColor, backgroundImage: src ? src.css : 'none', backgroundSize: fit.backgroundSize, backgroundRepeat: fit.backgroundRepeat, backgroundPosition: 'center' });
      const pic = copyOf(icons); pic.el.className = 'desk-icons'; scene.append(pic.el);
      for (const w of wm.stack().reverse()) {
        let top = w; while (top.owner) top = top.owner;
        if (top.desk !== i || top.minimized || top.toolWindow) continue;
        const c = pictureOf(w); c.el.classList.remove('active'); settle.push(c.settle); scene.append(c.el);
      }
      return h('button', { type: 'button', class: 'desk-cell', 'aria-label': `${says(i)}${wm.desk === i ? ', in view' : ''}`, 'aria-current': wm.desk === i ? 'true' : null, onclick: () => pick(i) }, scene, h('span', { class: 'desk-number', 'aria-hidden': 'true' }, i + 1));
    });
    const el = h('div', { class: 'desk-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'All desktops' }, cells), off = new AbortController(), { signal } = off;
    const close = (refocus = true) => { off.abort(); el.remove(); view = null; if (refocus) (back?.isConnected ? back : os.desktop).focus(); };
    const pick = (i) => { close(i === wm.desk); go(i); };
    const size = () => { const r = cells[0].getBoundingClientRect(), k = Math.min(r.width / a.w, r.height / a.h); el.style.setProperty('--k', k); };
    addEventListener('keydown', (e) => {
      const i = cells.indexOf(document.activeElement), to = { ArrowRight: i ^ 1, ArrowLeft: i ^ 1, ArrowUp: i ^ 2, ArrowDown: i ^ 2 }[e.key];
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (to !== undefined && i >= 0) { e.preventDefault(); e.stopPropagation(); cells[to].focus(); }
      else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); pick(e.key - 1); } else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); cells[(i + (e.shiftKey ? DESKS - 1 : 1)) % DESKS].focus(); }
      else if (e.key !== 'Enter' && e.key !== ' ') e.stopPropagation();
    }, { capture: true, signal });
    addEventListener('resize', () => close(), { signal });
    view = { el, close }; document.getElementById('overlays').append(el); size(); for (const f of settle) f();
    cells[wm.desk].focus();
  }

  // ---- Switching it on and off ----
  function set() {
    view?.close(false); wm.shared = settings.get('deskShared');
    if (!on()) wm.gather();
    os.taskbar.band(band, on()); paint(); wm.emit('change');
  }
  for (const k of ['deskTools', 'deskShared']) settings.on(k, set);
  matchMedia('(max-width: 640px), (max-height: 460px)').addEventListener('change', () => setTimeout(set));
  wm.on('change', paint); set();
  wm.moveMenu = (w) => (on() && !w.owner ? { label: 'Move &to Desktop', items: Array.from({ length: DESKS }, (_, i) => ({ label: `Desktop &${i + 1}`, radio: w.desk === i, action: () => { wm.sendToDesk(w, i); os.announce(`${w.title} is on desktop ${i + 1}.`); } })) } : null);
  os.bus.on('state', (now) => { if (now !== 'desktop') { view?.close(false); wm.switchDesk(0, { next: false }); } });

  return {
    on, go, preview, get previewing() { return !!view; } };
}
