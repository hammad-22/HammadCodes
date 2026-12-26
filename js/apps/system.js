// Run, Search, Help, Task Manager and Display Properties.
import { person } from '../content.js';
import { register, launch, allApps, getApp } from '../core/registry.js';
import { h, formatBytes, pickFiles, readAsDataURL } from '../core/util.js';
import { icon } from '../core/icons.js';
import { tabs } from '../core/tabs.js';
import { settings } from '../core/settings.js';
import { live } from '../core/scope.js';
import { ROOT, TRASH } from '../core/vfs.js';
import { WALLPAPERS } from '../shell/wallpaper.js';
import { THEMES, THEME_KEYS, matching } from '../core/themes.js';
import { FONT_SIZES, CLASSIC, paintTheme } from '../shell/access.js';
import { SAVERS, runSaver } from '../shell/screensaver.js';

const ALIASES = { 'msconfig.exe': 'msconfig', 'explorer.exe': 'explorer', 'services.msc': 'services', perfmon: 'perfmon', 'perfmon.exe': 'perfmon', 'perfmon.msc': 'perfmon', 'eventvwr.exe': 'eventvwr', 'eventvwr.msc': 'eventvwr', 'devmgmt.msc': 'devmgr', 'regedit.exe': 'regedit', regedt32: 'regedit', 'regedt32.exe': 'regedit', migwiz: 'transfer', 'migwiz.exe': 'transfer', 'wscui.cpl': 'security', 'notepad.exe': 'notepad', 'cmd.exe': 'cmd', command: 'cmd', prompt: 'cmd', calc: 'calculator', 'calc.exe': 'calculator', winmine: 'mines', minesweeper: 'mines', sol: 'solitaire', 'write.exe': 'wordpad', write: 'wordpad', 'wordpad.exe': 'wordpad', 'charmap.exe': 'charmap', 'appwiz.cpl': 'programs', 'rstrui.exe': 'restore', rstrui: 'restore', sndvol32: 'volume', 'sndvol32.exe': 'volume', defrag: 'defrag', 'dfrg.msc': 'defrag', cleanmgr: 'cleanup', 'cleanmgr.exe': 'cleanup', msinfo32: 'msinfo', 'dxdiag.exe': 'dxdiag', 'msinfo32.exe': 'msinfo', 'winver.exe': 'winver', 'sndrec32.exe': 'recorder', sndrec32: 'recorder', 'mshearts.exe': 'hearts', mshearts: 'hearts', 'osk.exe': 'osk', 'narrator.exe': 'narrator', 'utilman.exe': 'utilman', 'inetcpl.cpl': 'inetopt', 'iexplore.exe': 'browser', magnify: 'magnifier', 'magnify.exe': 'magnifier', 'freecell.exe': 'freecell', 'spider.exe': 'spider', mspaint: 'paint', taskmgr: 'taskmgr', 'desk.cpl': 'display', 'control.exe': 'control', 'mmsys.cpl': 'sounds', 'main.cpl': 'mouse', 'nusrmgr.cpl': 'users', 'timedate.cpl': 'datetime', 'sysdm.cpl': 'system', explorer: 'explorer', iexplore: 'browser', wmplayer: 'media', cv: 'resume' };

/** Works out what a typed command means: { app }, { url }, { node }, or null. */
export function findTarget(os, raw) {
  const text = raw.trim().replace(/^"(.*)"$/, '$1');
  if (!text) return null;
  const key = text.toLowerCase();
  const app = getApp(ALIASES[key]) || getApp(key) || allApps().find((a) => a.name.toLowerCase() === key || a.name.toLowerCase().replace(/\s/g, '') === key.replace(/\s|\.exe$/g, ''));
  if (app) return { app };
  if (/^(https?:\/\/|www\.)\S+$/i.test(text) || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|nyc|build|codes|dev|io)(\/\S*)?$/i.test(text)) return { url: text };
  const node = os.vfs.resolve(text, ROOT) || os.vfs.resolve(text, 'documents') || os.vfs.resolve(text, 'desktop');
  return node ? { node } : null;
}
export function runCommand(os, raw) {
  const t = findTarget(os, raw);
  if (!t) return false;
  if (t.app) launch(t.app.id); else if (t.url) launch('browser', { url: t.url }); else os.files.open(t.node);
  return true;
}

register({
  id: 'run', name: 'Run', icon: 'run', category: null, width: 380, height: 0, resizable: false, single: true,
  open(win, args, os) {
    const input = h('input', { class: 'field', type: 'text', id: `run-${win.id}`, autocomplete: 'off', spellcheck: false, 'data-autofocus': '' });
    const ok = h('button', { type: 'submit', class: 'btn', disabled: true }, 'OK');
    input.addEventListener('input', () => { ok.disabled = !input.value.trim(); });
    const submit = (e) => {
      e.preventDefault();
      const v = input.value;
      if (!v.trim()) return;
      if (runCommand(os, v)) win.close();
      else os.dialogs.error(`Windows cannot find "${v.trim()}". Make sure you typed the name correctly, and then try again.`, v.trim().slice(0, 40), win).then(() => input.select());
    };
    win.body.append(h('form', { class: 'run-form', onsubmit: submit }, h('div', { class: 'run-main' }, icon('run', 32), h('p', null, 'Type the name of a program, folder, document or project site, and Windows will open it.')),
      h('div', { class: 'run-row' }, h('label', { for: input.id }, 'Open:'), input),
      h('div', { class: 'button-row' }, ok, h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'Cancel'), h('button', { type: 'button', class: 'btn', onclick: async () => { const r = await os.dialogs.file({ mode: 'open', title: 'Browse', owner: win }); if (r) { input.value = os.vfs.path(r.node.id); ok.disabled = false; } } }, 'Browse...'))));
    win.keys({ Escape: () => { win.close(); } });
  },
});

register({
  id: 'taskmgr', name: 'Task Manager', icon: 'taskmgr', category: 'System', width: 430, height: 440, minWidth: 300, minHeight: 280, single: true, keywords: 'processes performance end task',
  open(win, args, os) {
    const { wm } = os;
    const s = win.scope;
    let sel = null, proc = null;
    let fast = 1000;
    win.setTitle('Windows Task Manager');
    const history = [];
    const list = h('div', { class: 'task-list', role: 'listbox', 'aria-label': 'Running programs', tabIndex: 0, 'data-autofocus': '' });
    const end = h('button', { type: 'button', class: 'btn', onclick: () => endTask() }, 'End Task');
    const go = h('button', { type: 'button', class: 'btn', onclick: () => wm.windows.find((w) => w.id === sel)?.focus() }, 'Switch To');
    const status = h('div', { class: 'statusbar' }, h('span'), h('span'));
    const others = () => wm.topLevel();
    function draw() {
      const all = others();
      if (!all.some((w) => w.id === sel)) sel = null;
      list.replaceChildren(h('div', { class: 'task-row head', role: 'presentation' }, h('span', null, 'Task'), h('span', null, 'Status')), ...all.map((w) => h('div', { class: 'task-row', role: 'option', 'aria-selected': String(w.id === sel), dataset: { id: w.id }, onclick: () => { sel = w.id; draw(); }, ondblclick: () => w.focus() }, h('span', { class: 'task-name' }, icon(w.iconName, 16), h('span', null, w.title)), h('span', null, w.closing || w.blocked ? 'Waiting for you' : 'Running'))));
      end.disabled = go.disabled = sel === null;
      status.firstChild.textContent = `Processes: ${wm.windows.length + 1}`;
      drawProcs();
    }
    // ---- Processes: one for the desktop and one for every window, with the size of what each has on screen ----
    const user = person.name.split(' ')[0], EXE = { explorer: 'explorer.exe', taskmgr: 'taskmgr.exe', calculator: 'calc.exe', mines: 'winmine.exe', solitaire: 'sol.exe', hearts: 'mshearts.exe', paint: 'mspaint.exe', media: 'wmplayer.exe', recorder: 'sndrec32.exe', volume: 'sndvol32.exe', browser: 'browser.exe', '': 'dialog.exe' };
    const procs = h('div', { class: 'task-list procs', role: 'listbox', 'aria-label': 'Processes', tabIndex: 0 }), kill = h('button', { type: 'button', class: 'btn', onclick: () => endProcess() }, 'End Process');
    const running = () => [{ id: 'shell', name: 'explorer.exe', size: ['icons', 'taskbar', 'wallpaper'].reduce((a, q) => a + document.getElementById(q).getElementsByTagName('*').length, 0) }, ...wm.windows.map((w) => ({ id: w.id, name: EXE[w.appId ?? ''] || `${w.appId}.exe`, size: w.el.getElementsByTagName('*').length, w }))];
    function drawProcs() {
      const all = running(); if (!all.some((q) => q.id === proc)) proc = null;
      procs.replaceChildren(h('div', { class: 'task-row head', role: 'presentation' }, h('span', null, 'Image Name'), h('span', null, 'User Name'), h('span', { title: 'How many pieces of the page it is using' }, 'Elements')), ...all.map((q) => h('div', { class: 'task-row', role: 'option', 'aria-selected': String(q.id === proc), onclick: () => { proc = q.id; drawProcs(); } }, h('span', null, q.name), h('span', null, user), h('span', null, q.size.toLocaleString())))); kill.disabled = proc === null;
    }
    async function endProcess() {
      const q = running().find((x) => x.id === proc); if (!q) return;
      if (!(await os.dialogs.confirm({ title: 'Task Manager Warning', owner: win, icon: 'warning', text: 'WARNING: Terminating a process can cause undesired results including loss of data and system instability.\n\nAre you sure you want to terminate the process?', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] }))) return;
      if (q.w) { q.w.destroy(); return; } // the desktop and taskbar go away, and Windows starts them again
      os.startMenu.close(false); const root = document.documentElement; root.classList.add('shell-ended'); setTimeout(() => root.classList.remove('shell-ended'), 2600);
    }
    procs.addEventListener('keydown', (e) => { const all = running(), d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); proc = all[Math.max(0, Math.min(all.length - 1, all.findIndex((q) => q.id === proc) + d))].id; drawProcs(); } else if (e.key === 'Delete') endProcess(); });
    async function endTask() {
      const w = wm.windows.find((x) => x.id === sel);
      if (!w) return;
      if (w.unsaved() && !(await os.dialogs.confirm({ title: 'End Program', owner: win, icon: 'warning', text: `"${w.title}" has unsaved work.\n\nEnd it now and lose the changes?` }))) return;
      w.destroy();
    }
    list.addEventListener('keydown', (e) => {
      const all = others(), i = all.findIndex((w) => w.id === sel);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.id ?? null; draw(); } else if (e.key === 'Delete') endTask(); else if (e.key === 'Enter' && !go.disabled) go.click();
    });
    const canvas = h('canvas', { width: 720, height: 240, role: 'img', 'aria-label': 'Frames per second over time' });
    const nums = h('dl', { class: 'perf-nums' });
    const t = tabs([
      { id: 'apps', label: 'Applications', build: () => h('div', { class: 'task-tab' }, list, h('div', { class: 'button-row' }, end, go, h('button', { type: 'button', class: 'btn', onclick: () => launch('run') }, 'New Task...'))) },
      { id: 'procs', label: 'Processes', build: () => h('div', { class: 'task-tab' }, procs, h('div', { class: 'button-row' }, kill)) },
      { id: 'perf', label: 'Performance', build: () => [h('fieldset', null, h('legend', null, 'Frame rate history'), canvas), h('fieldset', null, h('legend', null, 'Right now'), nums)] },
      { id: 'users', label: 'Users', build: () => h('div', { class: 'task-tab' }, h('div', { class: 'task-list' }, h('div', { class: 'task-row head' }, h('span', null, 'User'), h('span', null, 'Status')), h('div', { class: 'task-row' }, h('span', { class: 'task-name' }, icon('users', 16), h('span', null, person.name)), h('span', null, 'Active'))), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => os.shell.switchUser() }, 'Switch User'), h('button', { type: 'button', class: 'btn', onclick: () => os.shell.logOff() }, 'Log Off'))) },
    ], { label: 'Task Manager', onShow: () => { graph(); } });
    let frames = 0, since = performance.now(), fps = 0;
    s.loop(() => { frames++; });
    let stopTimer = null;
    const setSpeed = (ms) => { fast = ms; stopTimer?.(); stopTimer = s.interval(sample, ms); };
    function sample() {
      const now = performance.now();
      fps = Math.round(frames * 1000 / (now - since));
      frames = 0;
      since = now;
      history.push(fps);
      if (history.length > 60) history.shift(); if (procs.isConnected) drawProcs();
      status.lastChild.textContent = `Frame rate: ${fps}`; bar.style.height = `${Math.min(100, fps / 0.6)}%`; meter.title = `Frame rate: ${fps}`; meter.setAttribute('aria-label', `Task Manager, frame rate ${fps}`);
      graph();
    }
    function graph() {
      if (!canvas.isConnected) return;
      const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height, top = Math.max(60, ...history) * 1.1;
      x.fillStyle = '#04140a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#0d5a2c'; x.lineWidth = 1;
      for (let i = 0; i <= 12; i++) { x.beginPath(); x.moveTo(i * W / 12, 0); x.lineTo(i * W / 12, H); x.stroke(); }
      for (let i = 0; i <= 5; i++) { x.beginPath(); x.moveTo(0, i * H / 5); x.lineTo(W, i * H / 5); x.stroke(); }
      x.strokeStyle = '#6cff7e'; x.lineWidth = 3; x.beginPath();
      history.forEach((v, i) => x.lineTo(W - (history.length - 1 - i) * W / 59, H - v / top * H)); x.stroke();
      const row = (k, v) => [h('dt', null, k), h('dd', null, v)];
      const heap = performance.memory?.usedJSHeapSize;
      nums.replaceChildren(...[row('Frames per second', fps), row('Open windows', wm.windows.length), row('Event listeners', live.listeners), row('Timers', live.timers), row('Files on disk', formatBytes(os.vfs.size(ROOT) + os.vfs.size(TRASH))), heap ? row('Memory in use', formatBytes(heap)) : []].flat());
    }
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Task (Run...)', action: () => launch('run') }, { sep: true }, { label: 'E&xit Task Manager', action: () => win.close() }] },
      { label: '&Options', items: [{ label: '&Always On Top', checked: win.topmost, action: () => { win.topmost = !win.topmost; win.focus(); wm.activate(win); } }, { label: '&Hide When Minimized', checked: settings.get('taskHide'), action: () => settings.set('taskHide', !settings.get('taskHide')) }] },
      { label: '&View', items: [{ label: '&Refresh Now', action: () => { draw(); sample(); } }, { label: '&Update Speed', items: [['&High', 500], ['&Normal', 1000], ['&Low', 4000]].map(([label, ms]) => ({ label, radio: fast === ms, action: () => setSpeed(ms) })) }] },
      { label: '&Windows', items: [{ label: 'Tile &Horizontally', action: () => wm.tile('h') }, { label: 'Tile &Vertically', action: () => wm.tile('v') }, { label: '&Minimize All', action: () => wm.minimizeAll() }, { label: '&Cascade', action: () => wm.cascadeAll() }] },
      { label: 'Sh&ut Down', items: [{ label: 'Stand &By', icon: 'standby', action: () => os.shell.standBy() }, { label: '&Hibernate', icon: 'standby', disabled: !settings.get('hibernation'), action: () => os.shell.hibernate() }, { label: 'Turn &Off', icon: 'shutdown', action: () => os.shell.shutDown() }, { label: '&Restart', icon: 'restart', action: () => os.shell.restart() }, { label: '&Log Off', icon: 'logoff', action: () => os.shell.logOff() }, { label: '&Switch User', icon: 'users', action: () => os.shell.switchUser() }] },
      { label: '&Help', items: [{ label: 'Task Manager &Help Topics', icon: 'help', action: () => launch('help', { topic: 'stuck' }) }, { sep: true }, { label: '&About Windows', action: () => launch('winver') }] },
    ]);
    // The meter beside the clock, for as long as Task Manager runs.
    const bar = h('i'), meter = h('button', { type: 'button', class: 'tray-btn tray-meter', title: 'Task Manager', 'aria-label': 'Task Manager', onclick: () => win.focus() }, h('span', { 'aria-hidden': 'true' }, bar));
    os.taskbar.trayIcon(meter, true); s.add(() => os.taskbar.trayIcon(meter, false));
    const tuck = () => { win.toolWindow = win.minimized && settings.get('taskHide'); wm.emit('change'); };
    s.on(win, 'minimize', tuck); s.on(win, 'restore', tuck);
    s.on(wm, 'change', draw);
    win.body.append(t.strip, t.panel, status);
    setSpeed(1000);
    draw();
  },
});

const COLORS = [['harbor', 'Default (blue)'], ['meadow', 'Olive Green'], ['graphite', 'Silver']];
register({
  id: 'display', name: 'Display Properties', icon: 'display', category: 'System', width: 440, height: 520, minWidth: 320, minHeight: 440, resizable: false, sheet: true, single: true, keywords: 'wallpaper theme colors screensaver background settings reset',
  open(win, args, os) {
    const KEYS = [...THEME_KEYS, 'fontSize', 'screensaverWait'];
    const draft = Object.fromEntries(KEYS.map((k) => [k, settings.get(k)]));
    let picture = os.wallpaper.customData();
    let newPicture = false;
    const apply = h('button', { type: 'button', class: 'btn', disabled: true, onclick: () => commit() }, 'Apply');
    const changed = () => { apply.disabled = !newPicture && KEYS.every((k) => draft[k] === settings.get(k)); };
    const set = (k, v) => { draft[k] = v; changed(); };
    function commit() {
      if (newPicture && picture) { os.wallpaper.commitCustom(picture); newPicture = false; }
      for (const k of KEYS) if (draft[k] !== settings.get(k)) settings.set(k, draft[k]);
      changed();
    }
    const select = (id, options, k, label, num) => { const el = h('select', { class: 'field', id }, options.map(([v, t]) => h('option', { value: v, selected: v === draft[k] }, t))); el.addEventListener('change', () => { set(k, num ? Number(el.value) : el.value); }); return [h('label', { for: id }, label), el]; };
    const screen = () => { const inner = h('div', { class: 'mini-screen' }); return [h('div', { class: 'mini-monitor', 'aria-hidden': 'true' }, inner), inner]; };

    /** Two windows in the colors of the draft. The colors are read from the page while it wears them for a moment. */
    const lookSample = () => h('div', { class: 'look-sample', 'aria-hidden': 'true' }, ...['Inactive Window', 'Active Window'].map((t, i) => h('div', { class: `window look-win${i ? ' active' : ''}` }, h('div', { class: 'window-frame' }, h('div', { class: 'titlebar' }, h('span', { class: 'title-text' }, t), h('span', { class: 'title-btn title-close' }, h('span', { class: 'glyph glyph-close' }))), h('div', { class: 'window-body' }, i ? 'Window text' : '')))));
    const dress = (sample) => { paintTheme(sample, draft.theme); const root = document.documentElement; paintTheme(root, draft.theme); const cs = getComputedStyle(root); const vars = ['--t1', '--t2', '--t3', '--t4', '--t5', '--t-idle1', '--t-idle2', '--t-idle3', '--frame', '--frame-idle', '--panel', '--title-bg', '--title-idle-bg', '--radius-window', '--shadow-window', '--up'].map((v) => [v, cs.getPropertyValue(v)]); paintTheme(root, settings.get('theme')); for (const [k, v] of vars) sample.style.setProperty(k, v); };
    const backdrop = (el) => { const src = draft.wallpaper === 'custom' ? (picture ? { thumb: `url("${picture}")` } : null) : os.wallpaper.source(draft.wallpaper); Object.assign(el.style, { backgroundColor: draft.desktopColor, backgroundImage: src ? src.thumb : 'none', backgroundSize: { fill: 'cover', fit: 'contain', center: '60%', tile: '34%' }[draft.wallpaperFit], backgroundRepeat: draft.wallpaperFit === 'tile' ? 'repeat' : 'no-repeat', backgroundPosition: 'center' }); };

    let themeShown = null;
    function themesTab() {
      const all = () => [...THEMES, ...settings.get('savedThemes').map((t) => ({ ...t, saved: true }))], sample = lookSample(), bin = h('span', { class: 'theme-bin' }, icon('recycle', 32)); sample.classList.add('theme-sample'); sample.append(bin);
      const sel = h('select', { class: 'field', id: `tm-${win.id}` }), drop = h('button', { type: 'button', class: 'btn', onclick: () => { const at = matching(draft, all()); settings.set('savedThemes', settings.get('savedThemes').filter((t) => t.name !== at.name)); show(); } }, 'Delete');
      const show = () => { const now = matching(draft, all()); sel.replaceChildren(...(now ? [] : [h('option', { value: '' }, 'My Current Theme')]), ...all().map((t) => h('option', { value: t.name }, t.name))); sel.value = now?.name || ''; drop.disabled = !now?.saved; backdrop(sample); dress(sample); };
      sel.addEventListener('change', () => { const to = all().find((x) => x.name === sel.value); if (!to) return; Object.assign(draft, to.values, to.values.wallpaper === 'custom' && !picture ? { wallpaper: 'none' } : {}); t.forget(); changed(); show(); });
      const saveAs = async () => {
        const name = await os.dialogs.prompt({ title: 'Save Theme As', text: 'Theme name:', value: 'My Favorite Theme', owner: win, ok: 'Save', validate: (v) => (!v.trim() ? 'Type a name first.' : v.trim().length > 40 ? 'Use 40 characters or fewer.' : THEMES.some((t) => t.name.toLowerCase() === v.trim().toLowerCase()) || v.trim() === 'My Current Theme' ? 'Windows has a theme with that name. Choose another.' : settings.get('savedThemes').length > 11 && !settings.get('savedThemes').some((t) => t.name === v.trim()) ? 'Delete a saved theme first. There is room for 12.' : '') });
        if (!name || win.closed) return; settings.set('savedThemes', [...settings.get('savedThemes').filter((t) => t.name !== name.trim()), { name: name.trim(), values: Object.fromEntries(THEME_KEYS.map((k) => [k, draft[k]])) }]); show();
      };
      themeShown = show; show();
      return h('div', { class: 'display-tab' }, h('p', null, 'A theme is a background plus a color scheme, a screen saver and pointers that go together.'), h('label', { for: sel.id }, 'Theme:'), h('div', { class: 'theme-row' }, sel, h('button', { type: 'button', class: 'btn', onclick: saveAs }, 'Save As...'), drop), h('span', null, 'Sample:'), sample);
    }
    function desktopTab() {
      const [mon, inner] = screen();
      const paint = () => { backdrop(inner); };
      const list = h('div', { class: 'pick-list', role: 'listbox', 'aria-label': 'Background', tabIndex: 0 });
      const options = () => [...WALLPAPERS, ...(picture ? [{ id: 'custom', name: 'My picture' }] : [])];
      const draw = () => { list.replaceChildren(...options().map((w) => h('div', { role: 'option', class: 'pick', 'aria-selected': String(w.id === draft.wallpaper), onclick: () => pick(w.id) }, icon(w.id === 'none' ? 'file' : 'image', 16), w.name))); paint(); };
      const pick = (id) => { set('wallpaper', id); draw(); };
      list.addEventListener('keydown', (e) => { const o = options(), i = o.findIndex((w) => w.id === draft.wallpaper), d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); pick(o[Math.max(0, Math.min(o.length - 1, i + d))].id); } });
      const browse = async () => {
        const [file] = await pickFiles('image/*');
        if (!file || win.closed) return;
        try { picture = await os.wallpaper.prepare(await readAsDataURL(file)); newPicture = true; set('wallpaper', 'custom'); draw(); } catch { os.dialogs.error(`"${file.name}" is not a picture Windows can use. Try a JPEG or PNG file.`, 'Display Properties', win); }
      };
      const color = h('input', { type: 'color', id: `dc-${win.id}`, value: draft.desktopColor });
      color.addEventListener('input', () => { set('desktopColor', color.value); paint(); });
      const fit = select(`df-${win.id}`, [['fill', 'Fill'], ['fit', 'Fit'], ['center', 'Center'], ['tile', 'Tile']], 'wallpaperFit', 'Position:');
      fit[1].addEventListener('change', paint);
      draw();
      return h('div', { class: 'display-tab' }, mon, h('div', { class: 'display-cols' }, h('div', null, h('span', null, 'Background:'), list), h('div', { class: 'display-side' }, h('button', { type: 'button', class: 'btn', onclick: browse }, 'Browse...'), ...fit, h('label', { for: color.id }, 'Color:'), color)));
    }
    async function setupText() {
      const field = h('input', { type: 'text', class: 'field', maxLength: 20, value: settings.get('text3d'), 'aria-label': 'Custom text', autocomplete: 'off' });
      const radio = (on, label) => { const r = h('input', { type: 'radio', name: `t3-${win.id}`, checked: settings.get('text3dClock') === on }); r.addEventListener('change', () => { clock = on; field.disabled = on; }); return h('label', { class: 'check-row' }, r, ` ${label}`); };
      let clock = settings.get('text3dClock'); field.disabled = clock;
      if (await os.dialogs.confirm({ title: '3D Text Settings', owner: win, icon: 'display', text: 'Choose what the letters say.', content: h('div', { class: 'display-tab start-custom' }, h('fieldset', null, h('legend', null, 'Text'), radio(true, 'Time'), radio(false, 'Custom text:'), field)), buttons: [{ label: 'OK', value: true }, { label: 'Cancel', value: false }] })) { settings.set('text3dClock', clock); if (field.value.trim()) settings.set('text3d', field.value.trim()); }
    }
    let stopPreview = null;
    function saverTab() {
      const [mon, inner] = screen();
      const start = () => { stopPreview?.(); inner.replaceChildren(); if (draft.screensaver === 'none') { inner.style.background = '#3a6ea8'; return; } const c = h('canvas'); inner.append(c); const sc = win.scope.child('preview'); stopPreview = () => sc.dispose(); requestAnimationFrame(() => { if (!sc.disposed) runSaver(draft.screensaver, c, sc, os.vfs); }); };
      const sel = select(`ss-${win.id}`, SAVERS.map((x) => [x.id, x.name]), 'screensaver', 'Screen saver:');
      const preview = h('button', { type: 'button', class: 'btn', disabled: draft.screensaver === 'none', onclick: () => os.saver.start(draft.screensaver) }, 'Preview');
      const setup = h('button', { type: 'button', class: 'btn', disabled: !['marquee', 'text3d'].includes(draft.screensaver), onclick: async () => { if (draft.screensaver === 'text3d') { setupText(); return; } const v = await os.dialogs.prompt({ title: 'Marquee Setup', text: 'Text to show:', value: settings.get('marqueeText'), owner: win, validate: (s) => (!s.trim() ? 'Type some text first.' : s.length > 120 ? 'Use 120 characters or fewer.' : '') }); if (v) settings.set('marqueeText', v.trim()); } }, 'Settings');
      sel[1].addEventListener('change', () => { preview.disabled = draft.screensaver === 'none'; setup.disabled = !['marquee', 'text3d'].includes(draft.screensaver); start(); });
      const wait = h('input', { type: 'number', class: 'field', id: `sw-${win.id}`, min: 1, max: 60, value: draft.screensaverWait });
      wait.addEventListener('input', () => { const n = Math.round(Number(wait.value)); if (n >= 1 && n <= 60) set('screensaverWait', n); });
      wait.addEventListener('blur', () => { wait.value = draft.screensaverWait; });
      queueMicrotask(start);
      const node = h('div', { class: 'display-tab' }, mon, h('fieldset', null, h('legend', null, 'Screen saver'), h('div', { class: 'saver-row' }, ...sel), h('div', { class: 'saver-row' }, setup, preview), h('div', { class: 'saver-row' }, h('label', { for: wait.id }, 'Wait:'), wait, h('span', null, 'minutes'))), h('fieldset', null, h('legend', null, 'Monitor power'), h('div', { class: 'saver-row' }, h('span', { class: 'power-line' }, 'Choose when the monitor turns off.'), h('button', { type: 'button', class: 'btn', onclick: () => launch('power') }, 'Power...'))));
      node._start = start;
      return node;
    }
    function lookTab() {
      const sample = lookSample(), show = () => dress(sample);
      const sel = select(`th-${win.id}`, COLORS, 'theme', 'Color scheme:');
      const style = h('select', { class: 'field', id: `st-${win.id}` }, h('option', { value: 'xp' }, 'Windows XP style'), h('option', { value: 'classic' }, 'Windows Classic style'));
      const fill = () => { const old = CLASSIC.some(([v]) => v === draft.theme); style.value = old ? 'classic' : 'xp'; sel[1].replaceChildren(...(old ? CLASSIC : COLORS).map(([v, t]) => h('option', { value: v }, t))); sel[1].value = draft.theme; show(); };
      style.addEventListener('change', () => { set('theme', style.value === 'classic' ? 'classic' : 'harbor'); fill(); });
      sel[1].addEventListener('change', show);
      fill();
      return h('div', { class: 'display-tab' }, sample, h('div', { class: 'saver-row' }, h('label', { for: style.id }, 'Windows and buttons:'), style), h('div', { class: 'saver-row' }, ...sel), h('div', { class: 'saver-row' }, ...select(`fs-${win.id}`, FONT_SIZES, 'fontSize', 'Font size:')));
    }
    function settingsTab() {
      const check = (k, label) => { const c = h('input', { type: 'checkbox', checked: settings.get(k) }); c.addEventListener('change', () => settings.set(k, c.checked)); win.scope.on(settings, k, (v) => { c.checked = v; }); return h('label', { class: 'check-row' }, c, ` ${label}`); };
      return h('div', { class: 'display-tab' }, h('fieldset', null, h('legend', null, 'Desktop icons'), check('autoArrange', 'Arrange icons automatically'), check('alignToGrid', 'Align icons to a grid')), h('fieldset', null, h('legend', null, 'Taskbar'), check('groupTaskbar', 'Group similar buttons when the taskbar is full')),
        h('fieldset', null, h('legend', null, 'Reset'), h('p', null, 'Puts back the original files, icon positions, background, volume and high scores. Files you made will be lost.'), h('button', { type: 'button', class: 'btn', onclick: reset }, 'Reset Windows...')));
    }
    const reset = async () => { if (await os.dialogs.confirm({ title: 'Reset Windows', owner: win, icon: 'warning', text: 'This deletes every file and setting you have saved here in this browser.\n\nDo you want to continue?', buttons: [{ label: '&Reset', value: true }, { label: 'Cancel', value: false }] })) os.reset(); };
    const t = tabs([{ id: 'themes', label: 'Themes', build: themesTab }, { id: 'desktop', label: 'Desktop', build: desktopTab }, { id: 'saver', label: 'Screen Saver', build: saverTab }, { id: 'look', label: 'Appearance', build: lookTab }, { id: 'settings', label: 'Settings', build: settingsTab }], { label: 'Display Properties', onShow: (id) => { if (id === 'themes') themeShown?.(); if (id !== 'saver') { stopPreview?.(); stopPreview = null; } else t?.panel.querySelector('.display-tab')?._start?.(); } });
    win.on('args', (a) => a.tab && t.show(a.tab));
    if (args.tab) t.show(args.tab);
    for (const k of KEYS) win.scope.on(settings, k, changed);
    win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { commit(); win.close(); } }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'Cancel'), apply));
    win.keys({ Escape: () => { win.close(); } });
  },
});
