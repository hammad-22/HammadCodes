// Search, in the manner of the Search Companion: pick what to look for, then narrow it down.
import { register, launch, allApps, iconFor, kindOf } from '../core/registry.js';
import { h, svg, formatBytes, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { pictureSrc } from '../core/pictures.js';
import { TRASH, ROOT, extOf } from '../core/vfs.js';

// Shutter, a small camera who helps with searches. Drawn for this site.
const FRIEND = '<svg viewBox="0 0 86 76" aria-hidden="true"><ellipse cx="43" cy="72" rx="27" ry="3.500" opacity=".25"/><g class="body"><path d="M27 60l-5 11M59 60l5 11" stroke="#3a4459" stroke-width="5" stroke-linecap="round"/><rect x="26" y="8" width="24" height="14" rx="4" fill="url(#g-dark)" stroke="#1a2030" stroke-width="1.500"/><rect x="57" y="12" width="11" height="7" rx="2" fill="url(#g-red)"/><rect x="9" y="18" width="68" height="45" rx="10" fill="url(#g-steel)" stroke="#3a4459" stroke-width="2"/><path d="M10 28h66v22H10z" fill="url(#g-orange)"/><circle cx="43" cy="40" r="19" fill="url(#g-dark)" stroke="#fff" stroke-width="2.500"/><circle cx="43" cy="40" r="14" fill="url(#g-sky)"/><circle cx="43" cy="41" r="7" fill="#14203c"/><circle cx="46" cy="37" r="2.800" fill="#fff"/><path class="lid" d="M29 40a14 14 0 0 1 28 0 14 14 0 0 1-28 0z" fill="#3a4459"/></g></svg>';
const MEDIA = new Set(['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'track', 'mp3', 'wav', 'ogg', 'm4a', 'flac']), DOCS = new Set(['txt', 'md', 'rtf', 'doc', 'csv', 'log', 'json', 'html', 'css', 'js']);
const DAY = 864e5, KINDS = [['all', 'All files and folders', 'folder-open'], ['media', 'Pictures and music', 'pictures'], ['docs', 'Documents', 'documents'], ['programs', 'Programs', 'run']];

register({
  id: 'search', name: 'Search', icon: 'search', category: 'System', width: 660, height: 460, minWidth: 300, minHeight: 280, single: true, keywords: 'find files programs companion',
  open(win, args, os) {
    const { vfs, files } = os, s = win.scope; win.setTitle('Search Results');
    let kind = 'all', when = 0, where = '', off = null;
    const input = h('input', { class: 'field', type: 'search', id: `s-${win.id}`, autocomplete: 'off', 'data-autofocus': '', value: args.query || '' }), inside = h('input', { type: 'checkbox' });
    const place = h('select', { class: 'field', 'aria-label': 'Look in' }, [['', 'My Computer'], ['documents', 'My Documents'], ['pictures', 'My Pictures'], ['music', 'My Music'], ['desktop', 'Desktop'], [TRASH, 'Recycle Bin']].map(([v, t]) => h('option', { value: v }, t)));
    const age = h('select', { class: 'field', 'aria-label': 'When was it modified?' }, [[0, "Don't remember"], [1, 'Within the last day'], [7, 'Within the last week'], [31, 'Within the last month']].map(([v, t]) => h('option', { value: v }, t)));
    const results = h('div', { class: 'search-results scroll', role: 'list', 'aria-label': 'Results' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span', null, 'Type to search'));
    const friend = h('button', { type: 'button', class: 'friend', 'aria-label': 'Shutter, the search helper', title: 'Shutter' }, svg(FRIEND)), ask = h('div', { class: 'ask' }), pane = h('div', { class: 'task-pane' }, ask, friend);
    const row = (pic, name, sub, fn, menu) => h('div', { role: 'listitem' }, h('button', { type: 'button', class: 'result', onclick: fn, oncontextmenu: menu }, pic, h('span', null, h('b', null, name), h('small', null, sub))));
    const pic = (n) => { const src = n.type === 'file' && pictureSrc(n.content); return src ? h('img', { src, alt: '', width: 24, height: 24, style: { objectFit: 'cover' } }) : icon(iconFor(n), 24); };
    const fits = (n) => (kind === 'all' || (n.type === 'file' && !n.link && (kind === 'media' ? MEDIA : DOCS).has(extOf(n.name)))) && (!when || Date.now() - n.modified < when * DAY);
    function run() {
      const q = input.value.trim(), browse = kind === 'media' || kind === 'docs';
      if (!q && !browse && kind !== 'programs') { results.replaceChildren(h('p', { class: 'empty-note' }, 'Search programs, files and folders. You can use * and ?, as in *.txt.')); status.firstChild.textContent = 'Type to search'; return; }
      const low = q.toLowerCase(), look = { inContent: inside.checked && !!q };
      const apps = (kind === 'all' || kind === 'programs') && !where && !when ? allApps().filter((a) => (a.category || a.keywords) && `${a.name} ${a.keywords}`.toLowerCase().includes(low)) : [];
      const find = (from) => vfs.search(q || '*', { from, ...look });
      const found = kind === 'programs' ? [] : (where ? find(where) : [...find(ROOT), ...find(TRASH)]).filter(fits);
      results.replaceChildren(...apps.map((a) => row(icon(a.icon, 24), a.name, 'Program', () => launch(a.id))), ...found.map((n) => row(pic(n), n.name, `In ${vfs.path(n.parent || ROOT)}${n.type === 'file' && !n.link ? `, ${kindOf(n)}, ${formatBytes(vfs.size(n.id))}, ${formatDate(n.modified)}` : ''}`,
        () => (vfs.isInside(n.id, TRASH) ? launch('explorer', { folder: TRASH }) : files.open(n)),
        (e) => { e.preventDefault(); e.stopPropagation(); os.menu([{ label: '&Open', bold: true, action: () => files.open(n) }, { label: 'Open Containing &Folder', action: () => launch('explorer', { folder: n.parent }) }, { sep: true }, { label: 'P&roperties', action: () => files.properties(n.id) }], { x: e.clientX, y: e.clientY }); })));
      const n = apps.length + found.length;
      if (!n) results.replaceChildren(h('p', { class: 'empty-note' }, q ? `Nothing matches "${q}".` : 'There is nothing of that kind here.'));
      status.firstChild.textContent = n === 1 ? '1 item found' : `${n} items found`;
    }
    const soon = () => { off?.(); friend.classList.add('busy'); off = s.timeout(() => { run(); s.timeout(() => friend.classList.remove('busy'), 700); }, 120); };
    const pick = (k) => { kind = k; form(); run(); };
    function start() { // the first question
      ask.replaceChildren(h('h2', null, 'What do you want to search for?'), ...KINDS.map(([k, t, ic]) => h('button', { type: 'button', class: 'pane-link', onclick: () => pick(k) }, icon(ic, 16), h('span', null, t))), h('button', { type: 'button', class: 'pane-link', onclick: () => launch('help') }, icon('help', 16), h('span', null, 'Information in Help and Support')), h('button', { type: 'button', class: 'pane-link', onclick: () => settings.set('searchFriend', !settings.get('searchFriend')) }, icon('users', 16), h('span', null, settings.get('searchFriend') ? 'Turn off the animated character' : 'Turn on the animated character')));
    }
    function form() {
      const files_ = kind !== 'programs';
      ask.replaceChildren(h('form', { onsubmit: (e) => { e.preventDefault(); run(); }, style: { display: 'grid', gap: '7px' } }, h('h2', null, KINDS.find(([k]) => k === kind)[1]), h('label', { for: input.id }, kind === 'programs' ? 'All or part of the program name:' : 'All or part of the file name:'), input,
        kind === 'all' || kind === 'docs' ? h('label', null, inside, ' Look inside files') : null, files_ ? [h('label', null, 'Look in:', place), h('label', null, 'When was it modified?', age)] : null,
        h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn small', onclick: () => { start(); ask.querySelector('button').focus(); } }, 'Back'), h('button', { type: 'submit', class: 'btn small' }, 'Search'))));
      if (!win.closed) input.focus();
    }
    const paintFriend = () => { friend.hidden = !settings.get('searchFriend'); ask.classList.toggle('quiet', friend.hidden); if (!ask.querySelector('form')) start(); };
    friend.addEventListener('click', () => { friend.classList.add('busy'); os.announce('Shutter looks around.'); s.timeout(() => friend.classList.remove('busy'), 1500); });
    input.addEventListener('input', soon); inside.addEventListener('change', run);
    place.addEventListener('change', () => { where = place.value; run(); }); age.addEventListener('change', () => { when = +age.value; run(); });
    s.on(vfs, 'change', soon); s.on(settings, 'searchFriend', paintFriend);
    win.branded = true;
    const refresh = () => run();
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Search', action: () => { input.value = ''; inside.checked = false; place.value = where = ''; age.value = '0'; when = 0; start(); run(); ask.querySelector('button').focus(); } }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&View', items: [...KINDS.map(([k, t]) => ({ label: t, radio: kind === k, action: () => pick(k) })), { sep: true }, { label: '&Refresh', shortcut: 'F5', action: refresh }] },
      { label: '&Tools', items: [{ label: '&Animated character', checked: settings.get('searchFriend'), action: () => settings.set('searchFriend', !settings.get('searchFriend')) }, { sep: true }, { label: 'Folder &Options...', action: () => launch('folderopts') }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'files' }) }] },
    ]);
    win.keys({ F5: refresh });
    if (KINDS.some(([k]) => k === args.kind)) pick(args.kind);
    win.on('args', (a) => { if (KINDS.some(([k]) => k === a.kind)) pick(a.kind); if (a.query) { input.value = a.query; form(); run(); } });
    win.body.append(h('div', { class: 'companion' }, pane, h('div', { class: 'search-side' }, results)), status);
    form(); paintFriend(); run();
  },
});
