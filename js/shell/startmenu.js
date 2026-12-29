// The two-column Start menu.
import { barred } from '../core/policy.js';
import { h, focusables } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { launch, getApp, appsIn, isInstalled, iconFor } from '../core/registry.js';
import { openMenu, closeMenus, menuOpen } from '../core/menu.js';
import { avatar } from '../core/avatars.js';
import { play } from '../core/sound.js';
import { pinned, programMenu } from './pins.js';
import { fullName } from '../core/account.js';

const NOTE = { resume: 'Experience and skills', projects: 'Emulsion, RentBack, Foreman', contact: 'LinkedIn, GitHub, X, email' };
const BESIDE = ['about', 'control', 'browser', 'help', 'search', 'run']; // already in the right column
const TOP = ['browser', 'mail', 'media', 'messenger', 'moviemaker'];
const FOLDERS = { comm: ['hyperterm', 'netconn', 'netsetup', 'remote', 'whiteboard'], access: ['accwiz', 'magnifier', 'narrator', 'osk', 'utilman'], fun: ['recorder', 'volume', 'dancer', 'alarm', 'cdlabel', 'analog'], system: ['backup', 'charmap', 'eudcedit', 'clipbrd', 'defrag', 'cleanup', 'transfer', 'iexpress', 'tasks', 'security', 'msinfo', 'restore'], admin: ['compmgmt', 'eventvwr', 'perfmon', 'services', 'taskmgr', 'gpedit'] };
const FREQUENT = ['orbit', 'pinball', 'media', 'paint', 'solitaire', 'mines'];

export function createStartMenu(os) {
  let el = null;
  const start = () => document.getElementById('start-button');
  const run = (fn) => () => { close(false); play('click'); fn(); };

  // All Programs, filed as XP filed them. A program named nowhere here still
  // shows up: under Accessories, or in System Tools if it belongs to the system.
  function programs() {
    const row = (id) => { const a = getApp(id); return isInstalled(id) && { label: a.name.replace(/&/g, '&&'), icon: a.icon, context: () => programMenu(os, id, { open: run(() => launch(id)) }), action: run(() => launch(id)) }; };
    const named = [...Object.values(FOLDERS).flat(), ...TOP, ...BESIDE, 'printers', 'display', 'wupdate'], rest = (cat) => appsIn(cat).map((a) => a.id).filter((id) => !named.includes(id));
    const byName = (ids) => ids.filter(isInstalled).sort((a, b) => getApp(a).name.localeCompare(getApp(b).name)).map(row);
    const folder = (label, items) => ({ label, icon: 'folder', items });
    return [
      ...appsIn('Portfolio').map((a) => row(a.id)), { label: 'Set Program Access and Defaults', icon: 'startdefaults', action: run(() => launch('programs', { view: 'defaults' })) }, row('wupdate'), { sep: true },
      folder('Accessories', () => [folder('Accessibility', () => byName(FOLDERS.access)), folder('Communications', () => byName(FOLDERS.comm)), folder('Entertainment', () => byName(FOLDERS.fun)), folder('System Tools', () => byName([...FOLDERS.system, ...rest('System')])), ...byName(rest('Accessories'))]),
      folder('Administrative Tools', () => byName(FOLDERS.admin)), folder('Games', () => appsIn('Games').map((a) => row(a.id))), folder('PowerToys for Windows XP', () => appsIn('PowerToys').map((a) => row(a.id))), { ...folder('Startup', () => os.vfs.children('startup').map(fileRow)), context: () => [{ label: '&Open', bold: true, action: run(() => launch('explorer', { folder: 'startup' })) }] }, { sep: true }, ...TOP.map(row),
    ];
  }
  const fileRow = (n) => ({ label: n.name.replace(/&/g, '&&'), icon: iconFor(n), action: run(() => os.files.open(n)) });
  const recentDocs = () => settings.get('recentDocs').map((id) => os.vfs.get(id)).filter((n) => n && !os.vfs.isInside(n.id, 'trash')).map(fileRow);

  /** The one-column menu of Windows 2000, which XP kept as a choice. */
  function classic() {
    const go = (label, ic, id, args) => ({ label, icon: ic, action: run(() => launch(id, args)) });
    return [
      ...pinned('start').map((id) => ({ label: getApp(id).name, icon: getApp(id).icon, context: () => programMenu(os, id, { open: run(() => launch(id)) }), action: run(() => launch(id)) })), { sep: true },
      { label: '&Programs', icon: 'folder', items: programs },
      barred('noRecent') ? null : { label: '&Documents', icon: 'documents', items: () => [go('My Documents', 'documents', 'explorer', { folder: 'documents' }), go('My Pictures', 'pictures', 'explorer', { folder: 'pictures' }), { sep: true }, ...(settings.get('startDocs') ? recentDocs() : [])] },
      { label: '&Settings', icon: 'control', items: () => [go('&Control Panel', 'control', 'control'), { sep: true }, go('&Printers and Faxes', 'print', 'printers'), go('&Taskbar and Start Menu', 'taskbar', 'taskbar')] },
      barred('noSearch') ? null : { label: 'Sear&ch', icon: 'search', items: () => [go('For &Files or Folders...', 'search', 'search')] },
      barred('noHelp') ? null : go('&Help and Support', 'help', 'help'), barred('noRun') ? null : go('&Run...', 'run', 'run'), { sep: true },
      barred('noLogOff') ? null : { label: `&Log Off ${fullName}...`, icon: 'logoff', action: run(() => os.shell.logOffDialog()) }, barred('noClose') ? null : { label: 'T&urn Off Computer...', icon: 'shutdown', action: run(() => os.shell.powerDialog()) },
    ].filter(Boolean);
  }

  function build() {
    const big = (id, sub, recent) => { const a = getApp(id); return h('button', { type: 'button', class: 'sm-item sm-big', dataset: { app: id }, onclick: run(() => launch(id)), oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); openMenu(programMenu(os, id, { recent, open: run(() => launch(id)) }), e.clientX ? { x: e.clientX, y: e.clientY } : { anchor: e.currentTarget }, { label: `${a.name} menu` }); } }, icon(a.icon, settings.get('startLarge') ? 32 : 16), h('span', null, sub && settings.get('startLarge') ? h('b', null, a.name) : a.name, sub && settings.get('startLarge') ? h('small', null, sub) : null)); };
    const place = (label, ic, fn, bold, menu) => h('button', { type: 'button', class: `sm-item${bold ? ' bold' : ''}`, onclick: run(fn), oncontextmenu: menu ? (e) => { e.preventDefault(); e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openMenu(menu(), e.button === 2 ? { x: e.clientX, y: e.clientY } : { x: r.left + 30, y: r.bottom - 6 }, { label, ignore: document.querySelector('.start-menu') }); } : null }, icon(ic, 24), h('span', null, label));
    const pins = pinned('start'), gone = settings.get('hiddenApps'), recent = [...settings.get('recentApps'), ...FREQUENT].filter((id, i, a) => isInstalled(id) && !pins.includes(id) && !BESIDE.includes(id) && !gone.includes(id) && a.indexOf(id) === i).slice(0, settings.get('startCount'));
    const all = h('button', { type: 'button', class: 'sm-all', 'aria-haspopup': 'menu' }, h('b', null, 'All Programs'), h('span', { class: 'sm-arrow', 'aria-hidden': 'true' }));
    const flies = (b, items, label) => {
      const flyout = () => { if (!menuOpen()) openMenu(items, { anchor: b, side: 'right' }, { label, opener: b, focus: 'first', className: 'programs' }); };
      let hover = 0;
      b.addEventListener('click', flyout);
      b.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); flyout(); } });
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && settings.get('startHover')) hover = setTimeout(() => el && flyout(), 350); });
      b.addEventListener('pointerleave', () => clearTimeout(hover));
      return b;
    };
    flies(all, programs, 'All Programs');
    const recentRow = () => flies(h('button', { type: 'button', class: 'sm-item bold sm-docs', 'aria-haspopup': 'menu' }, icon('documents', 24), h('span', null, 'My Recent Documents'), h('i', { class: 'menu-arrow', 'aria-hidden': 'true' })), recentDocs, 'My Recent Documents');

    return h('div', { class: `start-menu${settings.get('startLarge') ? '' : ' small'}`, id: 'start-menu', role: 'dialog', 'aria-label': 'Start menu' },
      h('header', { class: 'sm-head' }, avatar(48), h('strong', null, fullName)),
      h('div', { class: 'sm-cols' },
        h('div', { class: 'sm-left' }, pins.map((id) => big(id, NOTE[id])), pins.length && recent.length ? h('hr') : null, recent.map((id) => big(id, '', true)), h('span', { class: 'sm-space' }), h('hr'), all),
        h('div', { class: 'sm-right' },
          place('My Documents', 'documents', () => launch('explorer', { folder: 'documents' }), true),
          settings.get('startDocs') && !barred('noRecent') ? recentRow() : null,
          place('My Pictures', 'pictures', () => launch('explorer', { folder: 'pictures' }), true),
          place('My Music', 'music', () => launch('explorer', { folder: 'music' }), true),
          place('My Computer', 'computer', () => launch('explorer', { folder: 'computer' }), true, () => [{ label: '&Open', bold: true, action: run(() => launch('explorer', { folder: 'computer' })) }, { label: '&Search...', icon: 'search', action: run(() => launch('search')) }, { label: 'Mana&ge', action: run(() => launch('compmgmt')) }, { sep: true }, { label: 'P&roperties', action: run(() => launch('system')) }]),
          place('My Network Places', 'network', () => launch('explorer', { folder: 'network' }), true), h('hr'),
          place('About Me', 'about', () => launch('about')),
          place('Internet Explorer', 'browser', () => launch('browser')), h('hr'),
          barred('noControl') ? null : place('Control Panel', 'control', () => launch('control')),
          place('Printers and Faxes', 'print', () => launch('printers')),
          barred('noHelp') ? null : place('Help and Support', 'help', () => launch('help')),
          barred('noSearch') ? null : place('Search', 'search', () => launch('search')),
          barred('noRun') ? null : place('Run...', 'run', () => launch('run')))),
      h('footer', { class: 'sm-foot' },
        barred('noLogOff') ? null : h('button', { type: 'button', class: 'sm-power', onclick: run(() => os.shell.logOffDialog()) }, icon('logoff', 24), h('span', null, 'Log Off')),
        barred('noClose') ? null : h('button', { type: 'button', class: 'sm-power', onclick: run(() => os.shell.powerDialog()) }, icon('shutdown', 24), h('span', null, 'Turn Off Computer'))));
  }

  const onDown = (e) => { if (!el.contains(e.target) && !start().contains(e.target) && !e.target.closest('.menu, .osk')) close(false); };
  const onKey = (e) => {
    if (menuOpen()) return;
    const list = focusables(el), i = list.indexOf(document.activeElement);
    const go = (n) => list[(n + list.length) % list.length]?.focus();
    const right = el.querySelector('.sm-right'), left = el.querySelector('.sm-left');
    if (e.key === 'Escape') close(true);
    else if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i < 0 ? -1 : i - 1);
    else if (e.key === 'ArrowRight' && left.contains(document.activeElement)) focusables(right)[0].focus();
    else if (e.key === 'ArrowLeft' && right.contains(document.activeElement)) focusables(left)[0].focus();
    else if (e.key === 'Tab') go(i + (e.shiftKey ? -1 : 1));
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onBlur = () => { if (document.activeElement?.tagName === 'IFRAME') close(false); };

  let column = false; // the classic menu is open
  const mark = (on) => { start().setAttribute('aria-expanded', String(on)); start().classList.toggle('open', on); };
  function open() {
    if (el || column) return;
    closeMenus({ refocus: false });
    os.taskbar.closePopup();
    os.balloons.dismiss();
    if (settings.get('startStyle') === 'classic') {
      play('click');
      openMenu(classic, { anchor: start(), side: 'above' }, { label: 'Start menu', className: 'programs', rootClass: 'classic-start', rootIcon: 24, opener: start(), ignore: start(), onClose: () => { column = false; mark(false); } });
      column = true; mark(true);
      return;
    }
    el = build();
    document.getElementById('overlays').append(el);
    mark(true);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    addEventListener('blur', onBlur);
    focusables(el)[0].focus({ preventScroll: true });
    play('click');
  }
  function close(refocus = true) {
    if (column) closeMenus({ refocus });
    if (!el) return;
    closeMenus({ refocus: false });
    el.remove();
    el = null;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey);
    removeEventListener('blur', onBlur);
    mark(false);
    if (refocus) start().focus();
  }
  // Pinning or removing something redraws the open menu.
  for (const k of ['startPins', 'startStyle', 'startLarge', 'startCount', 'startDocs', 'recentDocs', 'recentApps', 'hiddenApps', 'removedApps']) settings.on(k, () => { if (!el) return; const fresh = build(); el.replaceWith(fresh); el = fresh; focusables(el)[0].focus({ preventScroll: true }); });
  return { open, close, toggle: () => (el || column ? close(true) : open()), get isOpen() { return !!el || column; } };
}
