// System Information: what this browser tells a page about the computer it runs on, filed as XP filed it.
import { launch, allApps, getApp } from '../core/registry.js';
import { h, formatBytes, formatDate, formatTime, download } from '../core/util.js';
import { settings } from '../core/settings.js';
import { storage } from '../core/storage.js';
import { soundState } from '../core/sound.js';
import { services, SERVICES } from '../core/services.js';
import { allVars } from '../core/environment.js';
import { TRASH } from '../core/vfs.js';
import { person } from '../content.js';

const TREE = { '': ['Components', 'Software Environment', 'Internet Settings'], Components: ['Display', 'Input', 'Sound Device', 'Storage', 'Network'], 'Software Environment': ['Environment Variables', 'Running Tasks', 'Program Groups', 'Startup Programs', 'Services'] };
const ROOT = 'System Summary';
const kidsOf = (name) => TREE[name === ROOT ? '' : name] || [];
const parentOf = (name) => (name === ROOT ? null : TREE[''].find((p) => kidsOf(p).includes(name)) || ROOT);
const ORDER = [ROOT, ...TREE[''].flatMap((n) => [n, ...kidsOf(n)])];

export const app = {
  open(win, args, os) {
    const { vfs } = os, yes = (v) => (v ? 'Yes' : 'No'), any = (q) => matchMedia(q).matches;
    const count = () => { let f = 0, d = 0; const walk = (id) => vfs.children(id).forEach((n) => { if (n.type === 'folder') { d++; walk(n.id); } else f++; }); walk('root'); return [f, d]; };
    const PAGES = {
      [ROOT]: () => [['OS Name', 'Microsoft Windows XP (a tribute that runs in your browser)'], ['System Name', settings.get('computerName')], ['Registered to', person.name], ['System Type', navigator.platform || 'Unknown'], ['Browser', navigator.userAgent], ['Processor', navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} logical processors` : 'Not shared by this browser'], ['Memory', navigator.deviceMemory ? `About ${navigator.deviceMemory} GB` : 'Not shared by this browser'], ['Locale', navigator.language], ['Time Zone', Intl.DateTimeFormat().resolvedOptions().timeZone], ['Up Time', formatTime(performance.now() / 1000)]],
      Display: () => [['Screen', `${screen.width} x ${screen.height} pixels`], ['Desktop area', `${innerWidth} x ${innerHeight} pixels`], ['Pixel density', `${Math.round(devicePixelRatio * 100) / 100}x`], ['Color depth', `${screen.colorDepth} bits per pixel`], ['Reduced motion', yes(any('(prefers-reduced-motion: reduce)'))]],
      Input: () => [['Mouse or trackpad', yes(any('(any-pointer: fine)'))], ['Touch', navigator.maxTouchPoints ? `${navigator.maxTouchPoints} touch points` : 'No'], ['Game pads', String([...(navigator.getGamepads?.() || [])].filter(Boolean).length)]],
      'Sound Device': () => { const st = soundState(); return [['Sound available', yes(st.available)], ['State', { none: 'Not started', running: 'Running', suspended: 'Waiting for a click' }[st.state] || st.state], ['Open channels', String(st.channels)], ['Volume', settings.get('muted') ? 'Muted' : `${Math.round(settings.get('volume') * 100)}%`]]; },
      Storage: () => { const [f, d] = count(); return [['Drive', '(C:) Local Disk'], ['Kept in this browser', storage.available ? 'Yes' : 'No, until the page closes'], ['Files', String(f)], ['Folders', String(d)], ['Used', formatBytes(vfs.size('root'))], ['Recycle Bin', formatBytes(vfs.size(TRASH))]]; },
      Network: () => [['Connection', navigator.onLine === false ? 'Offline' : 'Online'], ['Address', location.protocol === 'file:' ? 'Opened from a file' : location.host]],
      'Environment Variables': () => Object.entries(allVars(vfs)),
      'Running Tasks': () => os.wm.windows.map((w) => [w.title, w.minimized ? 'Minimized' : 'Running']),
      'Program Groups': () => allApps().filter((a) => a.category).map((a) => [a.name, a.category]),
      'Startup Programs': () => { const l = [...settings.get('autoTools').map((id) => [getApp(id)?.name || id, 'Utility Manager']), ...vfs.children('startup').filter((n) => n.type === 'file').map((n) => [n.name, 'Startup folder'])]; return l.length ? l : [['No program opens by itself', '']]; },
      Services: () => SERVICES.map((x) => [x.name, services.running(x.id) ? 'Running' : 'Stopped']),
      'Internet Settings': () => [['Home page', settings.get('webHome')], ['Pop-ups blocked', yes(settings.get('webPopups'))], ['Pages in history', String(settings.get('webHistory').length)]],
    };
    const rowsOf = (name) => PAGES[name]?.() || [];
    let at = ROOT, hit = -1, rows = []; const opened = new Set([ROOT]);
    const tree = h('div', { class: 'folder-tree', role: 'tree', tabIndex: 0, 'aria-label': 'Categories', 'data-autofocus': '' }), out = h('div', { class: 'scroll', tabIndex: 0, role: 'region', 'aria-label': 'Details' });
    function drawTree() {
      rows = []; const add = (name, level) => {
        const kids = kidsOf(name), wide = opened.has(name);
        rows.push({ name, kids, wide, el: h('div', { class: 'tree-row', role: 'treeitem', id: `si${win.id}-${rows.length}`, 'aria-level': level, 'aria-selected': String(name === at), 'aria-expanded': kids.length ? String(wide) : null, style: { paddingLeft: `${(level - 1) * 17 + 3}px` }, dataset: { name } }, h('span', { class: `twist${kids.length ? '' : ' none'}`, 'aria-hidden': 'true' }, kids.length ? (wide ? '−' : '+') : ''), h('span', null, name)) });
        if (wide) for (const k of kids) add(k, level + 1);
      };
      add(ROOT, 1); tree.replaceChildren(...rows.map((r) => r.el));
      const on = rows.find((r) => r.name === at).el; tree.setAttribute('aria-activedescendant', on.id); on.scrollIntoView({ block: 'nearest' });
    }
    const draw = () => {
      drawTree(); const list = rowsOf(at);
      out.replaceChildren(list.length ? h('table', null, h('thead', null, h('tr', null, h('th', null, 'Item'), h('th', null, 'Value'))), h('tbody', null, list.map(([k, v], i) => h('tr', { class: i === hit ? 'found' : null }, h('td', null, k), h('td', null, v))))) : h('p', { class: 'empty-note' }, 'Open this category on the left to see what is in it.'));
      out.scrollTop = 0; out.querySelector('.found')?.scrollIntoView({ block: 'nearest' });
    };
    const go = (name) => { at = name; hit = -1; draw(); };
    const flip = (name, open = !opened.has(name)) => { if (open) opened.add(name); else { opened.delete(name); for (let p = parentOf(at); p; p = parentOf(p)) if (p === name) { at = name; hit = -1; break; } } draw(); };
    const scope = win.scope;
    scope.on(tree, 'click', (e) => { const r = e.target.closest('.tree-row'); if (!r) return; if (e.target.closest('.twist:not(.none)')) flip(r.dataset.name); else if (r.dataset.name !== at) go(r.dataset.name); });
    scope.on(tree, 'dblclick', (e) => { const el = document.elementFromPoint(e.clientX, e.clientY), r = el?.closest('.twist:not(.none)') ? null : rows.find((x) => x.el === el?.closest('.tree-row')); if (r?.kids.length) flip(r.name); });
    scope.on(tree, 'keydown', (e) => {
      const i = rows.findIndex((r) => r.name === at), r = rows[i], to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); if (rows[to]) go(rows[to].name); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (r.kids.length && !r.wide) flip(at, true); else if (r.kids.length) go(r.kids[0]); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (r.wide && r.kids.length) flip(at, false); else if (parentOf(at)) go(parentOf(at)); }
    });

    // ---- the Find bar ----
    const what = h('input', { class: 'field', id: `si-find-${win.id}`, autocomplete: 'off', spellcheck: false }), only = h('input', { type: 'checkbox' }), names = h('input', { type: 'checkbox' });
    const find = h('button', { type: 'submit', class: 'btn' }, 'Find'), bar = h('form', { class: 'si-find', role: 'search', 'aria-label': 'Find in System Information', onsubmit: (e) => { e.preventDefault(); next(); } },
      h('div', null, h('label', { for: what.id }, 'Find what: '), what, find, h('button', { type: 'button', class: 'btn', onclick: () => showBar(false) }, 'Close Find')),
      h('div', null, h('label', { class: 'check-row' }, only, ' Search selected category only'), h('label', { class: 'check-row' }, names, ' Search category names only')));
    let from = null; const fresh = () => { from = null; find.textContent = 'Find'; }; what.addEventListener('input', fresh);
    only.addEventListener('change', () => { if (only.checked) names.checked = false; fresh(); }); names.addEventListener('change', () => { if (names.checked) only.checked = false; fresh(); });
    /** Goes to the next category name or line that has the words, and says so when there are no more. */
    function next() {
      const q = what.value.trim().toLowerCase(); if (!q) { what.focus(); return; }
      const has = (s) => String(s).toLowerCase().includes(q), all = (only.checked ? [at] : ORDER).flatMap((n) => [...(only.checked ? [] : [[n, -1, n]]), ...(names.checked ? [] : rowsOf(n).map(([k, v], i) => [n, i, `${k}\n${v}`]))]);
      const start = from ? all.findIndex(([n, i]) => n === from[0] && i === from[1]) : -1, got = all.slice(start + 1).find(([, , t]) => has(t));
      if (!got) { const more = !!from; fresh(); os.dialogs.alert({ title: 'System Information', owner: win, icon: 'info', text: more ? 'There are no more matches.' : `"${what.value.trim()}" was not found.` }); return; }
      from = got; find.textContent = 'Find Next'; [at, hit] = got; for (let p = parentOf(at); p; p = parentOf(p)) opened.add(p); draw(); os.announce(hit < 0 ? at : `${at}: ${rowsOf(at)[hit].join(', ')}`);
    }
    function showBar(on) { bar.hidden = !on; if (on) { what.focus(); what.select(); } else tree.focus(); }

    const text = () => `System Information report: ${formatDate(Date.now())}\n\n${ORDER.filter((k) => PAGES[k]).map((k) => `[${k}]\n${rowsOf(k).map(([x, y]) => `${x}\t${y}`).join('\n')}`).join('\n\n')}\n`;
    const print = () => os.printText('System Information', text());
    const copy = () => { const own = String(getSelection()), t = own && out.contains(getSelection().anchorNode) ? own : rowsOf(at).map((r) => r.join('\t')).join('\n'); navigator.clipboard?.writeText(t).then(() => os.announce('Copied.'), () => os.dialogs.error('Your browser did not allow copying.', 'System Information', win)); };
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Export...', action: () => download('System Information.txt', new Blob([text()], { type: 'text/plain' })) }, { label: '&Print...', icon: 'print', shortcut: 'Ctrl+P', action: print }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Copy', icon: 'copy', action: copy }, { label: 'Select &All', action: () => { getSelection().selectAllChildren(out); } }, { sep: true }, { label: '&Find...', shortcut: 'Ctrl+F', action: () => showBar(true) }] },
      { label: '&View', items: [{ label: '&Find bar', checked: !bar.hidden, action: () => showBar(bar.hidden) }, { sep: true }, { label: '&Refresh', shortcut: 'F5', action: draw }] },
      { label: '&Tools', items: [{ label: '&File Signature Verification Utility', icon: 'sigverif', action: () => launch('sigverif') }, { label: '&DirectX Diagnostic Tool', icon: 'dxdiag', action: () => launch('dxdiag') }, { label: '&Network Connections', icon: 'network', action: () => launch('netconn') }, { label: 'System &Restore', icon: 'restore', action: () => launch('restore') }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }, { sep: true }, { label: '&About System Information', action: () => os.dialogs.alert({ title: 'System Information', owner: win, icon: 'info', text: 'Everything here is read from your own browser and stays in it. Nothing is sent anywhere.' }) }] },
    ]);
    win.keys({ F5: draw, 'Mod+P': print, 'Mod+F': () => showBar(true) });
    win.body.append(h('div', { class: 'info-main' }, tree, out), bar); draw();
  },
};
