// System-wide keys. Browsers and operating systems keep some classic shortcuts
// for themselves, so each one has a Windows alternative listed in Help.
import { installFileDrop } from './dropfiles.js';
import { h, isEditable, isMac } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { pictureOf } from './snapshot.js';
import { menuOpen } from '../core/menu.js';
import { launch } from '../core/registry.js';
import { noteForFocus } from '../core/whatsthis.js';

const C = isMac() ? 'Control+Option' : 'Ctrl+Alt';
const A = isMac() ? 'Option' : 'Alt';
export const SHORTCUTS = [
  ['Windows', [
    ['Switch between windows', `${A}+\` (hold ${A}, press \` again)`, 'Alt+Tab'],
    ['Close the active window', `${C}+Q`, 'Alt+F4'],
    ['Minimize the active window', `${C}+M`, ''],
    ['Open the window menu', `${C}+Space`, 'Alt+Space'],
    ['Show the desktop', `${C}+D`, 'Win+D'],
    ['Go to desktop 1 to 4, or see all of them (Desktop Manager)', `${C}+1 to 4, ${C}+0`, 'Win+1 to 4, Win+V'],
  ]],
  ['System', [
    ['Help, or what a control in a settings window does', 'F1', 'F1'],
    ['Open the Start menu', `${C}+S`, 'Ctrl+Esc or Win'],
    ['Move between desktop, taskbar and window', 'F6', ''],
    ['Task Manager', `${C}+T`, 'Ctrl+Alt+Del'],
    ['Run', `${C}+R`, 'Win+R'],
    ['Search', `${C}+F`, 'Win+F'],
    ['My Computer', `${C}+E`, 'Win+E'],
    ['Lock the computer', `${C}+L`, 'Win+L'],
    ['Turn StickyKeys on or off', 'Shift, five times', 'Shift, five times'],
    ['Turn MouseKeys on or off', `Left ${A}+left Shift+Num Lock`, 'Left Alt+left Shift+Num Lock'],
    ['Turn FilterKeys on', 'Right Shift, held for 8 seconds', 'Right Shift, held for 8 seconds'],
  ]],
  ['Menus', [
    ['Open a menu by its underlined letter', `${A}+letter`, 'Alt+letter'],
    ['Go to the menu bar', 'F10', 'Alt'],
    ['Shortcut menu for the selected item', 'Shift+F10', 'Menu key'],
    ['Close a menu or dialog', 'Escape', 'Escape'],
  ]],
  ['Files and icons', [
    ['Open', 'Enter', 'Enter'], ['Rename', 'F2', 'F2'], ['Refresh', 'F5', 'F5'],
    ['Delete to the Recycle Bin', isMac() ? 'Delete or Command+Backspace' : 'Delete', 'Delete'], ['Delete for good', 'Shift+Delete', 'Shift+Delete'],
    ['Select everything', isMac() ? 'Command+A' : 'Ctrl+A', 'Ctrl+A'], ['Cut, copy, paste', isMac() ? 'Command+X, C, V' : 'Ctrl+X, C, V', 'Ctrl+X, C, V'],
    ['Up one folder', 'Backspace', 'Backspace'],
    ['Search from a folder', 'F3', 'F3'], ['Properties', `${A}+Enter`, 'Alt+Enter'],
    ['Open or close a folder in the Folders list, or open all of it', '+ and -, *', '+ and - and * on the number pad'],
  ]],
];

/** The Help topic F1 opens in each program. */
const HELP_FOR = { explorer: 'files', zipfolder: 'files', extract: 'files', search: 'files', paint: 'pictures', viewer: 'pictures', mail: 'mail', compose: 'mail', addresses: 'mail', contact: 'mail', printers: 'print', addprinter: 'print', netstatus: 'network', addplace: 'network', tasks: 'tasks', addtask: 'tasks', media: 'sound', recorder: 'sound', volume: 'sound', osk: 'access', magnifier: 'access', narrator: 'access', utilman: 'access', restore: 'undo', taskmgr: 'stuck', browser: 'sites', inetopt: 'sites' };

export function installShortcuts(os) {
  const { wm } = os;
  let sw = null; // the window switcher
  function switcher(dir) {
    const list = sw?.list || wm.stack().filter((w) => !w.owner && wm.listed(w));
    if (!list.length) return;
    if (!sw) {
      const title = h('p');
      const el = h('div', { class: 'switcher', role: 'listbox', 'aria-label': 'Switch windows' }, h('div', { class: 'switcher-grid' }, list.map((w) => h('div', { role: 'option', class: 'switcher-item' }, icon(w.iconName, 32)))), title), shot = settings.get('altTabPreview') && !wm.compact ? h('div', { class: 'switcher-shot', 'aria-hidden': 'true' }) : null; if (shot) { el.classList.add('pictured'); el.append(shot); }
      document.getElementById('overlays').append(el);
      const top = (w) => { while (w?.owner) w = w.owner; return w; };
      sw = { el, title, list, shot, i: top(wm.active) === list[0] && !list[0].minimized ? 0 : -1 };
      if (sw.i < 0 && dir < 0) sw.i = 0;
    }
    sw.i = (sw.i + dir + list.length) % list.length;
    [...sw.el.querySelectorAll('.switcher-item')].forEach((o, i) => o.setAttribute('aria-selected', String(i === sw.i)));
    sw.title.textContent = list[sw.i].title;
    if (sw.shot) { const w = list[sw.i], c = pictureOf(w), k = Math.min(1, 380 / w.rect.w, 250 / w.rect.h); Object.assign(c.el.style, { left: 0, top: 0, transform: `scale(${k})` }); Object.assign(sw.shot.style, { width: `${w.rect.w * k}px`, height: `${w.rect.h * k}px` }); sw.shot.replaceChildren(c.el); c.settle(); }
    os.announce(list[sw.i].title);
  }
  function commit(go = true) { if (!sw) return; const w = sw.list[sw.i]; sw.el.remove(); sw = null; if (go && !w.closed) w.focus(); }

  const onDesk = () => os.shell.state === 'desktop' && !document.getElementById('crash');
  addEventListener('keydown', (e) => {
    if (!onDesk() || os.desks?.previewing) return;
    const w = wm.active;
    const letter = e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : '';
    const stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (sw) {
      if (e.key === 'Escape') { stop(); commit(false); return; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { stop(); switcher(e.key === 'ArrowRight' ? 1 : -1); return; }
      if (e.key === 'Enter') { stop(); commit(); return; }
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.code === 'Backquote' || e.key === 'Tab')) { stop(); switcher(e.shiftKey ? -1 : 1); return; }
    if (e.altKey && e.key === 'F4') { stop(); w ? w.close() : os.shell.powerDialog(); return; }
    if (e.ctrlKey && !e.altKey && e.key === 'Escape') { stop(); os.startMenu.toggle(); return; }
    if (e.ctrlKey && e.altKey && !e.metaKey) {
      if (e.key === 'Delete' || e.key === 'Backspace') { stop(); os.shell.attention(); return; } // where the computer itself does not keep these keys
      const fn = { q: () => (w ? w.close() : os.shell.powerDialog()), m: () => w && (w.owner ? null : w.minimize()), d: () => wm.toggleDesktop(), s: () => os.startMenu.toggle(), t: () => launch('taskmgr'), r: () => launch('run'), u: () => launch('utilman'), f: () => launch('search'), e: () => launch('explorer', { folder: 'computer' }, { force: true }), l: () => os.shell.switchUser() }[letter];
      if (fn) { stop(); fn(); return; }
      const digit = /^(?:Digit|Numpad)([0-4])$/.exec(e.code)?.[1];
      if (digit && os.desks?.on()) { stop(); if (digit === '0') os.desks.preview(); else os.desks.go(digit - 1); return; }
      if (e.code === 'Space') { stop(); w?.systemMenu({ anchor: w.titlebar, side: 'below' }); return; }
    }
    if (menuOpen() || os.startMenu.isOpen) return;
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && letter && w?.menubar) { if (w.menubar.openByKey(letter)) stop(); return; }
    if (e.key === 'F10' && !e.shiftKey && w?.menubar) { stop(); w.menubar.focusFirst(); return; }
    if (e.key === 'F1' && !e.ctrlKey && !e.metaKey && !e.altKey) { stop(); if (w?.sheet) noteForFocus(w); else launch('help', HELP_FOR[w?.appId] ? { topic: HELP_FOR[w.appId] } : {}); return; }
    if (e.key === 'F6' && !(w?.ownsF6?.() && w.el.contains(document.activeElement))) { // Calculator's Scientific view has its own F6
      stop();
      const zone = document.getElementById('taskbar').contains(document.activeElement) ? 'bar' : document.getElementById('desktop').contains(document.activeElement) ? 'desk' : 'win';
      const top = wm.stack().find((x) => !x.minimized && wm.here(x));
      const next = { win: 'bar', bar: 'desk', desk: 'win' }[zone];
      if (next === 'bar') os.taskbar.start.focus(); else if (next === 'desk' || !top) os.desktop.focus(); else top.focus();
      return;
    }
    if (e.key === 'F5' && !e.ctrlKey && !e.shiftKey && !e.metaKey && (!w || !isEditable(document.activeElement)) && document.activeElement?.closest('.fileview')) e.preventDefault();
  }, true);
  addEventListener('keyup', (e) => { if (sw && e.key === 'Alt') commit(); }, true);
  addEventListener('blur', () => commit(false));

  // Our own menus replace the browser's, except where text can be edited or a link copied.
  document.addEventListener('contextmenu', (e) => { if (!isEditable(e.target) && !e.target.closest?.('a[href], .selectable')) e.preventDefault(); });
  installFileDrop(os); // before the rule below, which refuses everything else
  // Dropping a file on the page must never navigate away from it.
  for (const t of ['dragover', 'drop']) addEventListener(t, (e) => { if (!e.defaultPrevented && !e.target.closest?.('[data-filedrop]')) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'none'; } });
}
