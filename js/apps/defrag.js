// Disk Defragmenter: a picture of the disk drawn from the files here, and a report about it.
import { launch } from '../core/registry.js';
import { h, formatBytes, reducedMotion } from '../core/util.js';
import { icon } from '../core/icons.js';
import { play } from '../core/sound.js';
import { TRASH } from '../core/vfs.js';
import { ROOM } from '../shell/properties.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const helpMenu = (os, win, name, text) => ({ label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }, { sep: true }, { label: `&About ${name}`, action: () => os.dialogs.alert({ title: name, owner: win, text }) }] });

const COLORS = { bad: '#e02b1d', good: '#2f5fe0', fixed: '#3fae3a', free: '#ffffff' }, CELLS = 240;
/** A map of the disk: every file takes room by its size, and files changed since they were made come out in pieces. Notes on each file how many pieces it is in. */
export function diskMap(files, cells = CELLS) {
  const total = files.reduce((t, f) => t + f.size, 0) || 1, map = Array(cells).fill('free'), used = Math.min(cells * 0.72, Math.max(files.length * 2, cells * 0.45));
  let at = 3, seed = files.length * 7919 + 1; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (const f of files) {
    const n = Math.max(f.moved && !f.system ? 2 : 1, Math.round((f.size / total) * used * 0.6 + (used * 0.4) / files.length)), mine = [];
    for (let i = 0; i < n; i++) { if (at >= cells) at = map.indexOf('free'); if (at < 0) break; if (map[at] === 'free') { map[at] = 'good'; mine.push(at); } at += 1 + (f.moved && !f.system && rnd() < 0.5 ? 1 + Math.floor(rnd() * 4) : 0); }
    f.pieces = Math.max(1, mine.filter((c, i) => c !== mine[i - 1] + 1).length);
    for (const c of mine) map[c] = f.system ? 'fixed' : f.pieces > 1 ? 'bad' : 'good';
    if (at < 0) break;
  }
  return map;
}
const pct = (a, b) => `${Math.round((a / Math.max(1, b)) * 100)} %`, runs = (m, kind) => m.filter((k, i) => k === kind && m[i - 1] !== kind).length;
/** What the report says about the volume, as titled lines. */
export function volumeFacts(files, map, room) {
  const used = files.reduce((t, f) => t + f.size, 0), free = Math.max(0, room - used), bad = files.filter((f) => f.pieces > 1), extra = files.reduce((t, f) => t + (f.pieces || 1) - 1, 0), holes = runs(map, 'free');
  const inFiles = Math.round((map.filter((k) => k === 'bad').length / Math.max(1, map.filter((k) => k !== 'free').length)) * 100), inFree = Math.round(((holes - 1) / Math.max(1, map.filter((k) => k === 'free').length)) * 100);
  return [
    ['Volume (C:)', [['Volume size', formatBytes(room)], ['Used space', formatBytes(used)], ['Free space', formatBytes(free)], ['Percent free space', pct(free, room)]]],
    ['Volume fragmentation', [['Total fragmentation', `${Math.round((inFiles + inFree) / 2)} %`], ['File fragmentation', `${inFiles} %`], ['Free space fragmentation', `${inFree} %`]]],
    ['File fragmentation', [['Total files', files.length], ['Average file size', formatBytes(used / Math.max(1, files.length))], ['Total fragmented files', bad.length], ['Total excess fragments', extra], ['Average fragments per file', (1 + extra / Math.max(1, files.length)).toFixed(2)]]],
  ];
}
export const app = {
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope; let map = null, seen = [], job = null, paused = false, tidied = false;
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
      seen = files(); const goal = diskMap(seen); map = Array(CELLS).fill('free'); draw(b, null); b.setAttribute('aria-label', 'Disk usage after defragmentation: not started');
      run(40, (i) => { const to = Math.ceil(((i + 1) / 40) * CELLS); for (let k = 0; k < to; k++) map[k] = goal[k]; draw(a, map); say('Analyzing...', Math.round(((i + 1) / 40) * 100)); }, () => {
        a.setAttribute('aria-label', `Disk usage before defragmentation: ${broken(map)} of ${CELLS} blocks are in pieces`); say('Analyzed'); bReport.disabled = false;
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
      }, () => { tidied = true; map = work; for (const f of seen) f.pieces = 1; b.setAttribute('aria-label', 'Disk usage after defragmentation: every file is in one piece'); say('Defragmented'); play('notify'); dialogs.confirm({ title: 'Disk Defragmenter', owner: win, icon: 'info', text: 'Defragmentation is complete for: (C:)', buttons: [{ label: '&View Report', value: true }, { label: '&Close', value: false }] }).then((r) => { if (r && !win.closed) report(true); }); });
    }
    /** The report, as in XP: the figures, the files in the most pieces, and Print and Save As. */
    function report(after = tidied) {
      const facts = volumeFacts(seen, map, ROOM), list = seen.filter((f) => f.pieces > 1).sort((x, y) => y.pieces - x.pieces || y.size - x.size).slice(0, 30), title = after ? 'Defragmentation Report' : 'Analysis Report', broke = !after && broken(map) > 0;
      const head = after ? 'Files that did not defragment:' : 'Most fragmented files:', info = facts.map(([t, rows]) => `${t}\n${rows.map(([k, v]) => `    ${k.padEnd(27)}= ${v}`).join('\n')}`).join('\n\n');
      const text = () => `${info}\n\n${head}\n${['Fragments', 'File Size', 'File'].map((t, i) => (i < 2 ? t.padEnd(12) : t)).join('')}\n${list.map((f) => `${String(f.pieces).padEnd(12)}${formatBytes(f.size).padEnd(12)}${f.name}`).join('\n') || 'None'}\n`;
      dialogs.modal({ title, owner: win, width: 480, height: 440, resizable: true, className: 'frag-report', build(w, done) {
        const save = async () => { const to = await dialogs.file({ mode: 'save', owner: w, name: 'VolumeC', folder: 'documents', filters: [{ label: 'Text Documents (*.txt)', exts: ['txt'] }], defaultExt: 'txt' }); if (!to || w.closed) return; try { vfs.write(to.parent, to.name, text()); } catch (err) { dialogs.error(err.message, title, w); } };
        w.body.append(h('div', { class: 'tool-pad' }, h('p', null, after ? 'Defragmentation is complete for: (C:)' : `Analysis is complete for: (C:)\n${broke ? 'You should defragment this volume.' : 'You do not need to defragment this volume.'}`),
          h('label', { for: `vi-${w.id}` }, 'Volume information:'), h('textarea', { class: 'field frag-info', id: `vi-${w.id}`, readOnly: true, value: info }), h('p', { id: `ff-${w.id}` }, head),
          h('div', { class: 'vol-list frag-files', tabIndex: 0, role: 'group', 'aria-labelledby': `ff-${w.id}` }, h('table', null, h('thead', null, h('tr', null, ['Fragments', 'File Size', 'File'].map((t) => h('th', null, t)))), h('tbody', null, list.length ? list.map((f) => h('tr', null, h('td', null, f.pieces), h('td', null, formatBytes(f.size)), h('td', null, f.name))) : h('tr', null, h('td', { colSpan: 3 }, 'None')))))),
        h('div', { class: 'button-row' }, btn('Print...', () => os.printText(title, text())), btn('Save As...', save), broke ? btn('Defragment', () => { done(null); defragment(); }) : null, btn('Close', () => done(null), { 'data-autofocus': '' })));
      } });
    }
    s.on(vfs, 'change', () => { tidied = false; if (!job) { map = null; bReport.disabled = true; draw(a, null); draw(b, null); say('Ready'); } });
    win.setMenu(() => [{ label: '&Action', items: [{ label: '&Analyze', disabled: !!job, action: () => analyze() }, { label: '&Defragment', disabled: !!job, action: () => defragment() }, { sep: true }, { label: 'View &Report', disabled: !!job || !map, action: () => report() }, { sep: true }, { label: 'E&xit', action: () => win.close() }] }, helpMenu(os, win, 'Disk Defragmenter', 'The picture is drawn from the files on this desktop. Your files are never moved or changed.')]);
    const used = () => Math.min(ROOM, vfs.size('root') + vfs.size(TRASH));
    win.body.append(h('div', { class: 'tool-pad' }, h('div', { class: 'vol-list' }, h('table', null, h('thead', null, h('tr', null, ['Volume', 'Session Status', 'File System', 'Capacity', 'Free Space', '% Free Space'].map((t) => h('th', null, t)))), h('tbody', null, h('tr', null, h('td', null, icon('drive', 16), '(C:)'), cell, h('td', null, 'Browser storage'), h('td', null, formatBytes(ROOM)), h('td', null, formatBytes(ROOM - used())), h('td', null, pct(ROOM - used(), ROOM)))))),
      h('p', null, 'Estimated disk usage before defragmentation:'), a, h('p', null, 'Estimated disk usage after defragmentation:'), b,
      h('div', { class: 'button-row', style: { padding: 0, justifyContent: 'flex-start' } }, bAnalyze, bGo, bPause, bStop, bReport), h('div', { class: 'frag-key' }, [['bad', 'Fragmented files'], ['good', 'Contiguous files'], ['fixed', 'Unmovable files'], ['free', 'Free space']].map(([k, t]) => h('span', { style: { '--c': COLORS[k] } }, t)))), status);
    draw(a, null); draw(b, null); say('Ready');
  },
};
