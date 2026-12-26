// Event Viewer and Device Manager, two tools of XP's Computer Management.
import { dateText, timeText } from '../core/region.js';
import { register, launch } from '../core/registry.js';
import { h, download } from '../core/util.js';
import { icon } from '../core/icons.js';
import { events } from '../core/eventlog.js';
import { soundState } from '../core/sound.js';

const TYPE = { info: 'Information', warning: 'Warning', error: 'Error' };
const day = (t) => dateText(t), clock = (t) => timeText(t);
const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);

register({
  id: 'eventvwr', name: 'Event Viewer', icon: 'eventvwr', category: 'System', width: 680, height: 420, minWidth: 310, minHeight: 260, single: true, keywords: 'eventvwr log errors history messages',
  open(win, args, os) {
    const LOGS = { application: 'Application', system: 'System' };
    let log = LOGS[args.log] ? args.log : 'system', pick = 0, shown = [];
    const tree = h('div', { class: 'pick-list scroll', role: 'listbox', tabIndex: 0, 'aria-label': 'Logs' }), grid = h('div', { class: 'reg-values ev', role: 'listbox', tabIndex: 0, 'aria-label': 'Events', 'data-autofocus': '' }), status = h('div', { class: 'statusbar' }, h('span'));
    const mark = (i) => { pick = i; for (const [n, r] of [...grid.querySelectorAll('[role=option]')].entries()) { r.setAttribute('aria-selected', String(n === i)); if (n === i) { grid.setAttribute('aria-activedescendant', r.id); r.scrollIntoView({ block: 'nearest' }); } } };
    function draw() {
      const held = shown[pick]; shown = events.list(log); pick = Math.max(0, shown.indexOf(held));
      tree.replaceChildren(...Object.entries(LOGS).map(([id, name]) => h('div', { class: 'pick', role: 'option', id: `el${win.id}-${id}`, 'aria-selected': String(id === log), dataset: { log: id } }, icon('eventvwr', 16), name)));
      tree.setAttribute('aria-activedescendant', `el${win.id}-${log}`);
      grid.replaceChildren(h('div', { class: 'reg-row head', role: 'presentation' }, ['Type', 'Date', 'Time', 'Source', 'Event'].map((t) => h('span', null, t))), ...shown.map((e, i) => h('div', { class: 'reg-row', role: 'option', id: `ev${win.id}-${i}`, dataset: { i } }, h('span', null, icon(e.type, 16), TYPE[e.type]), [day(e.at), clock(e.at), e.source, String(e.id)].map((t) => h('span', null, t)))));
      if (!shown.length) grid.append(h('p', { class: 'empty' }, 'There are no items to show in this view.')); else mark(pick);
      status.firstChild.textContent = `${LOGS[log]}: ${shown.length} event${shown.length === 1 ? '' : 's'}`;
    }
    const open = () => {
      if (!shown.length) return;
      const list = shown; let i = pick;
      os.dialogs.modal({ title: 'Event Properties', owner: win, width: 420, build(w, done) {
        const facts = h('dl', { class: 'wizard-sum' }), text = h('textarea', { class: 'field ev-text', readOnly: true, rows: 6, 'aria-label': 'Description' }), up = btn('Previous', () => { i--; show(); }), down = btn('Next', () => { i++; show(); });
        const show = () => { const e = list[i]; facts.replaceChildren(...[['Date', day(e.at)], ['Time', clock(e.at)], ['Type', TYPE[e.type]], ['Source', e.source], ['Event ID', String(e.id)]].flatMap(([a, b]) => [h('dt', null, `${a}:`), h('dd', null, b)])); text.value = e.text; up.disabled = !i; down.disabled = i === list.length - 1; };
        w.body.append(h('div', { class: 'tool-pad' }, facts, h('label', null, 'Description:'), text), h('div', { class: 'button-row' }, up, down, btn('OK', () => done(true), { 'data-autofocus': '' }))); show();
      } });
    };
    const clear = async () => { if (await os.dialogs.confirm({ title: 'Event Viewer', owner: win, text: `Do you want to clear every event in the ${LOGS[log]} log?` })) events.clear(log); };
    const save = () => download(`${LOGS[log]} log.txt`, new Blob([`Type\tDate\tTime\tSource\tEvent\tDescription\r\n${shown.map((e) => [TYPE[e.type], day(e.at), clock(e.at), e.source, e.id, e.text.replace(/\s+/g, ' ')].join('\t')).join('\r\n')}`], { type: 'text/plain' }));
    const choose = (id) => { if (id && id !== log) { log = id; pick = 0; shown = []; draw(); } };
    win.scope.on(tree, 'click', (e) => choose(e.target.closest('.pick')?.dataset.log));
    win.scope.on(tree, 'keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); choose(e.key === 'ArrowUp' ? 'application' : 'system'); } });
    win.scope.on(grid, 'pointerdown', (e) => { const r = e.target.closest('[role=option]'); if (r) mark(+r.dataset.i); });
    win.scope.on(grid, 'dblclick', (e) => { if (e.target.closest('[role=option]')) open(); });
    win.scope.on(grid, 'keydown', (e) => { const to = { ArrowDown: pick + 1, ArrowUp: pick - 1, Home: 0, End: shown.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (shown[to]) mark(to); } else if (e.key === 'Enter') { e.preventDefault(); open(); } });
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Save Log File As...', icon: 'save', disabled: !shown.length, action: save }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Action', items: [{ label: '&Properties', bold: true, shortcut: 'Enter', disabled: !shown.length, action: open }, { sep: true }, { label: '&Clear all Events', disabled: !shown.length, action: clear }] },
      { label: '&View', items: [...(args.inside ? [] : [...Object.entries(LOGS).map(([id, name]) => ({ label: `&${name}`, radio: id === log, action: () => choose(id) })), { sep: true }]), { label: '&Refresh', shortcut: 'F5', action: draw }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    win.keys({ F5: draw }); win.scope.add(events.on('change', draw));
    tree.hidden = !!args.inside; win.body.append(h('div', { class: 'info-main' }, tree, grid), status); draw();
  },
});

// ---- Device Manager ----
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** The devices the browser tells us about, by kind. */
async function devices() {
  const nav = navigator, any = (q) => matchMedia(q).matches, st = soundState(), pads = [...(nav.getGamepads?.() || [])].filter(Boolean), media = await nav.mediaDevices?.enumerateDevices?.().catch(() => []) || [];
  let card = ''; try { const c = document.createElement('canvas'), gl = c.getContext('webgl'); if (gl) { const x = gl.getExtension('WEBGL_debug_renderer_info'); card = gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); gl.getExtension('WEBGL_lose_context')?.loseContext(); } } catch { /* no 3D card to name */ }
  const kinds = [
    ['Computer', 'computer', [[nav.platform || 'Computer', [['Memory', nav.deviceMemory ? `${nav.deviceMemory} GB or more` : 'Not reported'], ['Language', nav.language]]]]],
    ['Disk drives', 'cleanup', [['Browser storage', [['Drive letter', 'C:'], ['Cookies allowed', nav.cookieEnabled ? 'Yes' : 'No']]]]],
    ['Display adapters', 'display', [[card || 'Standard display adapter', [['Renderer', card || 'Not reported']]]]],
    ['Keyboards', 'osk', any('(any-hover: hover)') || !nav.maxTouchPoints ? [['Standard keyboard', [['Layout', 'Set by your computer']]]] : []],
    ['Mice and other pointing devices', 'mouse', [...(any('(any-pointer: fine)') ? [['Mouse or trackpad', [['Can hover', any('(any-hover: hover)') ? 'Yes' : 'No']]]] : []), ...(nav.maxTouchPoints ? [['Touch screen', [['Touch points', String(nav.maxTouchPoints)]]]] : [])]],
    ['Game controllers', 'pinball', pads.map((p) => [p.id, [['Buttons', String(p.buttons.length)], ['Sticks', String(Math.floor(p.axes.length / 2))]]])],
    ['Monitors', 'display', [[`${screen.width} by ${screen.height} monitor`, [['Color depth', `${screen.colorDepth} bit`], ['Pixel density', `${Math.round(devicePixelRatio * 100) / 100}x`]]]]],
    ['Network adapters', 'network', [['Internet connection', [['Status', nav.onLine === false ? 'Disconnected' : 'Connected'], ['Speed', nav.connection?.downlink ? `About ${nav.connection.downlink} Mbps` : 'Not reported']]]]],
    ['Processors', 'system', [[plural(nav.hardwareConcurrency || 1, 'logical processor'), [['Reported by', 'Your browser']]]]],
    ['Sound, video and game controllers', 'volume', [...(st.available ? [['Web Audio device', [['State', { none: 'Not started', running: 'Running', suspended: 'Waiting for a click' }[st.state] || st.state]]]] : []), ...[['audioinput', 'Microphone'], ['videoinput', 'Camera']].filter(([k]) => media.some((m) => m.kind === k)).map(([k, n]) => [n, [['Found', plural(media.filter((m) => m.kind === k).length, 'device')]]])]],
  ];
  return kinds.filter(([, , l]) => l.length);
}
register({
  id: 'devmgr', name: 'Device Manager', icon: 'system', category: null, width: 460, height: 440, minWidth: 300, minHeight: 280, single: true, keywords: 'hardware devmgmt display adapter processor',
  open(win, args, os) {
    const tree = h('div', { class: 'folder-tree dev-tree', role: 'tree', 'aria-label': 'Devices', tabIndex: 0, 'data-autofocus': '' }), opened = new Set(); let kinds = [], rows = [], at = '';
    function draw() {
      rows = [];
      const add = (key, level, ic, label, wide) => rows.push({ key, level, wide, el: h('div', { class: 'tree-row', role: 'treeitem', id: `dm${win.id}-${rows.length}`, 'aria-level': level, 'aria-selected': String(key === at), 'aria-expanded': level < 3 ? String(wide) : null, style: { paddingLeft: `${(level - 1) * 17 + 3}px` }, dataset: { key } }, h('span', { class: `twist${level === 2 ? '' : ' none'}`, 'aria-hidden': 'true' }, level === 2 ? (wide ? '−' : '+') : ''), icon(ic, 16), h('span', null, label)) });
      add('', 1, 'computer', 'My Computer', true);
      for (const [name, ic, list] of kinds) { const wide = opened.has(name); add(name, 2, ic, name, wide); if (wide) list.forEach(([label], i) => add(`${name}/${i}`, 3, ic, label)); }
      if (!rows.some((r) => r.key === at)) at = '';
      tree.replaceChildren(...rows.map((r) => r.el)); mark(at);
    }
    const mark = (key) => { at = key; for (const r of rows) { const on = r.key === key; r.el.setAttribute('aria-selected', String(on)); if (on) { tree.setAttribute('aria-activedescendant', r.el.id); r.el.scrollIntoView({ block: 'nearest' }); } } };
    const flip = (key, open = !opened.has(key)) => { if (open) opened.add(key); else opened.delete(key); at = key; draw(); };
    const found = () => { const [name, i] = at.split('/'); return i === undefined ? null : kinds.find(([n]) => n === name)?.[2][+i]; };
    const properties = () => { const d = found(); if (d) os.dialogs.alert({ title: `${d[0]} Properties`.slice(0, 80), owner: win, text: `${d[0]}\nDevice type: ${at.split('/')[0]}\n\n${d[1].map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nThis device is working properly.` }); };
    const act = () => (found() ? properties() : at && flip(at));
    const scan = async () => { const got = await devices(); if (win.closed) return; kinds = got; draw(); };
    win.scope.on(tree, 'click', (e) => { const r = e.target.closest('.tree-row'); if (!r) return; if (e.target.closest('.twist:not(.none)')) flip(r.dataset.key); else mark(r.dataset.key); });
    win.scope.on(tree, 'dblclick', (e) => { if (e.target.closest('.tree-row') && !e.target.closest('.twist:not(.none)')) act(); });
    win.scope.on(tree, 'keydown', (e) => {
      const i = rows.findIndex((r) => r.key === at), r = rows[i], to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); if (rows[to]) mark(rows[to].key); } else if (e.key === 'Enter') { e.preventDefault(); act(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (r.level === 2 && !r.wide) flip(at, true); else if (rows[i + 1]?.level > r.level) mark(rows[i + 1].key); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (r.level === 2 && r.wide) flip(at, false); else mark(r.level === 3 ? at.split('/')[0] : ''); }
    });
    win.setMenu(() => [
      { label: '&File', items: [{ label: 'E&xit', action: () => win.close() }] },
      { label: '&Action', items: [{ label: '&Scan for hardware changes', action: scan }, { sep: true }, { label: 'P&roperties', shortcut: 'Enter', disabled: !found(), action: properties }] },
      { label: '&View', items: [{ label: '&Expand all', action: () => { kinds.forEach(([n]) => opened.add(n)); draw(); } }, { label: '&Collapse all', action: () => { opened.clear(); at = ''; draw(); } }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    for (const t of ['online', 'offline', 'gamepadconnected', 'gamepaddisconnected']) win.scope.on(window, t, scan);
    win.keys({ F5: scan }); win.body.append(tree, h('div', { class: 'statusbar' }, h('span', null, 'Your browser reports these devices. Nothing is sent anywhere.'))); draw(); scan();
  },
});
