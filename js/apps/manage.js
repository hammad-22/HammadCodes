// Event Viewer and Device Manager, two tools of XP's Computer Management.
import { dateText, timeText } from '../core/region.js';
import { register, launch } from '../core/registry.js';
import { h, download } from '../core/util.js';
import { icon } from '../core/icons.js';
import { events } from '../core/eventlog.js';
import { settings } from '../core/settings.js';
import { shortName } from '../core/account.js';
import { soundState } from '../core/sound.js';

const TYPE = { info: 'Information', warning: 'Warning', error: 'Error', success: 'Success Audit' }, PICTURE = { success: 'key' };
const day = (t) => dateText(t), clock = (t) => timeText(t);
const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const LOGS = { application: 'Application', security: 'Security', system: 'System' };
const COLUMNS = [
  ['Type', (e) => TYPE[e.type]], ['Date', (e) => day(e.at)], ['Time', (e) => clock(e.at)], ['Source', (e) => e.source], ['Category', (e) => e.category || 'None'],
  ['Event', (e) => String(e.id)], ['User', (e) => (e.log === 'security' ? shortName : 'N/A')], ['Computer', () => settings.get('computerName')],
];
const everything = () => ({ types: Object.keys(TYPE), source: '', id: '' });

register({
  id: 'eventvwr', name: 'Event Viewer', icon: 'eventvwr', category: 'System', width: 780, height: 420, minWidth: 310, minHeight: 260, single: true, keywords: 'eventvwr log errors history messages security audit',
  open(win, args, os) {
    let log = LOGS[args.log] ? args.log : 'system', pick = 0, shown = [], order = 'newest', words = '';
    const filters = Object.fromEntries(Object.keys(LOGS).map((id) => [id, everything()]));
    const tree = h('div', { class: 'pick-list scroll', role: 'listbox', tabIndex: 0, 'aria-label': 'Logs' }), grid = h('div', { class: 'reg-values ev', role: 'listbox', tabIndex: 0, 'aria-label': 'Events', 'data-autofocus': '' }), status = h('div', { class: 'statusbar' }, h('span'));
    const mark = (i) => { pick = i; for (const [n, r] of [...grid.querySelectorAll('[role=option]')].entries()) { r.setAttribute('aria-selected', String(n === i)); if (n === i) { grid.setAttribute('aria-activedescendant', r.id); r.scrollIntoView({ block: 'nearest' }); } } };
    const filtered = () => { const f = filters[log]; return f.types.length < Object.keys(TYPE).length || !!f.source || !!f.id; };
    /** The events of this log that pass its filter, in the order asked for. */
    const listed = () => {
      const f = filters[log], list = events.list(log).filter((e) => f.types.includes(e.type) && (!f.source || e.source === f.source) && (!f.id || String(e.id) === f.id));
      if (order === 'oldest') return list.reverse();
      const col = COLUMNS.find(([name]) => name === order); return col ? list.map((e) => [col[1](e), e]).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([, e]) => e) : list;
    };
    function draw() {
      const held = shown[pick]; shown = listed(); pick = Math.max(0, shown.indexOf(held));
      tree.replaceChildren(...Object.entries(LOGS).map(([id, name]) => h('div', { class: 'pick', role: 'option', id: `el${win.id}-${id}`, 'aria-selected': String(id === log), dataset: { log: id } }, icon('eventvwr', 16), name)));
      tree.setAttribute('aria-activedescendant', `el${win.id}-${log}`);
      grid.replaceChildren(h('div', { class: 'reg-row head', role: 'presentation' }, COLUMNS.map(([t]) => h('span', { dataset: { sort: t } }, t))), ...shown.map((e, i) => h('div', { class: 'reg-row', role: 'option', id: `ev${win.id}-${i}`, dataset: { i } }, COLUMNS.map(([, of], n) => h('span', null, n ? null : icon(PICTURE[e.type] || e.type, 16), of(e))))));
      if (!shown.length) grid.append(h('p', { class: 'empty' }, filtered() ? 'No event passes the filter.' : 'There are no items to show in this view.')); else mark(pick);
      status.firstChild.textContent = `${LOGS[log]}: ${shown.length} event${shown.length === 1 ? '' : 's'}${filtered() ? ' (filtered view)' : ''}`;
    }
    const open = () => {
      if (!shown.length) return;
      const list = shown; let i = pick;
      os.dialogs.modal({ title: 'Event Properties', owner: win, width: 420, build(w, done) {
        const facts = h('dl', { class: 'wizard-sum' }), text = h('textarea', { class: 'field ev-text', readOnly: true, rows: 6, 'aria-label': 'Description' }), up = btn('Previous', () => { i--; show(); }), down = btn('Next', () => { i++; show(); });
        const show = () => { const e = list[i]; facts.replaceChildren(...COLUMNS.map(([name, of]) => [name === 'Event' ? 'Event ID' : name, of(e)]).flatMap(([a, b]) => [h('dt', null, `${a}:`), h('dd', null, b)])); text.value = e.text; up.disabled = !i; down.disabled = i === list.length - 1; };
        const copy = btn('Copy', () => { const e = list[i]; navigator.clipboard?.writeText(`${COLUMNS.map(([name, of]) => `Event ${name === 'Event' ? 'ID' : name}:\t${of(e)}`).join('\r\n')}\r\nDescription:\r\n${e.text}`).then(() => os.announce('Event copied.'), () => os.dialogs.error('Your browser did not allow copying.', 'Event Viewer', w)); });
        w.body.append(h('div', { class: 'tool-pad' }, facts, h('label', null, 'Description:'), text), h('div', { class: 'button-row' }, up, down, copy, btn('OK', () => done(true), { 'data-autofocus': '' }))); show();
      } });
    };
    const filter = async () => {
      const got = await os.dialogs.modal({ title: `${LOGS[log]} Properties`, owner: win, width: 360, build(w, done) {
        const now = filters[log], boxes = Object.entries(TYPE).map(([id, name]) => [id, h('input', { type: 'checkbox', checked: now.types.includes(id) }), name]);
        const source = h('select', { class: 'field', id: `evs${w.id}` }), id = h('input', { class: 'field', id: `evi${w.id}`, inputMode: 'numeric', maxLength: 6, autocomplete: 'off', value: now.id });
        source.append(h('option', { value: '' }, '(All)'), ...[...new Set([...events.list(log).map((e) => e.source), ...(now.source ? [now.source] : [])])].sort().map((x) => h('option', { value: x }, x))); source.value = now.source;
        const reset = () => { for (const [, b] of boxes) b.checked = true; source.value = ''; id.value = ''; };
        w.body.append(h('div', { class: 'tool-pad' }, h('fieldset', null, h('legend', null, 'Event types'), boxes.map(([, b, name]) => h('label', { class: 'check-row' }, b, ` ${name}`))),
          h('div', { class: 'ev-filter' }, h('label', { for: source.id }, 'Event source:'), source, h('label', { for: id.id }, 'Event ID:'), id), h('div', { class: 'button-row' }, btn('Restore Defaults', reset))),
        h('div', { class: 'button-row' }, btn('OK', () => done({ types: boxes.filter(([, b]) => b.checked).map(([k]) => k), source: source.value, id: id.value.trim() }), { class: 'btn default' }), btn('Cancel', () => done(null))));
      } });
      if (got && !win.closed) { filters[log] = got; draw(); }
    };
    const next = () => {
      if (!words) { find(); return; }
      const has = (e) => [...COLUMNS.map(([, of]) => of(e)), e.text].some((t) => t.toLowerCase().includes(words)), i = shown.findIndex((e, n) => n > pick && has(e)), at = i < 0 ? shown.findIndex(has) : i;
      if (at < 0) os.dialogs.alert({ title: 'Event Viewer', owner: win, icon: 'info', text: `No event in the ${LOGS[log]} log has "${words}".` }); else { mark(at); grid.focus(); }
    };
    const find = async () => { const t = await os.dialogs.prompt({ title: `Find in ${LOGS[log]}`, owner: win, text: 'Description, source or event ID:', value: words, ok: 'Find Next' }); if (t?.trim() && !win.closed) { words = t.trim().toLowerCase(); next(); } };
    const clear = async () => { if (await os.dialogs.confirm({ title: 'Event Viewer', owner: win, text: `Do you want to clear every event in the ${LOGS[log]} log?` })) events.clear(log); };
    const save = () => download(`${LOGS[log]} log.txt`, new Blob([`${COLUMNS.map(([t]) => t).join('\t')}\tDescription\r\n${shown.map((e) => [...COLUMNS.map(([, of]) => of(e)), e.text.replace(/\s+/g, ' ')].join('\t')).join('\r\n')}`], { type: 'text/plain' }));
    const choose = (id) => { if (id && id !== log) { log = id; pick = 0; shown = []; draw(); } };
    const sort = (by) => { order = by; draw(); };
    win.scope.on(tree, 'click', (e) => choose(e.target.closest('.pick')?.dataset.log));
    win.scope.on(tree, 'keydown', (e) => { const ids = Object.keys(LOGS), to = { ArrowDown: ids.indexOf(log) + 1, ArrowUp: ids.indexOf(log) - 1, Home: 0, End: ids.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); choose(ids[to]); } });
    win.scope.on(grid, 'click', (e) => { const by = e.target.closest('[data-sort]')?.dataset.sort; if (by) sort(by === 'Date' || by === 'Time' ? (order === 'newest' ? 'oldest' : 'newest') : by); });
    win.scope.on(grid, 'pointerdown', (e) => { const r = e.target.closest('[role=option]'); if (r) mark(+r.dataset.i); });
    win.scope.on(grid, 'dblclick', (e) => { if (e.target.closest('[role=option]')) open(); });
    win.scope.on(grid, 'keydown', (e) => { const to = { ArrowDown: pick + 1, ArrowUp: pick - 1, Home: 0, End: shown.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (shown[to]) mark(to); } else if (e.key === 'Enter') { e.preventDefault(); open(); } });
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Save Log File As...', icon: 'save', disabled: !shown.length, action: save }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Action', items: [{ label: '&Properties', bold: true, shortcut: 'Enter', disabled: !shown.length, action: open }, { sep: true }, { label: '&Clear all Events', disabled: !shown.length, action: clear }] },
      { label: '&View', items: [...(args.inside ? [] : [...Object.entries(LOGS).map(([id, name]) => ({ label: name, radio: id === log, action: () => choose(id) })), { sep: true }]),
        { label: '&All Records', radio: !filtered(), action: () => { filters[log] = everything(); draw(); } }, { label: 'Fi&lter...', radio: filtered(), action: filter }, { sep: true },
        { label: '&Newest First', radio: order === 'newest', action: () => sort('newest') }, { label: '&Oldest First', radio: order === 'oldest', action: () => sort('oldest') }, { sep: true },
        { label: '&Find...', shortcut: 'Ctrl+F', action: find }, { label: 'Find Ne&xt', shortcut: 'F3', action: next }, { sep: true }, { label: '&Refresh', shortcut: 'F5', action: draw }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    win.keys({ F5: draw, F3: next, 'Mod+F': find }); win.scope.add(events.on('change', draw));
    tree.hidden = !!args.inside; win.body.append(h('div', { class: 'info-main' }, tree, grid), status); draw();
  },
});

// ---- Device Manager ----
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** The devices the browser tells us about, by kind. */
export async function devices() {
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
      { label: '&Action', items: [{ label: '&Scan for hardware changes', action: scan }, { label: '&Add Hardware...', action: () => launch('hdwwiz') }, { sep: true }, { label: 'P&roperties', shortcut: 'Enter', disabled: !found(), action: properties }] },
      { label: '&View', items: [{ label: '&Expand all', action: () => { kinds.forEach(([n]) => opened.add(n)); draw(); } }, { label: '&Collapse all', action: () => { opened.clear(); at = ''; draw(); } }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    for (const t of ['online', 'offline', 'gamepadconnected', 'gamepaddisconnected']) win.scope.on(window, t, scan);
    win.keys({ F5: scan }); win.body.append(tree, h('div', { class: 'statusbar' }, h('span', null, 'Your browser reports these devices. Nothing is sent anywhere.'))); draw(); scan();
  },
});
