// The two-column Start menu.
import { h, focusables } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { launch, getApp, appsIn, isInstalled } from '../core/registry.js';
import { openMenu, closeMenus, menuOpen } from '../core/menu.js';
import { avatar } from '../core/avatars.js';
import { play } from '../core/sound.js';
import { person } from '../content.js';
import { pinned, programMenu } from './pins.js';

const NOTE = { resume: 'Experience and skills', projects: 'Emulsion, RentBack, Foreman', contact: 'LinkedIn, GitHub, X, email' };
const BESIDE = ['about', 'control', 'browser', 'help', 'search', 'run']; // already in the right column
const FREQUENT = ['orbit', 'pinball', 'media', 'paint', 'solitaire', 'mines'];

export function createStartMenu(os) {
  let el = null;
  const start = () => document.getElementById('start-button');
  const run = (fn) => () => { close(false); play('click'); fn(); };

  function programs() {
    const folder = (label, cat) => ({ label, icon: 'folder', items: () => appsIn(cat).map((a) => ({ label: a.name, icon: a.icon, context: () => programMenu(os, a.id, { open: run(() => launch(a.id)) }), action: run(() => launch(a.id)) })) });
    return [folder('Accessories', 'Accessories'), folder('Games', 'Games'), folder('System Tools', 'System'), { sep: true }, ...appsIn('Portfolio').map((a) => ({ label: a.name, icon: a.icon, context: () => programMenu(os, a.id, { open: run(() => launch(a.id)) }), action: run(() => launch(a.id)) }))];
  }

  function build() {
    const big = (id, sub, recent) => { const a = getApp(id); return h('button', { type: 'button', class: 'sm-item sm-big', dataset: { app: id }, onclick: run(() => launch(id)), oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); openMenu(programMenu(os, id, { recent, open: run(() => launch(id)) }), e.clientX ? { x: e.clientX, y: e.clientY } : { anchor: e.currentTarget }, { label: `${a.name} menu` }); } }, icon(a.icon, 32), h('span', null, sub ? h('b', null, a.name) : a.name, sub ? h('small', null, sub) : null)); };
    const place = (label, ic, fn, bold) => h('button', { type: 'button', class: `sm-item${bold ? ' bold' : ''}`, onclick: run(fn) }, icon(ic, 24), h('span', null, label));
    const pins = pinned('start'), gone = settings.get('hiddenApps'), recent = [...settings.get('recentApps'), ...FREQUENT].filter((id, i, a) => isInstalled(id) && !pins.includes(id) && !BESIDE.includes(id) && !gone.includes(id) && a.indexOf(id) === i).slice(0, Math.max(0, 8 - pins.length));
    const all = h('button', { type: 'button', class: 'sm-all', 'aria-haspopup': 'menu' }, h('b', null, 'All Programs'), h('span', { class: 'sm-arrow', 'aria-hidden': 'true' }));
    const flyout = () => { if (!menuOpen()) openMenu(programs, { anchor: all, side: 'right' }, { label: 'All Programs', opener: all, focus: 'first', className: 'programs' }); };
    all.addEventListener('click', flyout);
    all.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); flyout(); } });
    let hover = 0;
    all.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = setTimeout(() => el && flyout(), 350); });
    all.addEventListener('pointerleave', () => clearTimeout(hover));

    return h('div', { class: 'start-menu', id: 'start-menu', role: 'dialog', 'aria-label': 'Start menu' },
      h('header', { class: 'sm-head' }, avatar(48), h('strong', null, person.name)),
      h('div', { class: 'sm-cols' },
        h('div', { class: 'sm-left' }, pins.map((id) => big(id, NOTE[id])), pins.length && recent.length ? h('hr') : null, recent.map((id) => big(id, '', true)), h('span', { class: 'sm-space' }), h('hr'), all),
        h('div', { class: 'sm-right' },
          place('My Documents', 'documents', () => launch('explorer', { folder: 'documents' }), true),
          place('My Pictures', 'pictures', () => launch('explorer', { folder: 'pictures' }), true),
          place('My Music', 'music', () => launch('explorer', { folder: 'music' }), true),
          place('My Computer', 'computer', () => launch('explorer', { folder: 'computer' }), true),
          place('My Network Places', 'network', () => launch('explorer', { folder: 'network' }), true), h('hr'),
          place('About Me', 'about', () => launch('about')),
          place('Internet Explorer', 'browser', () => launch('browser')), h('hr'),
          place('Control Panel', 'control', () => launch('control')),
          place('Printers and Faxes', 'print', () => launch('printers')),
          place('Help and Support', 'help', () => launch('help')),
          place('Search', 'search', () => launch('search')),
          place('Run...', 'run', () => launch('run')))),
      h('footer', { class: 'sm-foot' },
        h('button', { type: 'button', class: 'sm-power', onclick: run(() => os.shell.logOffDialog()) }, icon('logoff', 24), h('span', null, 'Log Off')),
        h('button', { type: 'button', class: 'sm-power', onclick: run(() => os.shell.powerDialog()) }, icon('shutdown', 24), h('span', null, 'Turn Off'))));
  }

  const onDown = (e) => { if (!el.contains(e.target) && !start().contains(e.target) && !e.target.closest('.menu')) close(false); };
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

  function open() {
    if (el) return;
    closeMenus({ refocus: false });
    os.taskbar.closePopup();
    os.balloons.dismiss();
    el = build();
    document.getElementById('overlays').append(el);
    start().setAttribute('aria-expanded', 'true');
    start().classList.add('open');
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    addEventListener('blur', onBlur);
    focusables(el)[0].focus({ preventScroll: true });
    play('click');
  }
  function close(refocus = true) {
    if (!el) return;
    closeMenus({ refocus: false });
    el.remove();
    el = null;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey);
    removeEventListener('blur', onBlur);
    start().setAttribute('aria-expanded', 'false');
    start().classList.remove('open');
    if (refocus) start().focus();
  }
  // Pinning or removing something redraws the open menu.
  for (const k of ['startPins', 'recentApps', 'hiddenApps', 'removedApps']) settings.on(k, () => { if (!el) return; const fresh = build(); el.replaceWith(fresh); el = fresh; focusables(el)[0].focus({ preventScroll: true }); });
  return { open, close, toggle: () => (el ? close(true) : open()), get isOpen() { return !!el; } };
}
