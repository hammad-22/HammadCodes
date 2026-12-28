// The small system programs: Volume Control, Disk Defragmenter, Disk Cleanup,
// System Information and About Windows.
import { register, launch, allApps } from '../core/registry.js';
import { h, formatBytes, formatDate, formatTime, download, reducedMotion } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { storage } from '../core/storage.js';
import { play, LINES, soundState } from '../core/sound.js';
import { TRASH } from '../core/vfs.js';
import { tabs } from '../core/tabs.js';
import { keepNewest, olderSize, points } from '../core/restore.js';
import { person } from '../content.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const helpMenu = (os, win, name, text) => ({ label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }, { sep: true }, { label: `&About ${name}`, action: () => os.dialogs.alert({ title: name, owner: win, text }) }] });

// ---- Volume Control ----
register({
  id: 'volume', name: 'Volume Control', icon: 'volume', category: 'Accessories', width: 506, height: 352, minWidth: 300, minHeight: 310, resizable: false, single: true, keywords: 'sound mixer balance mute loud music games',
  open(win, args, os) {
    const get = (id) => ({ v: 1, b: 0, m: false, ...settings.get('mixer')[id] }), put = (id, part) => settings.set('mixer', { ...settings.get('mixer'), [id]: { ...get(id), ...part } });
    const speaker = () => { const i = icon('volume', 12); i.setAttribute('aria-hidden', 'true'); return i; };
    const column = (name, read, write, sample, all = false) => {
      const vol = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': `${name} volume` }), bal = h('input', { type: 'range', min: -100, max: 100, step: 10, 'aria-label': `${name} balance` }), mute = h('input', { type: 'checkbox' });
      const sync = () => { const l = read(); vol.value = Math.round(l.v * 100); vol.setAttribute('aria-valuetext', `${vol.value}%`); bal.value = Math.round(l.b * 100); mute.checked = l.m; };
      vol.addEventListener('input', () => write({ v: vol.value / 100 })); if (sample) vol.addEventListener('change', () => play('ding'));
      bal.addEventListener('input', () => write({ b: bal.value / 100 })); bal.addEventListener('dblclick', () => write({ b: 0 })); if (sample) bal.addEventListener('change', () => play('ding'));
      mute.addEventListener('change', () => write({ m: mute.checked }));
      sync();
      return [h('section', null, h('h3', null, name), h('small', null, 'Balance:'), h('div', { class: 'mix-balance' }, speaker(), bal, speaker()), h('small', null, 'Volume:'), h('div', { class: 'up' }, vol), h('label', null, mute, all ? ' Mute all' : ' Mute')), sync];
    };
    const all = [
      column('Volume Control', () => ({ v: settings.get('volume'), b: settings.get('balance'), m: settings.get('muted') }), (p) => { if (p.b !== undefined) settings.set('balance', p.b); if (p.v !== undefined) settings.set('volume', p.v); if (p.m !== undefined) settings.set('muted', p.m); }, true, true),
      ...LINES.map(([id, name]) => column(name, () => get(id), (p) => put(id, p), id === 'events')),
    ];
    for (const k of ['volume', 'muted', 'balance', 'mixer']) win.scope.on(settings, k, () => all.forEach(([, sync]) => sync()));
    const reset = () => { settings.set('mixer', {}); settings.set('muted', false); settings.set('balance', 0); };
    const room = h('div', { class: 'mix' }, all.map(([el]) => el)), lines = () => LINES.forEach(([id], i) => { all[i + 1][0].hidden = settings.get('mixerHidden').includes(id); }); lines(); win.scope.on(settings, 'mixerHidden', lines);
    const properties = () => os.dialogs.modal({ title: 'Properties', owner: win, width: 320, build(w, done) {
      const boxes = LINES.map(([id, name]) => [id, h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked: !settings.get('mixerHidden').includes(id) }), ` ${name}`)]);
      w.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'Mixer device: Windows Audio'), h('fieldset', null, h('legend', null, 'Show the following volume controls:'), boxes.map(([, el]) => el))),
        h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => { settings.set('mixerHidden', boxes.filter(([, el]) => !el.firstChild.checked).map(([id]) => id)); done(true); } }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(false) }, 'Cancel')));
    } });
    win.setMenu(() => [{ label: '&Options', items: [{ label: 'P&roperties', action: properties }, { sep: true }, { label: '&Sounds and Audio Devices', action: () => launch('sounds') }, { label: '&Reset balance and lines', action: reset }, { sep: true }, { label: 'E&xit', action: () => win.close() }] }, helpMenu(os, win, 'Volume Control', 'Windows Sounds are the system events, Music is Media Player, and Games are the pinball tables. Double-click a balance slider to center it.')]);
    win.body.append(room, h('div', { class: 'statusbar' }, h('span', null, 'Windows Audio')));
  },
});

// ---- Disk Defragmenter ----
const COLORS = { bad: '#e02b1d', good: '#2f5fe0', fixed: '#3fae3a', free: '#ffffff' }, CELLS = 240;
/** A map of the disk: every file takes room by its size, and files changed since they were made come out in pieces. */
export function diskMap(files, cells = CELLS) {
  const total = files.reduce((t, f) => t + f.size, 0) || 1, map = Array(cells).fill('free'), used = Math.min(cells * 0.72, Math.max(files.length * 2, cells * 0.45));
  let at = 3, seed = files.length * 7919 + 1; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (const f of files) { const n = Math.max(1, Math.round((f.size / total) * used * 0.6 + (used * 0.4) / files.length)); for (let i = 0; i < n; i++) { if (at >= cells) at = map.indexOf('free'); if (at < 0) return map; if (map[at] === 'free') map[at] = f.system ? 'fixed' : f.moved ? 'bad' : 'good'; at += 1 + (f.moved && rnd() < 0.5 ? 1 + Math.floor(rnd() * 4) : 0); } }
  return map;
}
register({
  id: 'defrag', name: 'Disk Defragmenter', icon: 'defrag', category: 'System', width: 560, height: 420, minWidth: 310, minHeight: 360, single: true, keywords: 'defragment disk optimize blocks',
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope; let map = null, before = null, job = null, paused = false, tidied = false;
    const files = () => { const out = []; const walk = (id) => { for (const n of vfs.children(id)) { if (n.type === 'folder') walk(n.id); else out.push({ id: n.id, name: vfs.path(n.id), size: vfs.size(n.id), system: !!n.system, moved: !tidied && (n.modified !== n.created || out.length % 5 === 1) }); } }; walk('root'); walk(TRASH); return out; };
    const canvas = (label) => h('canvas', { class: 'frag', width: 720, height: 56, role: 'img', 'aria-label': label }), a = canvas('Disk usage before defragmentation: not analyzed'), b = canvas('Disk usage after defragmentation: not analyzed');
    const cell = h('td'), status = h('div', { class: 'statusbar', role: 'status' }, h('span', null, 'Ready'), h('span'));
    const draw = (c, m) => { const x = c.getContext('2d'), w = c.width / CELLS; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); m?.forEach((k, i) => { if (k !== 'free') { x.fillStyle = COLORS[k]; x.fillRect(i * w, 0, w, c.height); } }); };
    const say = (t, pct) => { status.firstChild.textContent = t; status.lastChild.textContent = pct === undefined ? '' : `${pct}%`; cell.textContent = t; };
    const broken = (m) => m.filter((k) => k === 'bad').length;
    const bAnalyze = btn('Analyze', () => analyze()), bGo = btn('Defragment', () => defragment()), bPause = btn('Pause', () => { paused = !paused; bPause.textContent = paused ? 'Resume' : 'Pause'; say(paused ? 'Paused' : 'Defragmenting...'); }, { disabled: true }), bStop = btn('Stop', () => stop('Stopped'), { disabled: true }), bReport = btn('View Report', () => report(), { disabled: true });
    const busy = (on) => { bAnalyze.disabled = bGo.disabled = on; bPause.disabled = bStop.disabled = !on; bReport.disabled = on || !map; };
    function stop(why) { job?.dispose(); job = null; paused = false; bPause.textContent = 'Pause'; if (why) say(why); busy(false); }
    /** Works a little at a time, so the picture moves and Stop always answers. */
    const run = (steps, step, done) => { job = s.child('defrag'); busy(true); let i = 0; const tick = () => { if (!paused) { const n = reducedMotion() ? steps : 1; for (let k = 0; k < n && i < steps; k++) step(i++); } if (i >= steps) { stop(); done(); } else job?.timeout(tick, 28); }; tick(); };
    function analyze(then) {
      const goal = diskMap(files()); map = Array(CELLS).fill('free'); draw(b, null); b.setAttribute('aria-label', 'Disk usage after defragmentation: not started');
      run(40, (i) => { const to = Math.ceil(((i + 1) / 40) * CELLS); for (let k = 0; k < to; k++) map[k] = goal[k]; draw(a, map); say('Analyzing...', Math.round(((i + 1) / 40) * 100)); }, () => {
        before = map.slice(); a.setAttribute('aria-label', `Disk usage before defragmentation: ${broken(map)} of ${CELLS} blocks are in pieces`); say('Analyzed'); bReport.disabled = false;
        if (then) then(); else dialogs.confirm({ title: 'Disk Defragmenter', owner: win, icon: 'info', text: `Analysis is complete for: (C:)\n\n${broken(map) ? 'You should defragment this volume.' : 'You do not need to defragment this volume.'}`, buttons: [{ label: '&View Report', value: 'r' }, ...(broken(map) ? [{ label: '&Defragment', value: 'd' }] : []), { label: '&Close', value: null }] }).then((r) => { if (win.closed) return; if (r === 'r') report(); if (r === 'd') defragment(); });
      });
    }
    function defragment() {
      if (!map || tidied) { analyze(defragment2); return; }
      defragment2();
    }
    function defragment2() {
      const work = map.slice(), bad = work.map((k, i) => (k === 'bad' ? i : -1)).filter((i) => i >= 0), steps = Math.max(12, bad.length);
      run(steps, (i) => {
        const from = bad[i];
        if (from !== undefined) { const gap = work.indexOf('free'); if (gap >= 0 && gap < from) { work[gap] = 'good'; work[from] = 'free'; } else work[from] = 'good'; }
        if (i === steps - 1) { const fixed = work.map((k, j) => (k === 'fixed' ? j : -1)).filter((j) => j >= 0), n = work.filter((k) => k === 'good').length; work.fill('free'); for (const j of fixed) work[j] = 'fixed'; for (let j = 0, left = n; left; j++) if (work[j] === 'free') { work[j] = 'good'; left--; } }
        draw(b, work); say('Defragmenting...', Math.round(((i + 1) / steps) * 100));
      }, () => { tidied = true; map = work; b.setAttribute('aria-label', 'Disk usage after defragmentation: every file is in one piece'); say('Defragmented'); play('notify'); dialogs.alert({ title: 'Disk Defragmenter', owner: win, text: 'Defragmentation is complete for: (C:)' }); });
    }
    function report() {
      const list = files(), big = [...list].sort((x, y) => y.size - x.size).slice(0, 6), pct = before ? Math.round((broken(map) / Math.max(1, map.filter((k) => k !== 'free').length)) * 100) : 0;
      dialogs.alert({ title: 'Analysis Report', owner: win, text: `Volume (C:)\n    Files: ${list.length}\n    Space used: ${formatBytes(list.reduce((t, f) => t + f.size, 0))}\n    Blocks in pieces: ${pct}%\n\nLargest files\n${big.map((f) => `    ${formatBytes(f.size)}  ${f.name}`).join('\n')}` });
    }
    s.on(vfs, 'change', () => { tidied = false; if (!job) { map = null; bReport.disabled = true; draw(a, null); draw(b, null); say('Ready'); } });
    win.setMenu(() => [{ label: '&Action', items: [{ label: '&Analyze', disabled: !!job, action: () => analyze() }, { label: '&Defragment', disabled: !!job, action: () => defragment() }, { sep: true }, { label: 'E&xit', action: () => win.close() }] }, helpMenu(os, win, 'Disk Defragmenter', 'The picture is drawn from the files on this desktop. Your files are never moved or changed.')]);
    const used = () => vfs.size('root') + vfs.size(TRASH);
    win.body.append(h('div', { class: 'tool-pad' }, h('div', { class: 'vol-list' }, h('table', null, h('thead', null, h('tr', null, ['Volume', 'Session Status', 'File System', 'Used'].map((t) => h('th', null, t)))), h('tbody', null, h('tr', null, h('td', null, icon('drive', 16), '(C:)'), cell, h('td', null, 'Browser storage'), h('td', null, formatBytes(used())))))),
      h('p', null, 'Estimated disk usage before defragmentation:'), a, h('p', null, 'Estimated disk usage after defragmentation:'), b,
      h('div', { class: 'button-row', style: { padding: 0, justifyContent: 'flex-start' } }, bAnalyze, bGo, bPause, bStop, bReport), h('div', { class: 'frag-key' }, [['bad', 'Fragmented files'], ['good', 'Contiguous files'], ['fixed', 'Unmovable files'], ['free', 'Free space']].map(([k, t]) => h('span', { style: { '--c': COLORS[k] } }, t)))), status);
    draw(a, null); draw(b, null); say('Ready');
  },
});

// ---- Disk Cleanup ----
register({
  id: 'cleanup', name: 'Disk Cleanup', icon: 'cleanup', category: 'System', width: 390, height: 480, minWidth: 300, minHeight: 380, resizable: false, single: true, keywords: 'free space delete temporary recycle',
  open(win, args, os) {
    const { vfs, dialogs } = os; win.setTitle('Disk Cleanup for (C:)');
    const bytes = (v) => new TextEncoder().encode(JSON.stringify(v)).length;
    const listed = (k) => (settings.get(k).length ? bytes(settings.get(k)) : 0);
    const ITEMS = [
      { name: 'Recycle Bin', icon: 'recycle', on: true, size: () => vfs.size(TRASH), view: () => launch('explorer', { folder: TRASH }), text: 'The Recycle Bin holds files you have deleted. They are not permanently removed until you empty it.', clean: () => vfs.emptyTrash() },
      { name: 'Internet Explorer history', icon: 'browser', on: false, size: () => listed('webHistory'), text: 'The list of pages you opened in Internet Explorer here, which the History bar shows. Your favorites stay.', clean: () => settings.set('webHistory', []) },
      { name: 'Recently used programs', icon: 'run', on: true, size: () => listed('recentApps') + (Object.keys(settings.get('appUse')).length ? bytes(settings.get('appUse')) : 0), text: 'The list of programs you opened, which the Start menu shows, and how often you used each. Clearing it removes no programs.', clean: () => { settings.set('recentApps', []); settings.set('appUse', {}); } },
      { name: 'Recent documents', icon: 'documents', on: true, size: () => listed('recentDocs'), text: 'The list of files you opened, which My Recent Documents shows. The files themselves stay.', clean: () => settings.set('recentDocs', []) },
      { name: 'Your desktop background picture', icon: 'image', on: false, size: () => (os.wallpaper.hasCustom() && settings.get('wallpaper') !== 'custom' ? os.wallpaper.customData().length : 0), text: 'A picture of yours that was once the background and is not in use now.', clean: () => os.wallpaper.forget() },
    ];
    let at = 0; const view = btn('View Files', () => ITEMS[at].view()); const about = h('p'), total = h('strong'), ok = btn('OK', () => clean(), { 'data-autofocus': '' });
    const rows = ITEMS.map((it, i) => { const c = h('input', { type: 'checkbox', checked: it.on }), out = h('output'); c.addEventListener('change', sum); c.addEventListener('focus', () => { at = i; about.textContent = it.text; view.hidden = !it.view; }); return { it, c, out, el: h('label', null, c, icon(it.icon, 16), h('span', null, it.name), out) }; });
    function sum() { let t = 0; for (const r of rows) { const n = r.it.size(); r.out.textContent = formatBytes(n); if (r.c.checked) t += n; } total.textContent = formatBytes(t); ok.disabled = !t; }
    async function clean() {
      const todo = rows.filter((r) => r.c.checked && r.it.size());
      if (!todo.length || !(await dialogs.confirm({ title: 'Disk Cleanup', owner: win, icon: 'question', text: 'Are you sure you want to delete these files?', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) || win.closed) return;
      try { for (const r of todo) r.it.clean(); } catch (err) { await dialogs.error(err.message, 'Disk Cleanup', win); sum(); return; }
      play('recycle'); os.announce('Disk Cleanup is finished.'); win.close();
    }
    win.scope.on(vfs, 'change', sum); for (const k of ['webHistory', 'recentApps', 'recentDocs']) win.scope.add(settings.on(k, sum));
    about.textContent = ITEMS[0].text;
    const count = h('p', { role: 'status' }), older = btn('Clean up...', async () => {
      if (!(await dialogs.confirm({ title: 'Disk Cleanup', owner: win, icon: 'question', text: 'Are you sure you want to delete all but the most recent restore point?', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) || win.closed) return;
      const n = keepNewest(); play('recycle'); say(); os.announce(`${n} restore point${n === 1 ? ' was' : 's were'} deleted.`);
    });
    const say = () => { const n = points().length; older.disabled = n < 2; count.textContent = n < 2 ? (n ? 'There is one restore point, and it stays.' : 'There are no restore points.') : `${n} restore points. The older ones use ${formatBytes(olderSize())}.`; };
    const more = (title, ic, text, ...kids) => h('fieldset', { class: 'clean-more' }, h('legend', null, title), icon(ic, 32), h('div', null, h('p', null, text), kids));
    const t = tabs([{ id: 'clean', label: 'Disk Cleanup', build: () => h('div', { class: 'tool-pad' }, h('p', null, 'You can use Disk Cleanup to free up disk space on (C:).'), h('span', null, 'Files to delete:'), h('div', { class: 'clean-list', role: 'group', 'aria-label': 'Files to delete' }, rows.map((r) => r.el)), h('p', null, 'Total amount of disk space you gain: ', total), h('fieldset', null, h('legend', null, 'Description'), about, h('div', { class: 'clean-view' }, view))) },
    { id: 'more', label: 'More Options', build: () => { say(); return h('div', { class: 'tool-pad' }, more('Windows components', 'logo', 'You can free more disk space by turning off the parts of Windows you do not use.', btn('Clean up...', () => launch('components'))), more('Installed programs', 'addremove', 'You can free more disk space by removing programs that you do not use.', btn('Clean up...', () => launch('programs'))), more('System Restore', 'restore', 'You can free more disk space by removing all but the most recent restore point.', count, older)); } }], { label: 'Disk Cleanup' });
    win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, ok, btn('Cancel', () => win.close())));
    win.keys({ Escape: () => { win.close(); } });
    sum();
  },
});

// ---- System Information ----
register({
  id: 'msinfo', name: 'System Information', icon: 'info', category: 'System', width: 620, height: 420, minWidth: 310, minHeight: 280, single: true, keywords: 'msinfo hardware browser display storage',
  open(win, args, os) {
    const { vfs } = os, yes = (v) => (v ? 'Yes' : 'No'), any = (q) => matchMedia(q).matches;
    const count = () => { let f = 0, d = 0; const walk = (id) => vfs.children(id).forEach((n) => { if (n.type === 'folder') { d++; walk(n.id); } else f++; }); walk('root'); return [f, d]; };
    const PAGES = {
      'System Summary': () => [['OS Name', 'Microsoft Windows XP (a tribute that runs in your browser)'], ['Registered to', person.name], ['System Type', navigator.platform || 'Unknown'], ['Browser', navigator.userAgent], ['Processor', navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} logical processors` : 'Not shared by this browser'], ['Memory', navigator.deviceMemory ? `About ${navigator.deviceMemory} GB` : 'Not shared by this browser'], ['Locale', navigator.language], ['Time Zone', Intl.DateTimeFormat().resolvedOptions().timeZone], ['Up Time', formatTime(performance.now() / 1000)]],
      Display: () => [['Screen', `${screen.width} x ${screen.height} pixels`], ['Desktop area', `${innerWidth} x ${innerHeight} pixels`], ['Pixel density', `${Math.round(devicePixelRatio * 100) / 100}x`], ['Color depth', `${screen.colorDepth} bits per pixel`], ['Reduced motion', yes(any('(prefers-reduced-motion: reduce)'))]],
      Input: () => [['Mouse or trackpad', yes(any('(any-pointer: fine)'))], ['Touch', navigator.maxTouchPoints ? `${navigator.maxTouchPoints} touch points` : 'No'], ['Game pads', String([...(navigator.getGamepads?.() || [])].filter(Boolean).length)]],
      'Sound Device': () => { const st = soundState(); return [['Sound available', yes(st.available)], ['State', { none: 'Not started', running: 'Running', suspended: 'Waiting for a click' }[st.state] || st.state], ['Open channels', String(st.channels)], ['Volume', settings.get('muted') ? 'Muted' : `${Math.round(settings.get('volume') * 100)}%`]]; },
      Storage: () => { const [f, d] = count(); return [['Drive', '(C:) Local Disk'], ['Kept in this browser', storage.available ? 'Yes' : 'No, until the page closes'], ['Files', String(f)], ['Folders', String(d)], ['Used', formatBytes(vfs.size('root'))], ['Recycle Bin', formatBytes(vfs.size(TRASH))]]; },
      Network: () => [['Connection', navigator.onLine === false ? 'Offline' : 'Online'], ['Address', location.protocol === 'file:' ? 'Opened from a file' : location.host]],
      'Running Tasks': () => os.wm.windows.map((w) => [w.title, w.minimized ? 'Minimized' : 'Running']),
      'Program Groups': () => allApps().filter((a) => a.category).map((a) => [a.name, a.category]),
    };
    let at = 'System Summary';
    const list = h('div', { class: 'pick-list scroll', role: 'listbox', tabIndex: 0, 'aria-label': 'Categories', 'data-autofocus': '' }), out = h('div', { class: 'scroll', tabIndex: 0, role: 'region', 'aria-label': 'Details' });
    const table = (name) => h('table', null, h('thead', null, h('tr', null, h('th', null, 'Item'), h('th', null, 'Value'))), h('tbody', null, PAGES[name]().map(([k, v]) => h('tr', null, h('td', null, k), h('td', null, v)))));
    const draw = () => { list.replaceChildren(...Object.keys(PAGES).map((k) => h('div', { class: 'pick', role: 'option', id: `${win.id}-${k.replace(/\s/g, '')}`, 'aria-selected': String(k === at), onclick: () => { at = k; draw(); } }, k))); list.setAttribute('aria-activedescendant', `${win.id}-${at.replace(/\s/g, '')}`); out.replaceChildren(table(at)); out.scrollTop = 0; };
    win.scope.on(list, 'keydown', (e) => { const k = Object.keys(PAGES), i = k.indexOf(at), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: k.length - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); if (k[to]) { at = k[to]; draw(); } });
    const text = () => `System Information report: ${formatDate(Date.now())}\n\n${Object.keys(PAGES).map((k) => `[${k}]\n${PAGES[k]().map(([x, y]) => `${x}\t${y}`).join('\n')}`).join('\n\n')}\n`;
    win.setMenu(() => [{ label: '&File', items: [{ label: '&Export...', action: () => download('System Information.txt', new Blob([text()], { type: 'text/plain' })) }, { label: '&Print...', icon: 'print', shortcut: 'Ctrl+P', action: () => os.printText('System Information', text()) }, { sep: true }, { label: 'E&xit', action: () => win.close() }] }, { label: '&View', items: [{ label: '&Refresh', shortcut: 'F5', action: draw }] }, { label: '&Tools', items: [{ label: '&DirectX Diagnostic Tool', icon: 'dxdiag', action: () => launch('dxdiag') }, { label: 'System &Restore', icon: 'restore', action: () => launch('restore') }] }, helpMenu(os, win, 'System Information', 'Everything here is read from your own browser and stays in it. Nothing is sent anywhere.')]);
    win.keys({ F5: draw, 'Mod+P': () => os.printText('System Information', text()) });
    win.body.append(h('div', { class: 'info-main' }, list, out));
    draw();
  },
});

// ---- About Windows ----
register({
  id: 'winver', name: 'About Windows', icon: 'logo', width: 410, height: 0, resizable: false, single: true, keywords: 'winver version',
  open(win, args, os) {
    win.body.append(h('div', { class: 'winver-head' }, h('div', { class: 'brand' }, icon('logo', 56), h('strong', null, 'Windows', h('em', null, 'xp')))),
      h('div', { class: 'tool-pad winver' }, h('p', null, 'Microsoft \u00ae Windows'), h('p', null, 'Version 5.1 (Hammad Shahid edition)'), h('p', null, 'A portfolio in the style of Windows XP. The programs, icons, sounds and games were made for this site. Windows and its logo belong to Microsoft, which has no part in this site.'), h('hr'), h('p', null, `This product is registered to:\n    ${person.name}`), h('hr'), h('p', null, `Files on this desktop use: ${formatBytes(os.vfs.size('root'))}`)),
      h('div', { class: 'button-row' }, btn('OK', () => win.close(), { 'data-autofocus': '' })));
    win.keys({ Escape: () => { win.close(); } });
  },
});
