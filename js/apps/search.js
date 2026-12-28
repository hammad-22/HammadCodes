// Search, in the manner of the Search Companion: pick what to look for, then narrow it down.
import { launch, allApps, isShown, kindOf, shownName } from '../core/registry.js';
import { h, svg } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { isText } from '../core/pictures.js';
import { FileView } from '../shell/fileview.js';
import { infoHas } from '../core/file-info.js';
import { TRASH, ROOT, extOf } from '../core/vfs.js';
import { addressBar } from '../shell/navbars.js';
import { barButton } from '../shell/toolbar.js';

// Shutter, a small camera who helps with searches. Drawn for this site.
const FRIEND = '<svg viewBox="0 0 86 76" aria-hidden="true"><ellipse cx="43" cy="72" rx="27" ry="3.500" opacity=".25"/><g class="body"><path d="M27 60l-5 11M59 60l5 11" stroke="#3a4459" stroke-width="5" stroke-linecap="round"/><rect x="26" y="8" width="24" height="14" rx="4" fill="url(#g-dark)" stroke="#1a2030" stroke-width="1.500"/><rect x="57" y="12" width="11" height="7" rx="2" fill="url(#g-red)"/><rect x="9" y="18" width="68" height="45" rx="10" fill="url(#g-steel)" stroke="#3a4459" stroke-width="2"/><path d="M10 28h66v22H10z" fill="url(#g-orange)"/><circle cx="43" cy="40" r="19" fill="url(#g-dark)" stroke="#fff" stroke-width="2.500"/><circle cx="43" cy="40" r="14" fill="url(#g-sky)"/><circle cx="43" cy="41" r="7" fill="#14203c"/><circle cx="46" cy="37" r="2.800" fill="#fff"/><path class="lid" d="M29 40a14 14 0 0 1 28 0 14 14 0 0 1-28 0z" fill="#3a4459"/></g></svg>';
const MEDIA = new Set(['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'track', 'mp3', 'wav', 'ogg', 'm4a', 'flac']), DOCS = new Set(['txt', 'md', 'rtf', 'doc', 'csv', 'log', 'json', 'html', 'css', 'js']);
/** The parts of a search that a click on "More advanced options" opens. */
const OPTIONS = [['deep', 'Search subfolders', true], ['hidden', 'Search hidden files and folders', false], ['cased', 'Case sensitive', false]];
const SIZES = [[0, "Don't remember", () => true], [1, 'Small (less than 100 KB)', (n) => n < 102400], [2, 'Medium (less than 1 MB)', (n) => n >= 102400 && n < 1048576], [3, 'Large (more than 1 MB)', (n) => n >= 1048576]];
const VIEWS = [['thumbnails', 'T&humbnails'], ['tiles', 'Tile&s'], ['icons', 'Ico&ns'], ['list', '&List'], ['details', '&Details']], MOST = 500;
const DAY = 864e5, KINDS = [['all', 'All files and folders', 'folder-open'], ['media', 'Pictures and music', 'pictures'], ['docs', 'Documents', 'documents'], ['programs', 'Programs', 'run']];

export const app = {
  open(win, args, os) {
    const { vfs, files } = os, s = win.scope; win.setTitle('Search Results');
    let kind = 'all', when = 0, where = '', off = null, big = 0, found = [], asked = false, mode = os.wm.compact ? 'tiles' : 'details', sort = { key: 'name', dir: 1 }; const opts = Object.fromEntries(OPTIONS.map(([k, , on]) => [k, on]));
    const input = h('input', { class: 'field', type: 'search', id: `s-${win.id}`, autocomplete: 'off', 'data-autofocus': '', value: args.query || '' }), phrase = h('input', { class: 'field', type: 'text', id: `sp-${win.id}`, autocomplete: 'off' });
    const place = h('select', { class: 'field', 'aria-label': 'Look in' }, [['', 'My Computer'], ['documents', 'My Documents'], ['pictures', 'My Pictures'], ['music', 'My Music'], ['shared', 'Shared Documents'], ['desktop', 'Desktop'], [TRASH, 'Recycle Bin']].map(([v, t]) => h('option', { value: v }, t)));
    const age = h('select', { class: 'field', 'aria-label': 'When was it modified?' }, [[0, "Don't remember"], [1, 'Within the last day'], [7, 'Within the last week'], [31, 'Within the last month']].map(([v, t]) => h('option', { value: v }, t)));
    const heft = h('select', { class: 'field', 'aria-label': 'What size is it?' }, SIZES.map(([v, t]) => h('option', { value: v }, t)));
    const more = h('details', { class: 'ask-more' }, h('summary', null, 'More advanced options'), OPTIONS.map(([k, t, on]) => { const c = h('input', { type: 'checkbox', checked: on }); c.addEventListener('change', () => { opts[k] = c.checked; run(); }); return h('label', { class: 'check-row' }, c, ` ${t}`); }));
    const by = { name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }), folder: (a, b) => vfs.path(a.parent).localeCompare(vfs.path(b.parent)), size: (a, b) => vfs.size(a.id) - vfs.size(b.id), kind: (a, b) => kindOf(a).localeCompare(kindOf(b)), modified: (a, b) => a.modified - b.modified };
    const view = new FileView({
      os, scope: s, mode, label: 'Search results', folder: () => null, nodes: () => found.filter((n) => vfs.has(n.id)), emptyText: ' ',
      columns: [['folder', 'In Folder', 170], ['size', 'Size', 70, true], ['kind', 'Type', 110], ['modified', 'Date Modified', 135]], cells: { folder: (n) => vfs.path(n.parent || ROOT) },
      compare: (a, b) => (by[sort.key](a, b) || by.name(a, b)) * sort.dir,
      onOpen: (n) => (vfs.isInside(n.id, TRASH) ? launch('explorer', { folder: TRASH }) : files.open(n)),
      background: () => [{ label: '&View', items: viewItems }, { label: 'Arrange &Icons By', items: sortItems }, { label: 'R&efresh', shortcut: 'F5', action: () => run() }],
    });
    view.sortKey = 'name'; view.sortDir = 1; view.on('sort', (k) => sortBy(k));
    const usual = view.itemMenu.bind(view); view.itemMenu = (n) => { const l = usual(n); l.splice(1, 0, { label: 'Open Containing &Folder', disabled: view.selected().length !== 1, action: () => launch('explorer', { folder: n.parent }) }); return l; };
    const sortBy = (k, dir) => { sort = { key: k, dir: dir ?? (sort.key === k ? -sort.dir : 1) }; view.sortKey = k; view.sortDir = sort.dir; view.render(true); };
    const viewItems = () => VIEWS.map(([id, label]) => ({ label, radio: mode === id, action: () => { mode = id; view.setMode(id); } }));
    const sortItems = () => [['name', '&Name'], ['folder', 'In &Folder'], ['size', '&Size'], ['kind', '&Type'], ['modified', '&Modified']].map(([k, label]) => ({ label, radio: sort.key === k, action: () => sortBy(k, 1) }));
    const programs = h('div', { class: 'search-programs', role: 'list', 'aria-label': 'Programs' }), hint = h('p', { class: 'empty-note' });
    const results = h('div', { class: 'search-results' }, programs, hint, view.el), status = h('div', { class: 'statusbar', role: 'status' }, h('span', null, 'Type to search'));
    const friend = h('button', { type: 'button', class: 'friend', 'aria-label': 'Shutter, the search helper', title: 'Shutter' }, svg(FRIEND)), ask = h('div', { class: 'ask' }), pane = h('div', { class: 'task-pane' }, ask, friend);
    const row = (pic, name, sub, fn, menu) => h('div', { role: 'listitem' }, h('button', { type: 'button', class: 'result', onclick: fn, oncontextmenu: menu }, pic, h('span', null, h('b', null, name), h('small', null, sub))));
    const fits = (n) => (kind === 'all' || (n.type === 'file' && !n.link && (kind === 'media' ? MEDIA : DOCS).has(extOf(n.name)))) && (!when || Date.now() - n.modified < when * DAY) && (!big || (n.type === 'file' && SIZES[big][2](vfs.size(n.id)))) && (opts.hidden || seen(n)) && (opts.deep || n.parent === (where || ROOT)) && holds(n);
    /** Hidden files, and everything in a hidden folder, stay out unless asked for. */
    const seen = (n) => { for (let x = n; x; x = vfs.get(x.parent)) if (!isShown(x)) return false; return true; };
    const holds = (n) => { const p = phrase.value.trim(); if (!p || !(kind === 'all' || kind === 'docs')) return true; if (n.type === 'file' && infoHas(n, p, opts.cased)) return true; if (n.type !== 'file' || !isText(n.content)) return false; return opts.cased ? n.content.includes(p) : n.content.toLowerCase().includes(p.toLowerCase()); };
    function run() {
      const q = input.value.trim(), browse = kind === 'media' || kind === 'docs';
      const narrowed = asked || !!phrase.value.trim() || when || big;
      const say = (text) => { hint.textContent = text; hint.hidden = !text; };
      if (!q && !browse && kind !== 'programs' && !narrowed) { found = []; programs.replaceChildren(); view.render(); view.el.hidden = true; say('Search programs, files and folders. You can use * and ?, as in *.txt.'); status.firstChild.textContent = 'Type to search'; return 0; }
      const low = q.toLowerCase(), plain = !where && !when && !big && !phrase.value.trim() && !!(q || kind === 'programs');
      const apps = (kind === 'all' || kind === 'programs') && plain ? allApps().filter((a) => (a.category || a.keywords) && `${a.name} ${a.keywords}`.toLowerCase().includes(low)) : [];
      const find = (from) => vfs.search(q || '*', { from, limit: 5000 });
      found = kind === 'programs' ? [] : (where ? find(where) : [...find(ROOT), ...find(TRASH)]).filter((n) => fits(n) && (!opts.cased || !q || /[*?]/.test(q) || n.name.includes(q))).slice(0, MOST);
      programs.replaceChildren(...apps.map((a) => row(icon(a.icon, 24), a.name, 'Program', () => launch(a.id)))); view.el.hidden = !found.length; view.render();
      const n = apps.length + found.length; say(n ? '' : q ? `Nothing matches "${q}".` : 'There is nothing of that kind here.');
      status.firstChild.textContent = n === 1 ? '1 item found' : `${n} items found`; return n;
    }
    // Back and Forward go through the searches made in this window.
    const past = [], later = []; let last = null;
    const asIs = () => ({ kind, q: input.value, phrase: phrase.value, where, when, big, ...opts }), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const keep = () => { const now = asIs(); if (last && same(last, now)) return; if (last) past.push(last); later.length = 0; last = now; bars(); };
    function step(from, to) {
      const go = from.pop(); if (!go) return; to.push(last); last = go;
      ({ kind, where, when, big } = go); for (const [k] of OPTIONS) opts[k] = go[k]; input.value = go.q; phrase.value = go.phrase; place.value = where; age.value = when; heft.value = big; more.querySelectorAll('input').forEach((c, i) => { c.checked = opts[OPTIONS[i][0]]; });
      asked = true; done(run()); bars();
    }
    const goBack = () => step(past, later), goForward = () => step(later, past), up = () => launch('explorer', { folder: 'computer' }), findPane = () => { pane.hidden = !pane.hidden; bars(); if (!pane.hidden) (ask.querySelector('input') || ask.querySelector('button'))?.focus(); };
    const bBack = barButton('Back', 'back', goBack, 'Back', { always: true }), bFwd = barButton('Forward', 'forward', goForward), bFind = barButton('Search Companion', 'search', findPane, 'Search', { always: true });
    const toolbar = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Navigation' }, bBack, bFwd, barButton('Up', 'up', up), h('span', { class: 'tool-sep' }), bFind, h('span', { class: 'tool-sep' }), barButton('Views', 'pictures', (e) => os.menu(viewItems, { anchor: e.currentTarget, side: 'below' }, { label: 'View' }), 'Views', { menu: true })), addr = addressBar(os, win);
    const bars = () => { bBack.disabled = !past.length; bFwd.disabled = !later.length; bFind.setAttribute('aria-pressed', String(!pane.hidden)); };
    /** What the companion says once a search is over. */
    function done(n) {
      const link = (ic, text, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, text));
      ask.replaceChildren(...[h('h2', null, n ? `There ${n === 1 ? 'was 1 item' : `were ${n} items`} found. Did you find what you wanted?` : 'Nothing was found. What would you like to do?'), n ? link('success', 'Yes, finished searching', () => (win.closed ? null : (view.el.hidden ? programs.querySelector('button') : view.el).focus())) : null,
        link('text', 'Change the file name or keywords', form), where ? link('folder-open', 'Look in more places', () => { place.value = where = ''; done(run()); }) : null, !opts.hidden ? link('folder', 'Search hidden files and folders', () => { opts.hidden = true; more.querySelectorAll('input')[1].checked = true; done(run()); }) : null, link('search', 'Start a new search', fresh)].filter(Boolean));
      ask.querySelector('button').focus();
    }
    const fresh = () => { input.value = phrase.value = ''; place.value = where = ''; age.value = heft.value = '0'; when = big = 0; asked = false; more.querySelectorAll('input').forEach((c, i) => { c.checked = opts[OPTIONS[i][0]] = OPTIONS[i][2]; }); start(); run(); ask.querySelector('button').focus(); };
    const soon = () => { off?.(); friend.classList.add('busy'); off = s.timeout(() => { run(); s.timeout(() => friend.classList.remove('busy'), 700); }, 120); };
    const pick = (k) => { kind = k; asked = false; form(); run(); };
    function start() { // the first question
      ask.replaceChildren(h('h2', null, 'What do you want to search for?'), ...KINDS.map(([k, t, ic]) => h('button', { type: 'button', class: 'pane-link', onclick: () => pick(k) }, icon(ic, 16), h('span', null, t))), h('button', { type: 'button', class: 'pane-link', onclick: () => launch('help') }, icon('help', 16), h('span', null, 'Information in Help and Support')), h('button', { type: 'button', class: 'pane-link', onclick: () => settings.set('searchFriend', !settings.get('searchFriend')) }, icon('users', 16), h('span', null, settings.get('searchFriend') ? 'Turn off the animated character' : 'Turn on the animated character')));
    }
    function form() {
      const files_ = kind !== 'programs';
      ask.replaceChildren(h('form', { onsubmit: (e) => { e.preventDefault(); asked = true; keep(); done(run()); }, style: { display: 'grid', gap: '7px' } }, h('h2', null, KINDS.find(([k]) => k === kind)[1]), h('label', { for: input.id }, kind === 'programs' ? 'All or part of the program name:' : 'All or part of the file name:'), input,
        kind === 'all' || kind === 'docs' ? [h('label', { for: phrase.id }, 'A word or phrase in the file:'), phrase] : null, files_ ? [h('label', null, 'Look in:', place), h('label', null, 'When was it modified?', age), h('label', null, 'What size is it?', heft), more] : null,
        h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn small', onclick: () => { start(); ask.querySelector('button').focus(); } }, 'Back'), h('button', { type: 'submit', class: 'btn small' }, 'Search'))));
      if (!win.closed) input.focus();
    }
    const paintFriend = () => { friend.hidden = !settings.get('searchFriend'); ask.classList.toggle('quiet', friend.hidden); if (!ask.querySelector('form')) start(); };
    friend.addEventListener('click', () => { friend.classList.add('busy'); os.announce('Shutter looks around.'); s.timeout(() => friend.classList.remove('busy'), 1500); });
    input.addEventListener('input', soon); phrase.addEventListener('input', soon); heft.addEventListener('change', () => { big = +heft.value; run(); });
    place.addEventListener('change', () => { where = place.value; run(); }); age.addEventListener('change', () => { when = +age.value; run(); });
    s.on(vfs, 'change', soon); s.on(settings, 'searchFriend', paintFriend);
    win.branded = true;
    const refresh = () => run();
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Search', action: fresh }, { sep: true }, { label: '&Open', disabled: !view.selected().length, action: () => view.openSelection() }, { label: '&Delete', shortcut: 'Del', disabled: !view.selected().length, action: () => files.remove(view.selected()) }, { label: 'P&roperties', disabled: !view.selected().length, action: () => files.properties(view.selected()) }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Copy', icon: 'copy', shortcut: 'Ctrl+C', disabled: !view.selected().length, action: () => files.copy(view.selected()) }, { label: 'Copy to &Folder...', disabled: !view.selected().length, action: () => files.sendTo(view.selected(), 'copy', win) }, { sep: true }, { label: 'Select &All', shortcut: 'Ctrl+A', disabled: !found.length, action: () => { view.el.focus(); view.selectAll(); } }, { label: '&Invert Selection', disabled: !found.length, action: () => { const cur = new Set(view.selected()); view.select(view.ids().filter((id) => !cur.has(id))); } }] },
      { label: '&View', items: [{ label: 'Search &Companion', checked: !pane.hidden, action: findPane }, { sep: true }, ...viewItems(), { sep: true }, { label: 'Arrange &Icons By', items: sortItems }, { sep: true }, ...KINDS.map(([k, t]) => ({ label: t, radio: kind === k, action: () => pick(k) })), { sep: true }, { label: 'G&o To', items: [{ label: '&Back', shortcut: 'Alt+Left', disabled: !past.length, action: goBack }, { label: '&Forward', shortcut: 'Alt+Right', disabled: !later.length, action: goForward }, { label: '&Up One Level', action: up }] }, { label: '&Refresh', shortcut: 'F5', action: refresh }] },
      { label: '&Tools', items: [{ label: '&Animated character', checked: settings.get('searchFriend'), action: () => settings.set('searchFriend', !settings.get('searchFriend')) }, { sep: true }, { label: 'Folder &Options...', action: () => launch('folderopts') }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'files' }) }] },
    ]);
    win.keys({ F5: refresh, 'Alt+ArrowLeft': goBack, 'Alt+ArrowRight': goForward, 'Alt+ArrowUp': up, 'Mod+E': findPane });
    /** Search, from a folder's menu: looks only in that folder. */
    const lookIn = (id) => { const n = vfs.get(id); if (n?.type !== 'folder') return; if (![...place.options].some((o) => o.value === id)) place.append(h('option', { value: id }, shownName(n))); place.value = where = id; };
    lookIn(args.folder);
    if (KINDS.some(([k]) => k === args.kind)) pick(args.kind);
    win.on('args', (a) => { if (a.folder) { lookIn(a.folder); form(); run(); } if (KINDS.some(([k]) => k === a.kind)) pick(a.kind); if (a.query) { input.value = a.query; form(); run(); } });
    win.body.classList.add('folderlike'); bars(); win.body.append(toolbar, addr.el, h('div', { class: 'companion' }, pane, h('div', { class: 'search-side' }, results)), status);
    form(); paintFriend(); run();
  },
};
