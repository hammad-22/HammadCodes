// Windows Task Manager.
import { person } from '../content.js';
import { launch } from '../core/registry.js';
import { h, formatBytes } from '../core/util.js';
import { icon } from '../core/icons.js';
import { tabs } from '../core/tabs.js';
import { openMenu } from '../core/menu.js';
import { settings } from '../core/settings.js';
import { live } from '../core/scope.js';
import { ROOT, TRASH } from '../core/vfs.js';
import { shortName } from '../core/account.js';
import { numberText } from '../core/region.js';

const HEAP = !!globalThis.performance?.memory; // only some browsers say how much memory a page uses

const EXE = { explorer: 'explorer.exe', taskmgr: 'taskmgr.exe', calculator: 'calc.exe', mines: 'winmine.exe', solitaire: 'sol.exe', hearts: 'mshearts.exe', paint: 'mspaint.exe', media: 'wmplayer.exe', recorder: 'sndrec32.exe', volume: 'sndvol32.exe', browser: 'iexplore.exe', mail: 'msimn.exe', mailread: 'msimn.exe', compose: 'msimn.exe', messenger: 'msmsgs.exe', moviemaker: 'moviemk.exe', help: 'helpctr.exe', eventvwr: 'mmc.exe', compmgmt: 'mmc.exe', services: 'mmc.exe', devmgr: 'mmc.exe', perfmon: 'mmc.exe', defrag: 'mmc.exe', cleanup: 'cleanmgr.exe', hyperterm: 'hypertrm.exe', backup: 'ntbackup.exe', restore: 'rstrui.exe', remote: 'mstsc.exe', control: 'rundll32.exe', display: 'rundll32.exe', viewer: 'rundll32.exe', addresses: 'wab.exe', search: 'explorer.exe', run: 'explorer.exe', '': 'dialog.exe' };
const span = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)), two = (n) => String(n).padStart(2, '0'); return `${Math.floor(t / 3600)}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`; };
/** The columns the Processes page can show: [id, heading, width, what it shows]. */
const COLUMNS = [
  ['pid', 'PID', 38, (q) => q.pid], ['user', 'User Name', 80, () => shortName], ['open', 'Time Open', 62, (q) => span(Date.now() - q.born)],
  ['state', 'Window', 70, (q) => (!q.w ? 'Desktop' : q.w.minimized ? 'Minimized' : q.w.maximized ? 'Maximized' : 'Normal')], ['place', 'Window Size', 78, (q) => (q.w ? `${Math.round(q.w.rect.w)} x ${Math.round(q.w.rect.h)}` : `${innerWidth} x ${innerHeight}`)], ['size', 'Elements', 62, (q) => q.size.toLocaleString()],
];
const NUMERIC = new Set(['pid', 'open', 'size', 'place']);

export const app = {
  open(win, args, os) {
    const { wm } = os, s = win.scope, history = [], net = [], used = [];
    let view = settings.get('taskView'), sel = null, proc = null, fps = 0, frames = 0, since = performance.now(), stopTimer = null, heard = -1, rate = 0;
    const keep = (part) => { view = { ...view, ...part }; settings.set('taskView', view); };
    win.setTitle('Windows Task Manager'); win.topmost = view.top;

    // ---- Applications ----
    const list = h('div', { class: 'task-list', role: 'listbox', 'aria-label': 'Running programs', tabIndex: 0, 'data-autofocus': '' });
    const end = h('button', { type: 'button', class: 'btn', onclick: () => endTask() }, 'End Task'), go = h('button', { type: 'button', class: 'btn', onclick: () => switchTo(picked()) }, 'Switch To');
    const status = h('div', { class: 'statusbar' }, h('span'), h('span'));
    const others = () => wm.topLevel(), picked = () => wm.windows.find((w) => w.id === sel);
    const switchTo = (w) => { if (!w) return; w.focus(); if (view.use && w !== win) win.minimize(); };
    function draw() {
      const all = others(), big = view.look !== 'details'; if (!all.some((w) => w.id === sel)) sel = null;
      list.className = `task-list${big ? ` icons ${view.look}` : ''}`;
      const row = (w) => h('div', { class: 'task-row', role: 'option', 'aria-selected': String(w.id === sel), dataset: { id: w.id }, title: big ? w.title : null, onclick: () => { sel = w.id; draw(); }, ondblclick: () => switchTo(w) }, big ? [icon(w.iconName, view.look === 'large' ? 32 : 16), h('span', null, w.title)] : [h('span', { class: 'task-name' }, icon(w.iconName, 16), h('span', null, w.title)), h('span', null, w.closing || w.blocked ? 'Waiting for you' : 'Running')]);
      list.replaceChildren(...(big ? [] : [h('div', { class: 'task-row head', role: 'presentation' }, h('span', null, 'Task'), h('span', null, 'Status'))]), ...all.map(row));
      end.disabled = go.disabled = sel === null; status.firstChild.textContent = `Processes: ${wm.windows.length + 1}`; drawProcs();
    }
    async function endTask() {
      const w = picked(); if (!w) return;
      if (w.unsaved() && !(await os.dialogs.confirm({ title: 'End Program', owner: win, icon: 'warning', text: `"${w.title}" has unsaved work.\n\nEnd it now and lose the changes?` }))) return;
      w.destroy();
    }
    list.addEventListener('keydown', (e) => {
      const all = others(), i = all.findIndex((w) => w.id === sel), d = { ArrowDown: 1, ArrowUp: -1, ArrowRight: view.look === 'details' ? 0 : 1, ArrowLeft: view.look === 'details' ? 0 : -1 }[e.key];
      if (d) { e.preventDefault(); sel = all[Math.max(0, Math.min(all.length - 1, i + d))]?.id ?? null; draw(); } else if (e.key === 'Delete') endTask(); else if (e.key === 'Enter' && !go.disabled) go.click();
    });
    const looks = () => [['large', 'Lar&ge Icons'], ['small', 'S&mall Icons'], ['details', '&Details']].map(([v, label]) => ({ label, radio: view.look === v, action: () => { keep({ look: v }); draw(); } }));
    const arrange = () => [{ label: 'Tile &Horizontally', action: () => wm.tile('h') }, { label: 'Tile &Vertically', action: () => wm.tile('v') }, { label: '&Minimize All', action: () => wm.minimizeAll() }, { label: '&Cascade', action: () => wm.cascadeAll() }];
    const appMenu = () => { const w = picked(); return w ? [
      { label: '&Switch To', bold: true, action: () => switchTo(w) }, { label: '&Bring To Front', action: () => { w.focus(); if (w !== win) win.focus(); } }, { sep: true },
      { label: 'Mi&nimize', disabled: w.minimized || !w.minimizable, action: () => w.minimize() }, { label: 'Ma&ximize', disabled: w.maximized || !w.maximizable, action: () => { w.focus(); w.setMaximized(true); win.focus(); } }, { sep: true },
      { label: '&End Task', action: endTask }, { label: '&Go To Process', action: () => { proc = w.id; t.show('procs'); drawProcs(); procs.focus(); procs.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); } },
    ] : [{ label: '&New Task (Run...)', action: () => launch('run') }, { sep: true }, ...looks()]; };

    // ---- Processes: one for the desktop and one for every window, with the size of what each has on screen ----
    const procs = h('div', { class: 'task-list procs', role: 'listbox', 'aria-label': 'Processes', tabIndex: 0 }), kill = h('button', { type: 'button', class: 'btn', onclick: () => endProcess() }, 'End Process');
    const running = () => {
      const all = [{ id: 'shell', pid: 4, name: 'explorer.exe', born: performance.timeOrigin, size: ['icons', 'taskbar', 'wallpaper'].reduce((a, q) => a + document.getElementById(q).getElementsByTagName('*').length, 0) }, ...wm.windows.map((w) => ({ id: w.id, pid: w.id * 4 + 4, name: EXE[w.appId ?? ''] || `${w.appId}.exe`, born: w.born, size: w.el.getElementsByTagName('*').length, w }))];
      if (!view.sort) return all;
      const val = { name: (q) => q.name, pid: (q) => q.pid, open: (q) => -q.born, size: (q) => q.size, place: (q) => (q.w ? q.w.rect.w * q.w.rect.h : innerWidth * innerHeight) }[view.sort] || COLUMNS.find((c) => c[0] === view.sort)[3], way = view.down ? -1 : 1;
      return all.map((q) => [val(q), q]).sort(([a], [b]) => way * (typeof a === 'number' ? a - b : a.localeCompare(b))).map((x) => x[1]);
    };
    const sortBy = (id) => { keep({ sort: id, down: view.sort === id ? !view.down : NUMERIC.has(id) && id !== 'pid' }); drawProcs(); };
    function drawProcs() {
      const all = running(), cols = COLUMNS.filter((c) => view.cols.includes(c[0])); if (!all.some((q) => q.id === proc)) proc = null;
      procs.style.setProperty('--cols', `minmax(92px, 1fr) ${cols.map((c) => `${c[2]}px`).join(' ')}`);
      const head = (id, text) => h('span', { class: NUMERIC.has(id) ? 'num' : null, title: id === 'size' ? 'How many pieces of the page it is using' : null, onclick: () => sortBy(id) }, `${text}${view.sort === id ? (view.down ? ' ▾' : ' ▴') : ''}`);
      procs.replaceChildren(h('div', { class: 'task-row head', role: 'presentation' }, head('name', 'Image Name'), cols.map((c) => head(c[0], c[1]))), ...all.map((q) => h('div', { class: 'task-row', role: 'option', 'aria-selected': String(q.id === proc), dataset: { id: q.id }, onclick: () => { proc = q.id; drawProcs(); } }, h('span', null, q.name), cols.map((c) => h('span', { class: NUMERIC.has(c[0]) ? 'num' : null }, String(c[3](q))))))); kill.disabled = proc === null;
    }
    async function endProcess() {
      const q = running().find((x) => x.id === proc); if (!q) return;
      if (!(await os.dialogs.confirm({ title: 'Task Manager Warning', owner: win, icon: 'warning', text: 'WARNING: Terminating a process can cause undesired results including loss of data and system instability.\n\nAre you sure you want to terminate the process?', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] }))) return;
      if (q.w) { q.w.destroy(); return; } // the desktop and taskbar go away, and Windows starts them again
      os.startMenu.close(false); const root = document.documentElement; root.classList.add('shell-ended'); setTimeout(() => root.classList.remove('shell-ended'), 2600);
    }
    procs.addEventListener('keydown', (e) => { const all = running(), d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); proc = all[Math.max(0, Math.min(all.length - 1, all.findIndex((q) => q.id === proc) + d))].id; drawProcs(); } else if (e.key === 'Delete') endProcess(); });
    const procMenu = () => { const q = running().find((x) => x.id === proc); return q ? [{ label: '&End Process', action: endProcess }, { sep: true }, { label: '&Switch To', disabled: !q.w || !others().includes(q.w), action: () => switchTo(q.w) }, { label: 'S&elect Columns...', action: selectColumns }] : [{ label: 'S&elect Columns...', action: selectColumns }]; };
    async function selectColumns() {
      const cols = await os.dialogs.modal({ title: 'Select Columns', owner: win, width: 300, build(w, done) {
        const boxes = COLUMNS.map(([id, name]) => [id, h('input', { type: 'checkbox', checked: view.cols.includes(id) }), name === 'PID' ? 'PID (Process Identifier)' : name]), row = (box, name) => h('label', { class: 'check-row' }, box, ` ${name}`);
        boxes[0][1].dataset.autofocus = '';
        w.body.append(h('form', { class: 'dialog-form', onsubmit: (e) => { e.preventDefault(); done(boxes.filter((b) => b[1].checked).map((b) => b[0])); } }, h('p', null, 'Select the columns that will appear on the Processes page of Task Manager.'), row(h('input', { type: 'checkbox', checked: true, disabled: true }), 'Image Name'), boxes.map((b) => row(b[1], b[2])), h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel'))));
      } });
      if (cols) { keep({ cols, ...(cols.includes(view.sort) || view.sort === 'name' ? {} : { sort: '' }) }); drawProcs(); }
    }
    for (const [box, menu, choose] of [[list, appMenu, (id) => { sel = id; draw(); }], [procs, procMenu, (id) => { proc = id; drawProcs(); }]]) box.addEventListener('contextmenu', (e) => {
      e.preventDefault(); e.stopPropagation(); const row = e.target.closest('[data-id]'), all = box === list ? others() : running();
      if (row) choose(all.find((w) => String(w.id) === row.dataset.id).id); else if (e.target.closest('.head') === null && e.button === 2) choose(null);
      const r = (box.querySelector('[aria-selected="true"]') || box).getBoundingClientRect(); openMenu(menu(), e.button === 2 ? { x: e.clientX, y: e.clientY } : { x: r.left + 20, y: r.top + 14 }, { label: 'Task Manager menu' });
    });

    // ---- Performance, Networking and Users ----
    const canvas = h('canvas', { width: 560, height: 150, role: 'img', 'aria-label': 'Frames per second over time' }), use = h('canvas', { width: 560, height: 150, role: 'img', 'aria-label': `${HEAP ? 'Memory in use' : 'Page elements'} over time` }), gauges = [h('canvas', { width: 130, height: 150, 'aria-hidden': 'true' }), h('canvas', { width: 130, height: 150, 'aria-hidden': 'true' })], wire = h('canvas', { width: 720, height: 260, role: 'img', 'aria-label': 'Bytes received over time' });
    const nums = h('div', { class: 'perf-boxes' }), adapters = h('div', { class: 'task-list' });
    const t = tabs([
      { id: 'apps', label: 'Applications', build: () => h('div', { class: 'task-tab' }, list, h('div', { class: 'button-row' }, end, go, h('button', { type: 'button', class: 'btn', onclick: () => launch('run') }, 'New Task...'))) },
      { id: 'procs', label: 'Processes', build: () => h('div', { class: 'task-tab' }, procs, h('div', { class: 'button-row' }, kill)) },
      { id: 'perf', label: 'Performance', build: () => h('div', { class: 'task-perf' }, [['Frame Rate', gauges[0]], ['Frame Rate History', canvas], [HEAP ? 'Memory' : 'Elements', gauges[1]], [HEAP ? 'Memory Usage History' : 'Page Element History', use]].map(([name, cv]) => h('fieldset', null, h('legend', null, name), cv)), nums) },
      { id: 'net', label: 'Networking', build: () => h('div', { class: 'task-tab task-net' }, h('fieldset', null, h('legend', null, 'Local Area Connection'), wire), adapters) },
      { id: 'users', label: 'Users', build: () => h('div', { class: 'task-tab' }, h('div', { class: 'task-list' }, h('div', { class: 'task-row head' }, h('span', null, 'User'), h('span', null, 'Status')), h('div', { class: 'task-row' }, h('span', { class: 'task-name' }, icon('users', 16), h('span', null, person.name)), h('span', null, 'Active'))), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => os.shell.switchUser() }, 'Switch User'), h('button', { type: 'button', class: 'btn', onclick: () => os.shell.logOff() }, 'Log Off'))) },
    ], { label: 'Task Manager', onShow: () => { graph(); } });
    s.loop(() => { frames++; });
    const setSpeed = (ms) => { stopTimer?.(); stopTimer = ms ? s.interval(sample, ms) : null; };
    function sample() {
      const now = performance.now(), got = performance.getEntriesByType('resource').reduce((a, r) => a + (r.transferSize || 0), 0);
      fps = Math.round(frames * 1000 / Math.max(1, now - since)); rate = heard < 0 ? 0 : Math.max(0, got - heard) * 1000 / Math.max(1, now - since); heard = got; frames = 0; since = now;
      for (const [l, v] of [[history, fps], [net, rate], [used, HEAP ? performance.memory.usedJSHeapSize : document.getElementsByTagName('*').length]]) { l.push(v); if (l.length > 60) l.shift(); } if (procs.isConnected) drawProcs();
      status.lastChild.textContent = `Frame rate: ${fps}`; bar.style.height = `${Math.min(100, fps / 0.6)}%`; meter.title = `Frame rate: ${fps}`; meter.setAttribute('aria-label', `Task Manager, frame rate ${fps}`);
      graph();
    }
    function plot(cv, values, top) {
      const x = cv.getContext('2d'), W = cv.width, H = cv.height;
      x.fillStyle = '#04140a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#0d5a2c'; x.lineWidth = 1;
      for (let i = 0; i <= 12; i++) { x.beginPath(); x.moveTo(i * W / 12, 0); x.lineTo(i * W / 12, H); x.stroke(); }
      for (let i = 0; i <= 5; i++) { x.beginPath(); x.moveTo(0, i * H / 5); x.lineTo(W, i * H / 5); x.stroke(); }
      x.strokeStyle = '#6cff7e'; x.lineWidth = 3; x.beginPath(); values.forEach((v, i) => x.lineTo(W - (values.length - 1 - i) * W / 59, H - 2 - v / top * (H - 4))); x.stroke();
    }
    /** The two green columns with a number under them. */
    function gauge(cv, part, label) {
      const x = cv.getContext('2d'), W = cv.width, H = cv.height, n = 22, lit = Math.round(Math.min(1, part) * n); x.fillStyle = '#04140a'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < n; i++) { x.fillStyle = i < lit ? '#3cf25a' : '#0d5a2c'; for (const c of [0, 1]) x.fillRect(W / 2 - 33 + c * 35, H - 34 - i * 5, 31, 3); }
      x.fillStyle = '#3cf25a'; x.font = '20px Tahoma, Arial, sans-serif'; x.textAlign = 'center'; x.fillText(label, W / 2, H - 8);
    }
    function graph() {
      if (wire.isConnected) {
        plot(wire, net, Math.max(1024, ...net) * 1.1); const mbps = navigator.connection?.downlink, on = navigator.onLine !== false;
        adapters.replaceChildren(h('div', { class: 'task-row net-row head' }, ['Adapter Name', 'Utilization', 'Link Speed', 'State'].map((x) => h('span', null, x))), h('div', { class: 'task-row net-row' }, h('span', { class: 'task-name' }, h('span', null, 'Local Area Connection')), h('span', null, on && mbps ? `${Math.min(100, rate * 8 / (mbps * 1e6) * 100).toFixed(2)} %` : `${formatBytes(rate)}/s`), h('span', null, on && mbps ? `${mbps} Mbps` : 'Not reported'), h('span', null, on ? 'Operational' : 'Disconnected')));
      }
      if (!canvas.isConnected) return;
      plot(canvas, history, Math.max(60, ...history) * 1.1);
      const last = used.at(-1) || 0; plot(use, used, Math.max(...used, 1) * 1.25); gauge(gauges[0], fps / 60, String(fps)); gauge(gauges[1], HEAP ? last / performance.memory.jsHeapSizeLimit * 8 : last / 6000, HEAP ? `${Math.round(last / 1048576)} MB` : String(last));
      const box = (name, rows) => h('fieldset', null, h('legend', null, name), h('dl', { class: 'perf-nums' }, rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))), K = (n) => numberText(Math.round(n / 1024));
      nums.replaceChildren(box('Totals', [['Windows', wm.windows.length], ['Listeners', numberText(live.listeners)], ['Timers', live.timers]]), box('Files (K)', [['On disk', K(os.vfs.size(ROOT))], ['Recycle Bin', K(os.vfs.size(TRASH))]]), box('Page', [['Elements', numberText(document.getElementsByTagName('*').length)], ['Processes', running().length]]), HEAP ? box('Memory (K)', [['In use', K(last)], ['Limit', K(performance.memory.jsHeapSizeLimit)]]) : box('Received (K)', [['Since start', K(Math.max(0, heard))]]));
    }
    const flip = (key, more) => () => { keep({ [key]: !view[key] }); more?.(); };
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Task (Run...)', action: () => launch('run') }, { sep: true }, { label: 'E&xit Task Manager', action: () => win.close() }] },
      { label: '&Options', items: [{ label: '&Always On Top', checked: view.top, action: flip('top', () => { win.topmost = view.top; win.focus(); wm.activate(win); }) }, { label: '&Minimize On Use', checked: view.use, action: flip('use') }, { label: '&Hide When Minimized', checked: settings.get('taskHide'), action: () => settings.set('taskHide', !settings.get('taskHide')) }] },
      { label: '&View', items: [{ label: '&Refresh Now', shortcut: 'F5', action: () => { draw(); sample(); } }, { label: '&Update Speed', items: [['&High', 500], ['&Normal', 1000], ['&Low', 4000], ['&Paused', 0]].map(([label, ms]) => ({ label, radio: view.speed === ms, action: () => { keep({ speed: ms }); setSpeed(ms); } })) }, { sep: true },
        ...(list.isConnected ? looks() : procs.isConnected ? [{ label: '&Select Columns...', action: selectColumns }, { label: 'S&ort By', items: [['name', 'Image Name'], ...COLUMNS.filter((c) => view.cols.includes(c[0]))].map(([id, label]) => ({ label, radio: view.sort === id, action: () => sortBy(id) })) }] : []), ...(list.isConnected || procs.isConnected ? [{ sep: true }] : []),
        { label: 'S&mall Window', action: () => tiny(true) }] },
      { label: '&Windows', items: arrange() },
      { label: 'Sh&ut Down', items: [{ label: 'Stand &By', icon: 'standby', action: () => os.shell.standBy() }, { label: '&Hibernate', icon: 'standby', disabled: !settings.get('hibernation'), action: () => os.shell.hibernate() }, { label: 'Turn &Off', icon: 'shutdown', action: () => os.shell.shutDown() }, { label: '&Restart', icon: 'restart', action: () => os.shell.restart() }, { label: '&Log Off', icon: 'logoff', action: () => os.shell.logOff() }, { label: '&Switch User', icon: 'users', action: () => os.shell.switchUser() }] },
      { label: '&Help', items: [{ label: 'Task Manager &Help Topics', icon: 'help', action: () => launch('help', { topic: 'stuck' }) }, { sep: true }, { label: '&About Windows', action: () => launch('winver') }] },
    ]);
    // The small window: only the page itself, by double-clicking its edge. The same again, or Escape, brings the rest back.
    const tiny = (on = !win.el.classList.contains('tiny')) => { win.el.classList.toggle('tiny', on); os.announce(on ? 'Small window. Press Escape to bring the menus back.' : 'Full window.'); (on ? t.panel : t.strip.querySelector('[aria-selected="true"]')).focus({ preventScroll: true }); graph(); };
    s.on(win.body, 'dblclick', (e) => { if (!e.target.closest('button, .task-row, .task-list, a')) tiny(); });
    win.keys({ F5: () => { draw(); sample(); }, Escape: () => { if (win.el.classList.contains('tiny')) tiny(false); } });
    // The meter beside the clock, for as long as Task Manager runs.
    const bar = h('i'), meter = h('button', { type: 'button', class: 'tray-btn tray-meter', title: 'Task Manager', 'aria-label': 'Task Manager', onclick: () => win.focus() }, h('span', { 'aria-hidden': 'true' }, bar));
    os.taskbar.trayIcon(meter, true); s.add(() => os.taskbar.trayIcon(meter, false));
    const tuck = () => { win.toolWindow = win.minimized && settings.get('taskHide'); wm.emit('change'); };
    s.on(win, 'minimize', tuck); s.on(win, 'restore', tuck); s.on(wm, 'change', draw);
    win.body.append(t.strip, t.panel, status); setSpeed(view.speed); draw();
  },
};
