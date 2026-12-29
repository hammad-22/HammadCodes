// Taskbar: Start button, window buttons with grouping and overflow, tray, clock.
import { dateText, firstDay, timeText } from '../core/region.js';
import { batteryText } from '../core/power.js';
import { h, clamp } from '../core/util.js';
import { icon } from '../core/icons.js';
import { clockZone } from '../core/world.js';
import { barred } from '../core/policy.js';
import { settings } from '../core/settings.js';
import { openMenu, closeMenus } from '../core/menu.js';
import { play } from '../core/sound.js';
import { pinned, programMenu } from './pins.js';
import { launch, getApp } from '../core/registry.js';

/** The icons beside the clock, for the Customize box. */
export const TRAY = [{ id: 'security', name: 'Security Center', icon: 'shield' }, { id: 'network', name: 'Network connection', icon: 'network.lan' }, { id: 'volume', name: 'Volume', icon: 'volume' }, { id: 'power', name: 'Power', icon: 'battery' }];
export function createTaskbar(os, bar) {
  const { wm } = os;
  const start = h('button', { type: 'button', id: 'start-button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, icon('logo', 20), h('span', null, 'start'));
  const show = h('button', { type: 'button', class: 'quick', 'aria-label': 'Show Desktop', title: 'Show Desktop', onclick: () => wm.toggleDesktop() }, icon('desktop', 20));
  const quick = h('div', { class: 'quick-bar', role: 'toolbar', 'aria-label': 'Quick Launch' });
  const paintQuick = () => quick.replaceChildren(show, ...pinned('quick').map((id) => { const a = getApp(id); return h('button', { type: 'button', class: 'quick quick-app', 'aria-label': a.name, title: a.name, dataset: { app: id }, onclick: () => launch(id), oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); openMenu(programMenu(os, id), { anchor: e.currentTarget, side: 'above' }, { label: `${a.name} menu` }); } }, icon(a.icon, 20)); }));
  settings.on('quickItems', paintQuick); settings.on('removedApps', paintQuick); paintQuick();
  const paintBar = () => { show.hidden = quick.hidden = !settings.get('quickLaunch'); document.documentElement.classList.toggle('auto-hide', settings.get('autoHide')); document.documentElement.classList.toggle('bar-under', !settings.get('barOnTop')); };
  for (const k of ['quickLaunch', 'autoHide', 'barOnTop']) settings.on(k, () => { paintBar(); os.desktop?.layout(); });
  paintBar();
  const strip = h('div', { class: 'task-strip', role: 'toolbar', 'aria-label': 'Running programs' });
  const tray = h('div', { class: 'tray', role: 'group', 'aria-label': 'Notification area' });
  const edge = h('div', { class: 'bar-edge', 'aria-hidden': 'true' });
  bar.append(start, quick, strip, tray, edge);
  // An unlocked taskbar shows its grips and can be dragged up to three rows tall.
  const root = document.documentElement;
  const paintRows = () => { root.classList.toggle('bar-unlocked', !settings.get('lockTaskbar')); root.style.setProperty('--bar-rows', wm.compact ? 1 : settings.get('taskbarRows')); render(); dispatchEvent(new Event('resize')); };
  edge.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); edge.setPointerCapture(e.pointerId); });
  edge.addEventListener('pointermove', (e) => { if (edge.hasPointerCapture(e.pointerId)) { const n = clamp(Math.round((innerHeight - e.clientY) / 30), 1, 3); if (n !== settings.get('taskbarRows')) settings.set('taskbarRows', n); } });
  start.addEventListener('click', () => os.startMenu.toggle());
  start.addEventListener('contextmenu', (e) => {
    e.preventDefault(); e.stopPropagation(); os.startMenu.close(false);
    openMenu([{ label: '&Open', bold: true, action: () => os.startMenu.open() }, { label: 'E&xplore', action: () => launch('explorer', { folder: 'computer', tree: true }) }, { label: '&Search...', action: () => launch('search') }, { sep: true }, { label: 'P&roperties', action: () => launch('taskbar', { tab: 'start' }) }], { anchor: start, side: 'above' }, { label: 'Start button menu' });
  });

  // ---- Window buttons ----
  const buttonFor = new Map(); // Win -> element
  function render() {
    const focusKey = strip.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const list = wm.topLevel().filter((w) => wm.listed(w)), at = settings.get('groupAt');
    buttonFor.clear();
    const avail = strip.clientWidth - 8; // less its padding
    const compact = wm.compact;
    const min = compact ? 44 : 108, max = 168, gap = 2;
    let cells = list.map((w) => [w]);
    if (cells.length > Math.max(1, Math.floor((avail + gap) / (min + gap))) * (compact ? 1 : settings.get('taskbarRows')) && settings.get('groupTaskbar') || at) {
      const full = cells.length > Math.max(1, Math.floor((avail + gap) / (min + gap))) * (compact ? 1 : settings.get('taskbarRows')) && settings.get('groupTaskbar');
      const groups = new Map();
      for (const w of list) { if (!groups.has(w.group)) groups.set(w.group, []); groups.get(w.group).push(w); }
      // Tweak UI can ask for a group as soon as a program has so many windows.
      cells = [...groups.values()].flatMap((g) => (full || (at && g.length >= at) ? [g] : g.map((w) => [w])));
    }
    const rows = compact ? 1 : settings.get('taskbarRows'), perRow = Math.max(1, Math.floor((avail + gap) / (min + gap))), fits = perRow * rows;
    let extra = [];
    if (cells.length > fits) {
      const keep = perRow * (rows - 1) + Math.max(1, Math.floor((avail - 34) / (min + gap)));
      const act = cells.findIndex((c) => c.some((w) => active(w)));
      if (act >= keep) cells.splice(keep - 1, 0, cells.splice(act, 1)[0]); // the active window always stays visible
      extra = cells.slice(keep);
      cells = cells.slice(0, keep);
    }
    const width = Math.min(max, Math.floor((avail - (extra.length ? 34 : 0)) / Math.max(1, Math.min(perRow, cells.length))) - gap);
    const els = cells.map((c) => (c.length > 1 ? group(c, width) : single(c[0], width)));
    if (extra.length) {
      const flat = extra.flat();
      const more = h('button', { type: 'button', class: 'task-more', 'aria-haspopup': 'menu', 'aria-label': `${flat.length} more windows`, title: 'More windows', dataset: { key: 'more' }, onclick: () => openMenu(flat.map(entry), { anchor: more, side: 'above' }, { label: 'More windows', focus: 'first' }) }, '»');
      for (const w of flat) buttonFor.set(w, more);
      els.push(more);
    }
    strip.replaceChildren(...els);
    if (focusKey) [...strip.children].find((b) => b.dataset.key === focusKey)?.focus({ preventScroll: true });
  }
  const top = (w) => { while (w?.owner) w = w.owner; return w; };
  const active = (w) => top(wm.active) === w && !w.minimized;
  const entry = (w) => ({ label: w.title.replace(/&/g, ''), icon: w.iconName, bold: active(w), action: () => w.focus() });

  function single(w, width) {
    const isActive = active(w);
    const b = h('button', { type: 'button', class: `task${isActive ? ' active' : ''}${w.minimized ? ' minimized' : ''}`, style: { width: `${width}px` }, title: w.title, 'aria-pressed': String(isActive), dataset: { key: `w${w.id}` } }, icon(w.iconName, 16), h('span', null, w.title));
    // The press moves focus to this button, so note whether the window was active first.
    let was = false;
    b.addEventListener('pointerdown', () => { was = active(w); });
    b.addEventListener('click', (e) => { if (e.detail === 0 ? active(w) : was) w.minimize(); else w.focus(); });
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); openMenu(w.systemMenuItems(), { anchor: b, side: 'above' }, { label: `${w.title} menu` }); });
    buttonFor.set(w, b);
    return b;
  }
  function group(list, width) {
    const isActive = list.some(active);
    const b = h('button', { type: 'button', class: `task group${isActive ? ' active' : ''}`, style: { width: `${width}px` }, 'aria-haspopup': 'menu', title: `${list[0].group} (${list.length})`, dataset: { key: `g${list[0].group}` } },
      icon(list[0].iconName, 16), h('b', null, list.length), h('span', null, list[0].group), h('i', { class: 'task-caret', 'aria-hidden': 'true' }));
    b.addEventListener('click', () => openMenu(list.map(entry), { anchor: b, side: 'above' }, { label: list[0].group, focus: 'first' }));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMenu([
        { label: 'Mi&nimize Group', action: () => list.forEach((w) => w.minimize({ quiet: true })) },
        { label: '&Restore Group', action: () => list.forEach((w) => w.restore({ quiet: true })) }, { sep: true },
        { label: '&Close Group', action: async () => { for (const w of list) if (!(await w.close())) break; } },
      ], { anchor: b, side: 'above' }, { label: `${list[0].group} group menu` });
    });
    for (const w of list) buttonFor.set(w, b);
    return b;
  }
  wm.taskButton = (w) => buttonFor.get(w);
  let queued = false;
  const queue = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; render(); }); };
  wm.on('change', queue);
  settings.on('groupTaskbar', queue); settings.on('groupAt', queue);
  settings.on('lockTaskbar', paintRows); settings.on('taskbarRows', paintRows); queueMicrotask(paintRows);
  new ResizeObserver(queue).observe(strip);

  bar.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (tray.contains(e.target) || start.contains(e.target)) return;
    const any = wm.topLevel().length > 0;
    openMenu([
      { label: '&Toolbars', items: [
        { label: '&Address', checked: settings.get('addressBar'), action: () => settings.set('addressBar', !settings.get('addressBar')) },
        { label: '&Desktop Manager', checked: settings.get('deskTools'), action: () => settings.set('deskTools', !settings.get('deskTools')) },
        { label: 'Taskbar &Magnifier', checked: settings.get('magBand'), action: () => settings.set('magBand', !settings.get('magBand')) },
        { label: '&Quick Launch', checked: settings.get('quickLaunch'), action: () => settings.set('quickLaunch', !settings.get('quickLaunch')) }, ...os.toolbarItems(),
      ] }, { sep: true },
      { label: 'Casca&de Windows', disabled: !any, action: () => wm.cascadeAll() },
      { label: 'Tile Windows &Horizontally', disabled: !any, action: () => wm.tile('h') },
      { label: 'Tile Windows V&ertically', disabled: !any, action: () => wm.tile('v') },
      { label: '&Show the Desktop', action: () => wm.toggleDesktop() }, { sep: true },
      { label: 'Task &Manager', action: () => launch('taskmgr') }, { sep: true },
      { label: '&Lock the Taskbar', checked: settings.get('lockTaskbar'), action: () => settings.set('lockTaskbar', !settings.get('lockTaskbar')) },
      settings.get('lockTaskbar') || wm.compact ? null : { label: 'Taskbar Hei&ght', items: [1, 2, 3].map((n) => ({ label: n === 1 ? '&1 row' : `&${n} rows`, radio: settings.get('taskbarRows') === n, action: () => settings.set('taskbarRows', n) })) },
      { label: 'P&roperties', action: () => launch('taskbar') },
    ], { x: e.clientX, y: e.clientY }, { label: 'Taskbar menu' });
  });

  // ---- Tray ----
  let popup = null;
  function closePopup(refocus = false) {
    if (!popup) return;
    const p = popup;
    popup = null;
    p.el.remove();
    p.off();
    p.anchor.setAttribute('aria-expanded', 'false');
    if (refocus) p.anchor.focus();
  }
  function openPopup(anchor, label, build) {
    const again = popup?.anchor === anchor;
    closePopup();
    if (again) return;
    closeMenus({ refocus: false });
    const el = h('div', { class: 'tray-popup', role: 'dialog', 'aria-label': label });
    build(el);
    document.getElementById('overlays').append(el);
    const r = anchor.getBoundingClientRect();
    el.style.left = `${clamp(r.right - el.offsetWidth + 4, 4, innerWidth - el.offsetWidth - 4)}px`;
    el.style.top = `${Math.max(4, bar.getBoundingClientRect().top - el.offsetHeight - 4)}px`;
    const down = (e) => { if (!el.contains(e.target) && !anchor.contains(e.target)) closePopup(); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePopup(true); } };
    const size = () => closePopup();
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key, true);
    addEventListener('resize', size);
    popup = { el, anchor, off: () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key, true); removeEventListener('resize', size); } };
    anchor.setAttribute('aria-expanded', 'true');
    el.querySelector('input,button')?.focus();
  }

  const vol = h('button', { type: 'button', class: 'tray-btn', id: 'tray-volume', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' });
  const paintVol = () => {
    const off = settings.get('muted') || settings.get('volume') === 0;
    vol.replaceChildren(icon(off ? 'mute' : 'volume', 16));
    vol.title = off ? 'Volume: muted' : `Volume: ${Math.round(settings.get('volume') * 100)}%`;
    vol.setAttribute('aria-label', vol.title);
  };
  vol.addEventListener('click', () => openPopup(vol, 'Volume', (el) => {
    el.classList.add('volume-popup');
    const out = h('output', { for: 'volume-slider' });
    const range = h('input', { type: 'range', id: 'volume-slider', min: 0, max: 100, step: 5, 'aria-label': 'Volume' });
    const mute = h('input', { type: 'checkbox', id: 'volume-mute' });
    const sync = () => { range.value = Math.round(settings.get('volume') * 100); out.textContent = `${range.value}%`; mute.checked = settings.get('muted'); };
    range.addEventListener('input', () => { settings.set('volume', range.value / 100); if (settings.get('muted') && range.value > 0) settings.set('muted', false); sync(); });
    range.addEventListener('change', () => play('ding'));
    mute.addEventListener('change', () => { settings.set('muted', mute.checked); sync(); if (!mute.checked) play('ding'); });
    sync();
    el.append(h('strong', null, 'Volume'), range, out, h('label', null, mute, ' Mute'));
  }));
  settings.on('volume', paintVol);
  settings.on('muted', paintVol);
  paintVol();

  const net = h('button', { type: 'button', class: 'tray-btn', id: 'tray-network' });
  const paintNet = () => { const on = navigator.onLine !== false; net.replaceChildren(icon(on ? 'network.lan' : 'offline', 16)); net.title = on ? 'Internet: connected' : 'Internet: not connected'; net.setAttribute('aria-label', net.title); };
  const tellNet = () => { const on = navigator.onLine !== false; os.notify({ title: on ? 'Internet connection' : 'You are offline', icon: on ? 'network' : 'offline', sound: on ? 'connect' : 'disconnect', text: on ? 'Your computer is online. Project sites will open in Internet Explorer.' : 'Windows keeps working. Project sites will open when you are back online.' }); };
  net.addEventListener('click', () => launch('netstatus'));
  addEventListener('online', () => { paintNet(); if (os.shell.state === 'desktop') tellNet(); });
  addEventListener('offline', () => { paintNet(); if (os.shell.state === 'desktop') tellNet(); });
  paintNet();

  const clock = h('button', { type: 'button', class: 'clock', id: 'clock', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' });
  let clockTimer = 0;
  function tick() {
    const now = new Date();
    const timeZone = clockZone(settings.get('timeZone'), settings.get('daylight'));
    clock.hidden = !settings.get('showClock') || barred('noClock');
    clock.textContent = timeText(now, { hour: 'numeric', minute: '2-digit', timeZone });
    const today = dateText(now, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone });
    if (today !== clock.dataset.day) { clock.dataset.day = today; clock.title = today; } // while the mouse is here the tip has the title
    clock.setAttribute('aria-label', `${clock.textContent}, ${today}. Open calendar`);
    clearTimeout(clockTimer);
    clockTimer = setTimeout(tick, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 20);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); }); // correct at once after sleep
  for (const k of ['timeZone', 'daylight', 'showClock', 'region', 'clock', 'intl', 'policies']) settings.on(k, tick);
  tick();
  clock.addEventListener('contextmenu', (e) => { e.preventDefault(); openMenu([{ label: '&Adjust Date/Time', bold: true, icon: 'datetime', action: () => launch('datetime') }, { label: '&Customize Taskbar...', icon: 'taskbar', action: () => launch('taskbar') }], { anchor: clock, side: 'above' }, { label: 'Clock menu' }); });
  vol.addEventListener('contextmenu', (e) => { e.preventDefault(); openMenu([{ label: '&Open Volume Control', bold: true, icon: 'volume', action: () => vol.click() }, { label: '&Adjust Audio Properties', icon: 'sounds', action: () => launch('sounds') }], { anchor: vol, side: 'above' }, { label: 'Volume menu' }); });
  clock.addEventListener('click', () => openPopup(clock, 'Calendar', (el) => { el.classList.add('calendar'); calendar(el); }));
  /** The month view. With boxes, the month and year are picked from fields, as in Date and Time. */
  function calendar(el, boxes = false) {
    const now = new Date();
    let y = now.getFullYear(), m = now.getMonth();
    const first = firstDay();
    const head = h('strong', { 'aria-live': 'polite' });
    const table = h('table', { role: 'grid' });
    const month = boxes && h('select', { class: 'field', 'aria-label': 'Month', onchange: () => { m = +month.value; draw(); } }, Array.from({ length: 12 }, (_, i) => h('option', { value: i }, dateText(new Date(2023, i, 1), { month: 'long' }))));
    const year = boxes && h('input', { class: 'field', type: 'number', min: 1980, max: 2099, 'aria-label': 'Year', oninput: () => { const v = Math.round(+year.value); if (v >= 1980 && v <= 2099) { y = v; draw(); } }, onchange: () => { year.value = y; } });
    const nav = (d, label, glyph) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, onclick: () => { m += d; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); } }, glyph);
    function draw() {
      const t = new Date();
      head.textContent = dateText(new Date(y, m, 1), { month: 'long', year: 'numeric' }); if (month) { month.value = m; year.value = y; }
      const names = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + ((i + first) % 7)));
      const lead = (new Date(y, m, 1).getDay() - first + 7) % 7, days = new Date(y, m + 1, 0).getDate();
      const rows = [];
      for (let i = 0; i < 6; i++) rows.push(h('tr', null, Array.from({ length: 7 }, (_, j) => { const d = i * 7 + j - lead + 1; const today = d === t.getDate() && m === t.getMonth() && y === t.getFullYear(); return h('td', { class: today ? 'today' : null, 'aria-current': today ? 'date' : null }, d > 0 && d <= days ? d : '\u00a0'); })));
      table.replaceChildren(h('thead', null, h('tr', null, names.map((d) => h('th', { scope: 'col', 'aria-label': dateText(d, { weekday: 'long' }) }, dateText(d, { weekday: 'narrow' }))))), h('tbody', null, rows));
    }
    draw();
    el.append(boxes ? h('div', { class: 'cal-head boxes' }, month, year) : h('div', { class: 'cal-head' }, nav(-1, 'Previous month', '‹'), head, nav(1, 'Next month', '›')), table, h('button', { type: 'button', class: 'btn', onclick: () => { y = new Date().getFullYear(); m = new Date().getMonth(); draw(); } }, 'Today'));
  }
  const safe = h('button', { type: 'button', class: 'tray-btn', id: 'tray-security', title: 'Security Center', 'aria-label': 'Security Center', onclick: () => launch('security') }, icon('shield', 16));
  // The battery shows while the computer runs on it, or always if asked to.
  const bat = h('button', { type: 'button', class: 'tray-btn', id: 'tray-power', onclick: () => launch('power', { tab: 'meter' }) });
  const powered = () => (os.battery?.now ? settings.get('powerTray') || !os.battery.now.charging : settings.get('powerTray'));
  const paintBat = () => { const b = os.battery?.now; bat.replaceChildren(icon(!b || b.charging ? 'battery-ac' : 'battery', 16)); bat.title = b ? batteryText(b) : 'Power Options'; bat.setAttribute('aria-label', bat.title); };
  // Icons that have nothing to say hide behind the arrow until someone asks for them.
  const more = h('button', { type: 'button', class: 'tray-more', id: 'tray-more', onclick: () => { spread = !spread; layTray(); clearTimeout(closing); if (spread) closing = setTimeout(() => { if (tray.matches(':hover, :focus-within')) return; spread = false; layTray(); }, 8000); } });
  let spread = false, closing = 0;
  function layTray() {
    const rules = settings.get('trayRules'), on = settings.get('trayHide'); let hidden = 0;
    for (const { id } of TRAY) { const el = { network: net, volume: vol, security: safe, power: bat }[id], away = on && (rules[id] ? rules[id] === 'hide' : id === 'security'); if ((id === 'power' && !powered()) || (id === 'volume' && !settings.get('trayVolume'))) { el.hidden = true; continue; } hidden += away; el.hidden = away && !spread; }
    more.hidden = !hidden; more.classList.toggle('open', spread); more.setAttribute('aria-expanded', String(spread)); more.title = spread ? 'Hide' : 'Show hidden icons'; more.setAttribute('aria-label', more.title);
  }
  for (const k of ['trayHide', 'trayRules']) settings.on(k, () => { spread = false; layTray(); });
  settings.on('trayVolume', layTray);
  settings.on('powerTray', layTray); os.battery?.on('change', () => { paintBat(); layTray(); }); paintBat();
  layTray();
  tray.append(more, safe, bat, net, vol, clock);

  /** Puts a small toolbar of a program's own beside the notification area, or takes it away. */
  const band = (el, on) => { if (on) tray.before(el); else el.remove(); render(); };
  /** A program's own icon beside the clock, while it runs. */
  const trayIcon = (el, on) => { if (on) more.after(el); else el.remove(); };
  return { start, tray, strip, band, trayIcon, render, closePopup, calendar, focusStrip: () => (strip.querySelector('button') || start).focus() };
}
