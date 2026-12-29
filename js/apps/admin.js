// Administrative Tools: Services and Performance, and the window that lists them all.
import { register, launch, getApp } from '../core/registry.js';
import { h, download } from '../core/util.js';
import { panelBars } from '../shell/navbars.js';
import { icon } from '../core/icons.js';
import { tabs } from '../core/tabs.js';
import { live } from '../core/scope.js';
import { ROOT } from '../core/vfs.js';
import { settings } from '../core/settings.js';
import { soundState } from '../core/sound.js';
import { dateText, timeText } from '../core/region.js';
import { services, SERVICES, START_TYPES } from '../core/services.js';
import { Track, SPAN, SCALES, fitScale } from '../core/counters.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const help = { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] };

register({
  id: 'admintools', name: 'Administrative Tools', icon: 'admintools', category: null, width: 660, height: 440, minWidth: 300, minHeight: 240, single: true, keywords: 'manage computer mmc',
  open(win, args, os) {
    const link = (label, ic, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, label)), go = (folder) => () => launch('explorer', { folder });
    const pane = h('nav', { class: 'task-pane', 'aria-label': 'Task pane' }, h('details', { class: 'pane-box', open: true }, h('summary', null, 'Other Places'), h('div', null, link('Control Panel', 'control', () => launch('control')), link('My Documents', 'documents', go('documents')), link('Shared Documents', 'folder', go('shared')), link('My Computer', 'computer', go('computer')))), h('details', { class: 'pane-box', open: true }, h('summary', null, 'Details'), h('div', null, h('p', { class: 'pane-info' }, h('b', null, 'Administrative Tools'), h('br'), 'System Folder'))));
    win.branded = true; win.setMenu(() => [{ label: '&File', items: [{ label: '&Close', action: () => win.close() }] }, { label: '&Tools', items: [{ label: 'Folder &Options...', action: () => launch('folderopts') }] }, help]);
    win.body.append(...panelBars(os, win), h('div', { class: 'explorer-main' }, pane, h('div', { class: 'cp-main' }, h('div', { class: 'cp-icons' }, ['compmgmt', 'devmgr', 'eventvwr', 'perfmon', 'services', 'gpedit', 'msinfo', 'taskmgr'].map((id, i) => h('button', { type: 'button', class: 'cp-applet', onclick: () => launch(id), ...(i ? {} : { 'data-autofocus': '' }) }, icon(getApp(id).icon, 32), h('span', null, getApp(id).name)))))), h('div', { class: 'statusbar', role: 'status' }, h('span', null, '8 objects')));
  },
});

// ---- Services ----
register({
  id: 'services', name: 'Services', icon: 'services', category: 'System', width: 800, height: 420, minWidth: 310, minHeight: 280, single: true, keywords: 'services.msc start stop background messenger spooler themes audio',
  open(win, args, os) {
    let at = SERVICES[0].id;
    const side = h('div', { class: 'svc-side scroll' }), grid = h('div', { class: 'reg-values svc', role: 'listbox', tabIndex: 0, 'aria-label': 'Services', 'data-autofocus': '' }), now = () => SERVICES.find((s) => s.id === at);
    const attempt = (fn) => { try { fn(); } catch (err) { os.dialogs.error(err.message, 'Services', win); } };
    const start = () => attempt(() => services.start(at)), stop = () => attempt(() => services.stop(at)), restart = () => attempt(() => { services.stop(at); services.start(at); });
    const can = () => { const s = now(), on = services.running(at); return { start: !on && services.startup(at) !== 'disabled', stop: on && !s.fixed, restart: on && !s.fixed && services.startup(at) !== 'disabled' }; };
    function draw() {
      const s = now(), c = can(), link = (label, fn) => h('button', { type: 'button', class: 'text-link', onclick: () => { fn(); grid.focus(); } }, label);
      grid.replaceChildren(h('div', { class: 'reg-row head', role: 'presentation' }, ['Name', 'Description', 'Status', 'Startup Type', 'Log On As'].map((t) => h('span', null, t))), ...SERVICES.map((x) => h('div', { class: 'reg-row', role: 'option', id: `sv${win.id}-${x.id}`, 'aria-selected': String(x.id === at), dataset: { id: x.id } }, h('span', null, icon('services', 16), x.name), h('span', { title: x.text }, x.text), h('span', null, services.running(x.id) ? 'Started' : ''), h('span', null, START_TYPES[services.startup(x.id)]), h('span', null, 'Local System'))));
      grid.setAttribute('aria-activedescendant', `sv${win.id}-${at}`); light();
      side.replaceChildren(h('h2', null, s.name), h('p', null, c.stop ? [link('Stop', stop), ' the service'] : null, c.restart ? [h('br'), link('Restart', restart), ' the service'] : null, c.start ? [link('Start', start), ' the service'] : null), h('p', null, 'Description:', h('br'), s.text));
    }
    const mark = (id) => { at = id; draw(); grid.querySelector('[aria-selected="true"]').scrollIntoView({ block: 'nearest' }); };
    function properties() {
      const s = now();
      os.dialogs.modal({ title: `${s.name} Properties (Local Computer)`, owner: win, width: 400, build(w, done) {
        const type = h('select', { class: 'field', id: `svt${w.id}`, disabled: !!s.fixed, 'data-autofocus': s.fixed ? null : '' }, Object.entries(START_TYPES).map(([v, t]) => h('option', { value: v, selected: v === services.startup(s.id) }, t)));
        const state = h('b'), bStart = btn('Start', () => tryIt(() => services.start(s.id))), bStop = btn('Stop', () => tryIt(() => services.stop(s.id))), apply = btn('Apply', () => save(), { disabled: true });
        const tryIt = (fn) => { try { fn(); } catch (err) { os.dialogs.error(err.message, 'Services', w); } }, save = () => { services.setStartup(s.id, type.value); apply.disabled = true; show(); };
        const show = () => { const on = services.running(s.id); state.textContent = on ? 'Started' : 'Stopped'; bStart.disabled = on || services.startup(s.id) === 'disabled'; bStop.disabled = !on || !!s.fixed; };
        type.addEventListener('change', () => { apply.disabled = type.value === services.startup(s.id); }); w.scope.on(services, 'change', show); show();
        const row = (k, v) => h('div', { class: 'prop-row' }, h('dt', null, k), h('dd', null, v));
        const t = tabs([{ id: 'general', label: 'General', build: () => h('div', { class: 'prop-sheet' }, h('dl', null, row('Service name:', s.key), row('Display name:', s.name), row('Description:', s.text)), h('p', { class: 'svc-type' }, h('label', { for: type.id }, 'Startup type:'), type), h('p', null, 'Service status: ', state), h('div', { class: 'button-row' }, bStart, bStop)) }], { label: w.title });
        w.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, btn('OK', () => { save(); done(true); }, s.fixed ? { 'data-autofocus': '' } : {}), btn('Cancel', () => done(null)), apply));
      } });
    }
    const items = () => { const c = can(); return [{ label: '&Start', disabled: !c.start, action: start }, { label: 'St&op', disabled: !c.stop, action: stop }, { label: 'R&estart', disabled: !c.restart, action: restart }, { sep: true }, { label: 'P&roperties', bold: true, shortcut: 'Enter', action: properties }]; };
    win.scope.on(grid, 'pointerdown', (e) => { const r = e.target.closest('[role=option]'); if (r && r.dataset.id !== at) mark(r.dataset.id); });
    win.scope.on(grid, 'dblclick', (e) => { if (e.target.closest('[role=option]')) properties(); });
    win.scope.on(grid, 'contextmenu', (e) => { if (!e.target.closest('[role=option]')) return; e.preventDefault(); e.stopPropagation(); os.menu(items(), { x: e.clientX, y: e.clientY }, { label: 'Service' }); });
    win.scope.on(grid, 'keydown', (e) => { const i = SERVICES.findIndex((s) => s.id === at), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: SERVICES.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (SERVICES[to]) mark(SERVICES[to].id); } else if (e.key === 'Enter') { e.preventDefault(); properties(); } });
    const save = () => download('Services.txt', new Blob([['Name\tDescription\tStatus\tStartup Type\tLog On As', ...SERVICES.map((s) => [s.name, s.text, services.running(s.id) ? 'Started' : '', START_TYPES[services.startup(s.id)], 'Local System'].join('\t'))].join('\r\n')], { type: 'text/plain' }));
    win.setMenu(() => [{ label: '&File', items: [{ label: 'Export &List...', icon: 'save', action: save }, { sep: true }, { label: 'E&xit', action: () => win.close() }] }, { label: '&Action', items: items() }, help]);
    const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 16)), tools = [['start', 'Start Service', 'play', start], ['stop', 'Stop Service', 'stop', stop], ['restart', 'Restart Service', 'refresh', restart]].map(([k, label, ic, fn]) => [k, tool(label, ic, fn)]);
    const light = () => { const c = can(); for (const [k, b] of tools) b.disabled = !c[k]; };
    if (!args.inside) win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Services' }, tool('Properties', 'text', properties), tool('Export List', 'save', save), h('span', { class: 'tool-sep' }), tools.map(([, b]) => b)));
    win.scope.on(services, 'change', draw); win.body.append(h('div', { class: 'info-main svc-main' }, side, grid)); draw();
  },
});

// ---- Performance ----
const LINES = ['#ff3030', '#30d030', '#4a7dff', '#ffd800', '#ff60ff', '#30d8d8', '#ff9020', '#ffffff'];
const COUNTERS = [
  { id: 'frames', object: 'Display', name: 'Frames/sec', text: 'How many times a second the screen is drawn.' },
  { id: 'pause', object: 'Display', name: 'Longest pause (ms)', text: 'The longest wait between two frames since the last sample. High numbers feel like stutter.' },
  { id: 'windows', object: 'System', name: 'Open windows', text: 'Windows that are open now, message boxes included.' },
  { id: 'elements', object: 'System', name: 'Page elements', text: 'All the pieces the desktop and its windows are made of.' },
  { id: 'timers', object: 'System', name: 'Timers', text: 'Clocks that open programs keep running.' },
  { id: 'listeners', object: 'System', name: 'Event listeners', text: 'Things that open programs are waiting for, such as clicks and keys.' },
  { id: 'disk', object: 'LogicalDisk (C:)', name: 'Kilobytes used', text: 'The size of the files on the disk.' },
  { id: 'sound', object: 'Sound', name: 'Open channels', text: 'Programs that have a line to the speakers.' },
  ...(globalThis.performance?.memory ? [{ id: 'memory', object: 'Memory', name: 'Megabytes in use', text: 'Memory the page is using, as this browser reports it.' }] : []),
];
const counter = (id) => COUNTERS.find((c) => c.id === id);
register({
  id: 'perfmon', name: 'Performance', icon: 'perfmon', category: 'System', width: 640, height: 460, minWidth: 310, minHeight: 330, single: true, keywords: 'perfmon.msc system monitor graph counters fps memory',
  open(win, args, os) {
    let shown = settings.get('perfCounters').filter(counter), at = shown[0] || null, view = 'graph', frozen = false, bright = false, frames = 0, longest = 0, last = 0, since = performance.now();
    const tracks = new Map(), scales = new Map(), canvas = h('canvas', { role: 'img', 'aria-label': 'Graph of the counters' }), report = h('div', { class: 'pm-report scroll' }), stage = h('div', { class: 'pm-stage' }, canvas), values = h('dl', { class: 'pm-values' }), legend = h('div', { class: 'reg-values pm-legend', role: 'listbox', tabIndex: 0, 'aria-label': 'Counters', 'data-autofocus': '' });
    const track = (id) => { if (!tracks.has(id)) tracks.set(id, new Track()); return tracks.get(id); }, color = (id) => LINES[COUNTERS.indexOf(counter(id)) % LINES.length], scale = (id) => scales.get(id) || fitScale(track(id).stats().max), fmt = (n) => (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(3));
    const READ = {
      frames: (ms) => Math.round(frames * 1000 / ms), pause: () => Math.round(longest), windows: () => os.wm.windows.length, elements: () => document.getElementsByTagName('*').length, timers: () => live.timers, listeners: () => live.listeners,
      disk: () => Math.round(os.vfs.size(ROOT) / 102.4) / 10, sound: () => soundState().channels, memory: () => Math.round(performance.memory.usedJSHeapSize / 104857.6) / 10,
    };
    win.scope.loop(() => { const t = performance.now(); if (last) longest = Math.max(longest, t - last); last = t; frames++; });
    function sample() {
      const now = performance.now(), ms = now - since; since = now;
      if (!frozen) for (const id of shown) track(id).push(READ[id](ms));
      frames = 0; longest = 0; paint();
    }
    function legends() {
      legend.replaceChildren(h('div', { class: 'reg-row head', role: 'presentation' }, ['Color', 'Scale', 'Counter', 'Object'].map((t) => h('span', null, t))), ...shown.map((id) => h('div', { class: 'reg-row', role: 'option', id: `pm${win.id}-${id}`, 'aria-selected': String(id === at), dataset: { id } }, h('span', null, h('i', { style: { background: color(id) } })), h('span', null, String(scale(id))), h('span', null, counter(id).name), h('span', null, counter(id).object))));
      if (at) legend.setAttribute('aria-activedescendant', `pm${win.id}-${at}`); else legend.removeAttribute('aria-activedescendant');
      if (!shown.length) legend.append(h('p', { class: 'empty' }, 'There are no counters. Choose Add to pick some.'));
    }
    function paint() {
      const s = at ? track(at).stats() : { last: 0, average: 0, min: 0, max: 0 };
      values.replaceChildren(...[['Last', s.last], ['Average', s.average], ['Minimum', s.min], ['Maximum', s.max]].map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, fmt(v)))), h('div', null, h('dt', null, 'Duration'), h('dd', null, '1:40')));
      for (const r of legend.querySelectorAll('[role=option]')) r.children[1].textContent = String(scale(r.dataset.id));
      if (view === 'report') { report.replaceChildren(...[...new Set(shown.map((id) => counter(id).object))].map((o) => h('section', null, h('h2', null, o), h('dl', null, shown.filter((id) => counter(id).object === o).flatMap((id) => [h('dt', null, counter(id).name), h('dd', null, fmt(track(id).stats().last))]))))); return; }
      const box = stage.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr); if (!W || !H) return;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const x = canvas.getContext('2d'), L = 30 * dpr, T = 8 * dpr, w = W - L - 8 * dpr, hh = H - 2 * T, Y = (v) => T + hh * (1 - Math.max(0, Math.min(100, v)) / 100);
      const look = getComputedStyle(stage), ink = look.color;
      x.fillStyle = look.backgroundColor; x.fillRect(0, 0, W, H); x.fillStyle = '#000'; x.fillRect(L, T, w, hh); x.font = `${10 * dpr}px Tahoma, sans-serif`; x.textAlign = 'right'; x.textBaseline = 'middle'; x.lineWidth = dpr;
      for (let i = 0; i <= 100; i += 10) { if (i % 20 === 0) { x.fillStyle = ink; x.fillText(String(i), L - 4 * dpr, Y(i)); } x.strokeStyle = '#1f4d1f'; x.beginPath(); x.moveTo(L, Y(i)); x.lineTo(L + w, Y(i)); x.stroke(); }
      const order = [...shown.filter((id) => id !== at), ...(at ? [at] : [])];
      if (view === 'bars') { const bw = w / Math.max(6, shown.length); shown.forEach((id, i) => { const y = Y(track(id).stats().last * scale(id)); x.fillStyle = bright && id === at ? '#fff' : color(id); x.fillRect(L + bw * (i + 0.2), y, bw * 0.6, T + hh - y); }); return; }
      let now = -1;
      for (const id of order) {
        const t = track(id), k = scale(id); now = Math.max(now, t.at); x.strokeStyle = bright && id === at ? '#fff' : color(id); x.lineWidth = (bright && id === at ? 3 : 1.5) * dpr; x.beginPath();
        let pen = false; t.slots.forEach((v, i) => { if (v === null) { pen = false; return; } const px = L + w * i / (SPAN - 1), py = Y(v * k); if (pen && i !== t.at + 1) x.lineTo(px, py); else x.moveTo(px, py); pen = true; }); x.stroke();
      }
      if (now >= 0) { x.fillStyle = '#f00'; x.fillRect(Math.round(L + w * now / (SPAN - 1)), T, Math.ceil(dpr), hh); }
    }
    const keep = () => { settings.set('perfCounters', shown); legends(); paint(); }, clear = () => { tracks.clear(); paint(); }, mark = (id) => { at = id; legends(); paint(); legend.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); };
    const remove = () => { if (!at) return; const i = shown.indexOf(at); shown = shown.filter((id) => id !== at); tracks.delete(at); scales.delete(at); at = shown[i] || shown.at(-1) || null; keep(); };
    const add = () => os.dialogs.modal({ title: 'Add Counters', owner: win, width: 380, build(w, done) {
      const note = h('p', { class: 'pm-note', role: 'status' }), pick = h('select', { class: 'field', size: 8, 'aria-label': 'Select counters from list', 'data-autofocus': '' }), more = btn('Add', () => put());
      const fill = () => { const left = COUNTERS.filter((c) => !shown.includes(c.id)); pick.replaceChildren(...left.map((c, i) => h('option', { value: c.id, selected: !i }, `${c.object}: ${c.name}`))); more.disabled = !left.length; tell(); }, tell = () => { note.textContent = counter(pick.value)?.text || 'Every counter is on the graph.'; };
      const put = () => { if (!pick.value) return; at = pick.value; shown = [...shown, at]; for (const id of shown) track(id).clear(); keep(); fill(); if (more.disabled) w.body.querySelector('.close-it').focus(); };
      pick.addEventListener('change', tell); pick.addEventListener('dblclick', put); pick.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); put(); } });
      w.body.append(h('div', { class: 'tool-pad' }, pick, h('b', null, 'Explain'), note), h('div', { class: 'button-row' }, more, btn('Close', () => done(true), { class: 'btn close-it' }))); fill();
    } });
    const properties = () => at && os.dialogs.modal({ title: 'System Monitor Properties', owner: win, width: 340, build(w, done) {
      const id = at, sel = h('select', { class: 'field', id: `pms${w.id}`, 'data-autofocus': '' }, h('option', { value: '' }, 'Fit to the graph'), SCALES.map((s) => h('option', { value: s, selected: scales.get(id) === s }, String(s))));
      w.body.append(h('div', { class: 'tool-pad' }, h('b', null, `${counter(id).object}: ${counter(id).name}`), h('p', null, counter(id).text), h('p', { class: 'svc-type' }, h('label', { for: sel.id }, 'Scale:'), sel)), h('div', { class: 'button-row' }, btn('OK', () => { if (sel.value) scales.set(id, +sel.value); else scales.delete(id); legends(); paint(); done(true); }), btn('Cancel', () => done(null))));
    } });
    const save = () => { const l = shown.map((id) => track(id).list()), n = Math.max(0, ...l.map((a) => a.length)), t = Date.now(); download('Performance.csv', new Blob([[['Time', ...shown.map((id) => `"${counter(id).object}: ${counter(id).name}"`)].join(','), ...Array.from({ length: n }, (_, i) => [`"${dateText(t - (n - 1 - i) * 1000)} ${timeText(t - (n - 1 - i) * 1000, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}"`, ...l.map((a) => a[a.length - n + i] ?? '')].join(','))].join('\r\n')], { type: 'text/csv' })); };
    const VIEWS = [['graph', 'View &Graph', 'perfmon'], ['bars', 'View &Histogram', 'pmbars'], ['report', 'View &Report', 'text']], tools = {};
    const setView = (v) => { view = v; stage.replaceChildren(v === 'report' ? report : canvas); sync(); paint(); }, freeze = () => { frozen = !frozen; sync(); }, light = () => { bright = !bright; sync(); paint(); };
    const tool = (key, label, ic, fn, toggle) => (tools[key] = h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, 'aria-pressed': toggle ? 'false' : null, onclick: fn }, icon(ic, 16)));
    const sync = () => { for (const [v] of VIEWS) tools[v].setAttribute('aria-pressed', String(v === view)); tools.freeze.setAttribute('aria-pressed', String(frozen)); tools.light.setAttribute('aria-pressed', String(bright)); };
    const bar = h('div', { class: 'toolbar pm-tools', role: 'toolbar', 'aria-label': 'System Monitor' }, tool('clear', 'Clear Display', 'refresh', clear), h('span', { class: 'tool-sep' }), VIEWS.map(([v, l, ic]) => tool(v, l.replace('&', ''), ic, () => setView(v), true)), h('span', { class: 'tool-sep' }), tool('add', 'Add', 'pmadd', add), tool('del', 'Delete', 'delete', remove), tool('light', 'Highlight', 'star', light, true), tool('freeze', 'Freeze Display', 'pmfreeze', freeze, true));
    win.scope.on(legend, 'pointerdown', (e) => { const r = e.target.closest('[role=option]'); if (r) mark(r.dataset.id); }); win.scope.on(legend, 'dblclick', (e) => { if (e.target.closest('[role=option]')) properties(); });
    win.scope.on(legend, 'keydown', (e) => { const i = shown.indexOf(at), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: shown.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (shown[to]) mark(shown[to]); } else if (e.key === 'Delete') { e.preventDefault(); remove(); } else if (e.key === 'Enter') { e.preventDefault(); properties(); } });
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Save Data As...', icon: 'save', disabled: !shown.length, action: save }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Action', items: [{ label: '&Add Counters...', shortcut: 'Ctrl+I', action: add }, { label: '&Delete', shortcut: 'Del', disabled: !at, action: remove }, { sep: true }, { label: '&Clear Display', shortcut: 'Ctrl+D', action: clear }, { label: '&Freeze Display', shortcut: 'Ctrl+F', checked: frozen, action: freeze }, { label: '&Update Data', shortcut: 'Ctrl+U', disabled: !frozen, action: () => { for (const id of shown) track(id).push(READ[id](Math.max(1, performance.now() - since))); paint(); } }, { sep: true }, { label: 'P&roperties', shortcut: 'Enter', disabled: !at, action: properties }] },
      { label: '&View', items: [...VIEWS.map(([v, label]) => ({ label, radio: v === view, action: () => setView(v) })), { sep: true }, { label: 'High&light', shortcut: 'Ctrl+H', checked: bright, action: light }] }, help]);
    win.keys({ 'Mod+I': add, 'Mod+D': clear, 'Mod+F': freeze, 'Mod+H': light });
    win.body.append(bar, stage, values, legend); sync(); legends(); win.scope.interval(sample, 1000);
    const sized = new ResizeObserver(() => win.scope.timeout(paint, 0)); sized.observe(stage); win.scope.add(() => sized.disconnect());
  },
});
