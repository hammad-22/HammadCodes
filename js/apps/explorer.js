import { pictureSrc } from '../core/pictures.js';
import { register, launch, iconFor, isShown, isZip, shownName } from '../core/registry.js';
import { h, formatBytes, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { FileView, told } from '../shell/fileview.js';
import { dimensions, sizes } from '../core/file-info.js';
import { ROOT, TRASH } from '../core/vfs.js';
import { kindOf } from '../core/registry.js';
import { barButton, customBar } from '../shell/toolbar.js';
import { addFavorite, builtIn, organizeFavorites, ownFavorites, sideBar, placeIcon as favIcon } from './internet.js';
import { isPlace } from '../core/web-log.js';
import { play } from '../core/sound.js';
import { BRIEFCASE_COLUMNS, COLUMNS, TOLD, attrsOf, groupOf } from '../core/folder-view.js';
import { folderKind } from '../core/folder-kind.js';
import { briefcaseOf, split, statusOf } from '../core/briefcase.js';
import { COMPUTER, computerNode, computerPage, folderTree, driveDetails } from './explorer-parts.js';

const isSong = (n) => n.type === 'file' && !n.app && (n.name.endsWith('.track') || String(n.content).startsWith('data:audio/'));
const FILM = ['filmstrip', 'Filmstri&p'];
const VIEWS = [['thumbnails', 'T&humbnails'], ['tiles', 'Tile&s'], ['icons', 'Ico&ns'], ['list', '&List'], ['details', '&Details']];

register({
  id: 'explorer', name: 'Windows Explorer', icon: 'folder-open', category: 'Accessories', width: 700, height: 480, minWidth: 300, minHeight: 220, keywords: 'files folders my computer',
  open(win, args, os) {
    const { vfs, files } = os;
    const s = win.scope;
    const nodeAt = (id) => (id === COMPUTER ? computerNode : vfs.get(id)), exists = (id) => id === COMPUTER || vfs.has(id);
    const listing = () => (vfs.has(at) ? vfs.children(at).filter(isShown) : []), pathOf = (id) => (id === COMPUTER ? 'My Computer' : vfs.path(id));
    let at = nodeAt(args.folder)?.type === 'folder' ? args.folder : 'documents';
    const back = [], ahead = [];
    let sort = { key: 'name', dir: 1 };
    const grouped = () => settings.get('explorerGroups');
    // Folders of pictures keep a view of their own: a filmstrip, or thumbnails where there are folders to show.
    // The Customize page can make any folder one of those.
    const kindHere = () => folderKind(vfs, at), pictures = () => at !== COMPUTER && kindHere().tasks === 'pictures', chosenViews = {};
    /** The briefcase this folder is, or is in. */
    const bag = () => (at === COMPUTER || vfs.isInside(at, TRASH) ? null : briefcaseOf(vfs, at));
    const homeOf = (n) => { const o = n.twin && vfs.get(n.twin.id); return o && !vfs.isInside(o.id, TRASH) ? vfs.path(o.parent) : ''; }, syncOf = (n) => statusOf(vfs, n.id);
    const kept = () => (settings.get('rememberViews') && settings.get('folderViews')[at]) || {};
    const viewHere = () => (kept().view && (kept().view !== 'filmstrip' || pictures()) ? kept().view : chosenView() ? chosenView() : pictures() ? settings.get('picturesView') || (at === 'pictures' ? 'thumbnails' : 'filmstrip') : bag() ? bagView : settings.get('explorerView'));
    const chosenView = () => { const k = at === COMPUTER ? {} : kindHere(); return k.chosen ? chosenViews[k.id] || k.view : ''; };
    const sortHere = () => (kept().sort ? { key: kept().sort, dir: kept().dir } : { key: 'name', dir: 1 });
    /** Notes how this folder is shown, and lets go of folders that are gone. */
    const keep = (part) => { const all = Object.entries(settings.get('folderViews')).filter(([id]) => id !== at && exists(id)).slice(-79); settings.set('folderViews', Object.fromEntries([...all, [at, { ...settings.get('folderViews')[at], ...part }]])); };
    let bagView = os.wm.compact ? 'tiles' : 'details', mode = viewHere();
    const nameOf = (n) => (n.id === ROOT ? 'Local Disk (C:)' : shownName(n));
    /** What the address bar says when nobody is typing in it. */
    const addressOf = (id) => (settings.get('pathInAddress') ? pathOf(id) : nameOf(nodeAt(id)));

    const tool = (label, ic, fn, text) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 24), text ? h('span', null, text) : null);
    const bBack = barButton('Back', 'back', () => goBack(), 'Back', { always: true }), bFwd = barButton('Forward', 'forward', () => goForward()), bUp = barButton('Up one level', 'up', () => goUp(), 'Up');
    // On a phone the pane covers most of the window, so it starts closed there and is not remembered.
    let phonePane = false;
    if (args.tree && !os.wm.compact) { settings.set('explorerFolders', true); settings.set('explorerBar', ''); } // Explore
    const paneShown = () => (os.wm.compact ? phonePane : settings.get('explorerPane') && !treeShown() && !barNow());
    const barNow = () => (os.wm.compact ? '' : settings.get('explorerBar')), treeShown = () => !os.wm.compact && settings.get('explorerFolders') && !barNow();
    /** One bar at a time at the left: Folders, Favorites, History, or the task pane. */
    const showBar = (kind) => { const on = kind === 'folders' ? treeShown() : barNow() === kind; if (on && side.el.contains(document.activeElement)) (at === COMPUTER ? page : view.el).focus(); settings.set('explorerFolders', kind === 'folders' && !on); settings.set('explorerBar', kind === 'folders' || on ? '' : kind); };
    const togglePane = () => { if (os.wm.compact) { phonePane = !phonePane; paintPane(); } else if (treeShown() || barNow()) { settings.set('explorerFolders', false); settings.set('explorerBar', ''); settings.set('explorerPane', true); } else settings.set('explorerPane', !settings.get('explorerPane')); };
    const bPane = tool('Show or hide the task pane', 'folder-open', togglePane, 'Tasks'), bTree = barButton('Folders', 'folder-open', () => showBar('folders'), 'Folders', { always: true }), bFind = barButton('Search', 'search', () => launch('search'), 'Search', { always: true });
    const bFav = barButton('Favorites', 'star', () => showBar('favorites'), 'Favorites', { always: true }), bHist = barButton('History', 'datetime', () => showBar('history'));
    const side = sideBar({ kind: barNow, go: (url) => openFavorite({ url }), close: () => showBar(barNow()), add: () => addHere(), organize: () => organizeFavorites(os, win) });
    bPane.classList.add('phone-only'); bFav.classList.add('desk-only'); bHist.classList.add('desk-only'); bTree.classList.add('desk-only'); bFind.classList.add('desk-only');
    const addr = h('input', { type: 'text', class: 'field', 'aria-label': 'Address', autocomplete: 'off', spellcheck: false });
    const addrIcon = h('span', { class: 'addr-icon' });
    const pane = h('nav', { class: 'task-pane', 'aria-label': 'Task pane' });
    const status = h('div', { class: 'statusbar', role: 'status' });

    const PLACES = [['desktop', 'Desktop'], ['documents', 'My Documents'], ['pictures', 'My Pictures'], ['music', 'My Music'], [COMPUTER, 'My Computer'], [ROOT, 'Local Disk (C:)'], ['shared', 'Shared Documents'], ['network', 'My Network Places'], [TRASH, 'Recycle Bin']];
    const placeIcon = (id) => (id === COMPUTER ? 'computer' : iconFor(vfs.get(id)));
    const bar = ([key, label]) => ({ label, checked: settings.get(key), action: () => settings.set(key, !settings.get(key)) });
    /** The arrow beside Back or Forward: the last places, newest first. */
    const trail = (label, from, to) => h('button', { type: 'button', class: 'tool-btn tool-drop desk-only', 'aria-label': label, title: label, 'aria-haspopup': 'menu', onclick: (e) => os.menu(() => from.map((id, i) => [id, i]).filter(([id]) => exists(id)).slice(-9).reverse().map(([id, i]) => ({ label: nameOf(nodeAt(id)), icon: placeIcon(id), action: () => { const moved = from.splice(i); moved.shift(); to.push(at, ...moved.reverse()); play('click'); show(id); } })), { anchor: e.currentTarget, side: 'below' }, { label }) });
    const bBackTo = trail('Recent places to go back to', back, ahead), bFwdTo = trail('Recent places to go forward to', ahead, back);
    const addrDrop = h('button', { type: 'button', class: 'addr-drop', 'aria-label': 'Places', 'aria-haspopup': 'menu', onclick: () => os.menu(() => PLACES.map(([id, label]) => ({ label, icon: placeIcon(id), radio: id === at, action: () => go(id) })), { anchor: addr, side: 'below' }, { label: 'Places' }) });

    const COMPARE = {
      name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }), size: (a, b) => vfs.size(a.id) - vfs.size(b.id),
      kind: (a, b) => kindOf(a).localeCompare(kindOf(b)), modified: (a, b) => a.modified - b.modified, created: (a, b) => a.created - b.created, attrs: (a, b) => attrsOf(a).localeCompare(attrsOf(b)), home: (a, b) => homeOf(a).localeCompare(homeOf(b)), sync: (a, b) => syncOf(a).localeCompare(syncOf(b)), ...Object.fromEntries(TOLD.map((k) => [k, (a, b) => told(a, k).localeCompare(told(b, k), undefined, { numeric: true, sensitivity: 'base' })])),
    };
    const selectedNodes = () => view.selected().map((id) => vfs.get(id)).filter(Boolean);
    const locked = () => selectedNodes().some((n) => n.system);
    const inBin = () => at !== COMPUTER && vfs.isInside(at, TRASH);
    const made = (n) => { if (n) { view.el.focus(); view.rename(n.id); } };

    const view = new FileView({
      os, scope: s, mode, label: 'Folder contents', folder: () => at, nodes: listing,
      emptyText: ' ',
      compare: (a, b) => (a.type !== b.type && !(grouped() && ['name', 'modified', 'created', 'attrs'].includes(sort.key)) ? (a.type === 'folder' ? -1 : 1) : (COMPARE[sort.key](a, b) || COMPARE.name(a, b)) * sort.dir),
      onOpen: (n) => files.open(n, settings.get('newWindow') ? {} : { navigate: (id) => go(id) }),
      background: () => [
        { label: '&View', items: viewItems }, { label: 'Arrange &Icons By', items: sortItems }, { label: 'R&efresh', action: refresh }, { sep: true },
        { label: '&Paste', disabled: !files.canPaste(at), action: paste }, { label: 'Paste &Shortcut', disabled: !files.canLink(at), action: () => files.pasteLinks(at) }, { label: files.undoLabel, shortcut: 'Ctrl+Z', disabled: !files.canUndo(), action: () => files.undo() },
        inBin() ? { label: 'Empty Recycle &Bin', disabled: !vfs.children(TRASH).length, action: () => files.emptyBin() } : { label: 'Ne&w', items: () => files.newMenu(at, made) }, { sep: true },
        { label: 'P&roperties', action: () => files.properties(at) },
      ],
    });
    view.el.dataset.drop = at;
    view.cells = { home: homeOf, sync: syncOf }; view.note = (n) => (bag() ? syncOf(n) : ''); view.sigOf = (n) => (bag() ? homeOf(n) + syncOf(n) : '');
    const bagColumns = () => { view.columns = bag() ? [...BRIEFCASE_COLUMNS, ...COLUMNS.filter(([id]) => settings.get('explorerColumns').includes(id))] : null; };
    view.on('select', () => { toolbar.refresh(); paintPane(); paintStatus(); paintFilm(); });
    view.on('sort', (k) => sortBy(k));

    const page = computerPage(os, win, { go: (id) => go(id), changed: () => { paintPane(); paintStatus(); } }), tree = folderTree(os, { at: () => at, go: (id) => go(id) });
    const viewItems = () => (pictures() ? [FILM, ...VIEWS] : VIEWS).map(([id, label]) => ({ label, radio: mode === id, action: () => setView(id) }));
    const sortItems = () => [...[['name', '&Name'], ['size', '&Size'], ['kind', '&Type'], ['modified', '&Modified']].map(([k, label]) => ({ label, radio: sort.key === k, action: () => sortBy(k, 1) })), { sep: true }, { label: 'Show in &Groups', checked: grouped(), disabled: ['list', 'filmstrip'].includes(mode) || at === COMPUTER, action: () => settings.set('explorerGroups', !grouped()) }];
    /** Choose Details: which columns the Details view has. */
    const chooseDetails = async () => {
      const picked = await os.dialogs.modal({ title: 'Choose Details', owner: win, width: 300, build(box, done) {
        const now = new Set(settings.get('explorerColumns'));
        const rows = COLUMNS.map(([id, label]) => { const c = h('input', { type: 'checkbox', checked: now.has(id) }); c.addEventListener('change', () => (c.checked ? now.add(id) : now.delete(id))); return h('label', { class: 'check-row' }, c, ` ${label}`); });
        box.body.append(h('div', { class: 'choose-details' }, h('p', null, 'Select the details you want to display for the items in this folder.'), h('div', { class: 'well' }, h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked: true, disabled: true }), ' Name'), rows)),
          h('div', { class: 'button-row' }, os.dialogs.button('OK', () => done(COLUMNS.map(([id]) => id).filter((id) => now.has(id))), { 'data-autofocus': '' }), os.dialogs.button('Cancel', () => done(null))));
      } });
      if (!picked) return;
      settings.set('explorerColumns', picked);
      if (sort.key !== 'name' && !picked.includes(sort.key) && !['size', 'kind', 'modified'].includes(sort.key)) sortBy('name', 1);
    };
    function setView(id) { mode = id; if (settings.get('rememberViews')) keep({ view: id }); else if (chosenView()) chosenViews[kindHere().id] = id; else if (bag()) bagView = id; else settings.set(pictures() ? 'picturesView' : 'explorerView', id); view.setMode(id); paintFilm(); }
    function sortBy(k, dir) { sort = { key: k, dir: dir ?? (sort.key === k ? -sort.dir : 1) }; if (settings.get('rememberViews')) keep({ sort: k, dir: sort.dir }); view.sortKey = k; view.sortDir = sort.dir; view.render(true); }
    const paintGroups = () => { view.group = grouped() ? (n) => groupOf(n, sort.key, { size: (x) => vfs.size(x.id), kind: kindOf, told }) : null; view.render(true); };
    s.on(settings, 'explorerGroups', paintGroups); s.on(settings, 'explorerColumns', () => { bagColumns(); view.render(true); });
    view.sortKey = 'name';
    view.sortDir = 1;
    // Folder Options can reset every folder, or give them all the view of one.
    for (const k of ['folderViews', 'explorerView', 'picturesView']) s.on(settings, k, () => {
      if (at === COMPUTER || !settings.get('rememberViews')) return;
      const next = sortHere(), sorted = next.key !== sort.key || next.dir !== sort.dir; if (sorted) { sort = next; view.sortKey = sort.key; view.sortDir = sort.dir; }
      if (mode !== viewHere()) { mode = viewHere(); view.setMode(mode); paintFilm(); } else if (sorted) view.render(true);
    });
    if (grouped()) paintGroups();
    const refresh = () => { view.render(true); paint(); };
    const paste = () => files.paste(at).then((ids) => ids.length && view.select(ids));

    // My Pictures and My Music carry a faint picture of what they hold in the corner.
    const mark = h('div', { class: 'folder-mark', 'aria-hidden': 'true' });
    const markFor = (id) => (id === COMPUTER ? '' : folderKind(vfs, id).tasks);
    const paintMark = () => { const kind = markFor(at); if (mark.dataset.kind !== kind) { mark.dataset.kind = kind; mark.replaceChildren(...(kind ? [icon(kind === 'music' ? 'audio' : 'image', 128)] : [])); } };
    let kindWas = '';
    /** The Customize page made this another kind of folder while it was open. */
    const newKind = () => { const now = at === COMPUTER || !exists(at) ? kindWas : JSON.stringify(kindHere()); if (now === kindWas) return; kindWas = now; paintMark(); if (mode !== viewHere()) { mode = viewHere(); view.setMode(mode); } paintFilm(); };
    function show(id) {
      at = id;
      paintMark(); kindWas = JSON.stringify(kindHere());
      if (id === COMPUTER) delete view.el.dataset.drop; else view.el.dataset.drop = id;
      const was = view.el.contains(document.activeElement) || page.el.contains(document.activeElement);
      view.el.hidden = id === COMPUTER; page.el.hidden = !view.el.hidden;
      if (was) (id === COMPUTER ? page : view.el).focus();
      page.clear();
      view.clear(); bagColumns(); if (bagMenu !== !!bag()) { bagMenu = !bagMenu; win.setMenu(menus); }
      if (!bag() && ['home', 'sync'].includes(sort.key)) { sort = { key: 'name', dir: 1 }; view.sortKey = 'name'; view.sortDir = 1; }
      if (settings.get('rememberViews')) { sort = sortHere(); view.sortKey = sort.key; view.sortDir = sort.dir; }
      if (mode !== viewHere()) { mode = viewHere(); view.setMode(mode); } else view.render(true);
      view.el.scrollTop = 0;
      paint();
      if (nodeAt(id).briefcase === 'new' && bag()) { vfs.mark([[id, { briefcase: true }]]); welcomeToBriefcase(); }
    }
    const welcomeToBriefcase = () => os.dialogs.modal({ title: 'Welcome to the Windows Briefcase', owner: win, width: 400, build(box, done) {
      box.body.append(h('div', { class: 'bc-hello' }, h('div', { class: 'prop-head' }, icon('briefcase', 48), h('strong', null, 'The Briefcase keeps your documents up-to-date.')), h('p', null, 'It holds copies of your files and remembers where each one came from.'),
        h('ul', null, h('li', null, 'Drag the files you want to work on into the Briefcase.'), h('li', null, 'Change the copies here, or the originals. Both are fine.'), h('li', null, 'Click Update all items. Windows shows which side is newer and updates the other.')), h('div', { class: 'button-row' }, os.dialogs.button('Finish', () => done(null), { 'data-autofocus': '' }))));
    } });
    function go(id) { if (!exists(id) || id === at) return; back.push(at); if (back.length > 60) back.shift(); ahead.length = 0; play('click'); show(id); }
    const step = (from, to) => { while (from.length) { const id = from.pop(); if (exists(id)) { to.push(at); play('click'); show(id); return; } } paint(); };
    const goBack = () => step(back, ahead), goForward = () => step(ahead, back);
    const goUp = () => { const p = at === ROOT ? COMPUTER : nodeAt(at)?.parent; if (p) { const from = at; go(p); if (p !== COMPUTER) view.select([from]); } };

    function paint() {
      const n = nodeAt(at);
      win.setTitle(settings.get('pathInTitle') && at !== COMPUTER && !inBin() ? pathOf(at) : nameOf(n));
      win.setIcon((at === COMPUTER ? 'computer' : iconFor(n)));
      addr.value = addressOf(at);
      addrIcon.replaceChildren(icon((at === COMPUTER ? 'computer' : iconFor(n)), 16));
      bBack.disabled = !back.some((id) => exists(id));
      bFwd.disabled = !ahead.some((id) => exists(id));
      bBackTo.disabled = bBack.disabled; bFwdTo.disabled = bFwd.disabled;
      bUp.disabled = at === COMPUTER; toolbar.refresh();
      paintPane();
      tree.mark();
      paintStatus();
      paintFilm();
    }
    const zone = () => h('span', { class: 'zone' }, icon('computer', 16), ' My Computer');
    const paintBars = () => { toolbar.el.hidden = !settings.get('explorerToolbar'); addrBar.hidden = !settings.get('explorerAddress'); status.hidden = !settings.get('explorerStatus'); };
    function paintStatus() {
      if (at === COMPUTER) { status.replaceChildren(h('span', null, page.selected ? '1 object selected' : '4 objects'), zone()); return; }
      const all = listing(), sel = selectedNodes();
      const size = (list) => formatBytes(list.filter((n) => n.type === 'file').reduce((t, n) => t + vfs.size(n.id), 0));
      status.replaceChildren(h('span', null, sel.length ? `${sel.length} object${sel.length === 1 ? '' : 's'} selected` : `${all.length} object${all.length === 1 ? '' : 's'}`), h('span', null, size(sel.length ? sel : all)), zone());
    }
    // ---- Filmstrip: one large picture over a row of small ones ----
    const film = h('div', { class: 'film', hidden: true }), filmPics = () => view.ids().map((id) => vfs.get(id)).filter((n) => n?.type === 'file' && pictureSrc(n.content));
    const filmStep = (d) => { const l = filmPics(); if (l.length) view.select([l[(l.findIndex((n) => n.id === filmNode()?.id) + d + l.length) % l.length].id]); };
    const filmNode = () => { const one = selectedNodes(), l = filmPics(); return one.length ? l.find((n) => n.id === one[0].id) : l[0]; };
    function paintFilm() {
      const on = mode === 'filmstrip' && at !== COMPUTER; film.hidden = !on;
      if (!on) { film.replaceChildren(); return; }
      const n = filmNode(), many = filmPics().length > 1, btn = (ic, label, fn, off) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, disabled: off, onclick: fn }, icon(ic, 20));
      if (film.dataset.id === (n?.id || '-') && film.childElementCount) return;
      film.dataset.id = n?.id || '-';
      film.replaceChildren(h('div', { class: 'film-view' }, n ? h('img', { src: pictureSrc(n.content), alt: n.name, draggable: false, ondblclick: () => files.open(n) }) : h('p', null, 'No picture selected.')), h('p', { class: 'film-name' }, n ? shownName(n) : ''),
        h('div', { class: 'film-tools' }, btn('back', 'Previous Image', () => filmStep(-1), !many), btn('forward', 'Next Image', () => filmStep(1), !many), btn('viewer', 'Open in the picture viewer', () => files.open(n), !n)));
    }
    function paintPane() {
      const show = paneShown(), folders = treeShown();
      if (tree.el.hidden === folders) { tree.el.hidden = !folders; if (folders) tree.render(); }
      bTree.setAttribute('aria-pressed', String(folders)); side.draw(); for (const [k, b] of [['favorites', bFav], ['history', bHist]]) b.setAttribute('aria-pressed', String(barNow() === k));
      pane.hidden = !show;
      bPane.setAttribute('aria-pressed', String(show));
      if (!show) return;
      const focused = pane.contains(document.activeElement) ? document.activeElement.textContent : null;
      const sel = selectedNodes(), one = sel.length === 1 ? sel[0] : null, ids = sel.map((n) => n.id);
      const link = (label, ic, fn, off) => h('button', { type: 'button', class: 'pane-link', disabled: !!off, onclick: fn }, icon(ic, 16), h('span', null, label));
      const box = (title, ...kids) => h('details', { open: true, class: 'pane-box' }, h('summary', null, title), h('div', null, kids));
      const tasks = inBin() ? [
        link('Empty the Recycle Bin', 'recycle', () => files.emptyBin(), !vfs.children(TRASH).length),
        sel.length ? link(sel.length > 1 ? 'Restore the selected items' : 'Restore this item', 'back', () => files.restore(ids)) : link('Restore all items', 'back', () => files.restore(vfs.children(TRASH).map((n) => n.id)), !vfs.children(TRASH).length),
      ] : sel.length ? [
        one && isZip(one) ? link('Extract all files', 'zip', () => launch('extract', { file: one.id })) : null,
        one ? link(`Rename this ${one.type}`, 'text', () => { view.el.focus(); view.rename(one.id); }, locked()) : null,
        link(one ? `Move this ${one.type}` : 'Move the selected items', 'cut', () => files.sendTo(ids, 'move', win), locked()),
        link(one ? `Copy this ${one.type}` : 'Copy the selected items', 'copy', () => files.sendTo(ids, 'copy', win)),
        one?.type === 'folder' && !one.briefcase ? link('Share this folder', 'folder-shared', () => files.properties([one.id], 'sharing')) : null,
        link(one ? `Delete this ${one.type}` : 'Delete the selected items', 'delete', () => files.remove(ids), locked()),
      ] : [
        link('Make a new folder', 'folder', async () => made(await files.newFolder(at))),
        link('Make a new text file', 'text', async () => made(await files.newText(at))),
        link('Paste', 'paste', paste, !files.canPaste(at)),
      ];
      const places = [['desktop', 'Desktop'], ['documents', 'My Documents'], ['pictures', 'My Pictures'], ['projects', 'My Projects'], ['shared', 'Shared Documents'], [COMPUTER, 'My Computer'], ['network', 'My Network Places'], [TRASH, 'Recycle Bin']].filter(([id]) => id !== at);
      const info = one || nodeAt(at);
      const sysBox = box('System Tasks', link('View system information', 'system', () => launch('system')), link('Search programs and files', 'search', () => launch('search')), link('Change a setting', 'control', () => launch('control')));
      const elsewhere = box('Other Places', places.map(([id, label]) => link(label, id === COMPUTER ? 'computer' : iconFor(vfs.get(id)), () => go(id))));
      if (at === COMPUTER) { const [name, ...rest] = driveDetails(os, page.selected); pane.replaceChildren(sysBox, elsewhere, box('Details', h('p', { class: 'pane-info' }, h('b', null, name), rest.filter(Boolean).map((x) => [h('br'), x])))); } else pane.replaceChildren(...[
        !pictures() ? null : box('Picture Tasks', link('View as a slide show', 'slideshow', () => launch('viewer', { file: (one && pictureSrc(one.content) ? one : filmPics()[0]).id, slides: true }), !filmPics().length),
          one && pictureSrc(one.content) ? null : link('Print pictures', 'print', () => { const ids = view.selected().filter((id) => pictureSrc(vfs.get(id)?.content)); launch('photoprint', { folder: at, files: ids }); }),
          one || at === TRASH ? null : link('Get pictures from a camera', 'camera', () => launch('camera')),
          link('Make a web slide show', 'webpage', () => launch('slidewizard', { folder: at, files: view.selected().filter((id) => pictureSrc(vfs.get(id)?.content)) })),
          one && pictureSrc(one.content) ? [link('Print this picture', 'print', () => launch('photoprint', { files: [one.id] })), link('Set as desktop background', 'display', () => os.wallpaper.useImage(pictureSrc(one.content)))] : null),
        kindHere().tasks !== 'music' ? null : box('Music Tasks', link(sel.some(isSong) ? 'Play selection' : 'Play all', 'media', () => launch('media', { songs: (sel.some(isSong) ? sel : listing()).filter(isSong).map((n) => n.id) }), !listing().some(isSong))),
        at !== 'network' ? null : box('Network Tasks', link('Add a network place', 'link', () => launch('addplace')), link('View network connections', 'network', () => launch('netconn')), link('Set up a home or small office network', 'netsetup', () => launch('netsetup')), link('View workgroup computers', 'computer', () => launch('workgroup'))),
        !bag() ? null : box('Briefcase Tasks', link('Update all items', 'refresh', () => files.updateBriefcase([bag()], win), !vfs.children(bag()).length), !sel.some((n) => n.twin) ? null : link(one ? 'Update this item' : 'Update the selected items', 'transfer', () => files.updateBriefcase(ids, win))),
        box(inBin() ? 'Recycle Bin Tasks' : 'File and Folder Tasks', tasks),
        elsewhere,
        box('Details', h('p', { class: 'pane-info' }, h('b', null, sel.length > 1 ? `${sel.length} items selected` : nameOf(info)), sel.length > 1 ? null : [h('br'), kindOf(info), info.type === 'file' ? [h('br'), formatBytes(vfs.size(info.id)), h('br'), `Modified ${formatDate(info.modified)}`, dimensions(info) ? [h('br'), `Dimensions: ${dimensions(info)}`] : null, info.info?.title ? [h('br'), `Title: ${info.info.title}`] : null, info.info?.author ? [h('br'), `Author: ${info.info.author}`] : null] : null, bag() && one ? [h('br'), `Status: ${syncOf(one)}`] : null, info.from ? [h('br'), `From ${info.from.path}`] : null]))].filter(Boolean));
      if (focused) [...pane.querySelectorAll('button')].find((b) => b.textContent === focused)?.focus();
    }

    addr.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { addr.value = addressOf(at); addr.select(); }
      if (e.key !== 'Enter') return;
      e.preventDefault(); // or this same key press would also press OK on an error it opens
      visit();
    });
    function visit(typed = addr.value) {
      const v = typed.trim(); if (v === addressOf(at)) { (at === COMPUTER ? page : view.el).focus(); return; }
      if (/^(https?:\/\/|www\.)/i.test(v)) { launch('browser', { url: v }); addr.value = addressOf(at); return; }
      if (/^control panel$/i.test(v)) { launch('control'); addr.value = addressOf(at); return; }
      if (/^(\\\\|\/\/)[^\\/]/.test(v)) { launch('netshare', { unc: v }); addr.value = addressOf(at); return; }
      const n = /^my computer$/i.test(v) ? computerNode : /^recycle bin$/i.test(v) ? vfs.get(TRASH) : vfs.resolve(v, at === COMPUTER ? ROOT : at);
      if (!n) { os.dialogs.error(`Windows cannot find "${v}". Check the spelling and try again.`, 'Address Bar', win); return; }
      if (n.type === 'folder') { go(n.id); (at === COMPUTER ? page : view.el).focus(); } else { files.open(n); addr.value = addressOf(at); }
    }
    addr.addEventListener('focus', () => addr.select());

    const openFavorite = (f) => (isPlace(f.url) ? visit(f.url) : launch('browser', { url: f.url })), toItems = (list) => list.map((f) => ({ label: f.name.replace(/&/g, '&&'), icon: f.icon || favIcon(f.url), action: () => openFavorite(f) }));
    const addHere = () => { if (at !== COMPUTER && !inBin()) addFavorite(os, win, { url: pathOf(at), title: nameOf(nodeAt(at)), what: 'folder' }); };
    const favorites = () => [{ label: '&Add to Favorites...', disabled: at === COMPUTER || inBin(), action: addHere }, { label: '&Organize Favorites...', action: () => organizeFavorites(os, win) }, { sep: true }, ...toItems(builtIn()), ...(ownFavorites().length ? [{ sep: true }, ...toItems(ownFavorites())] : [])];
    win.branded = true;
    const menus = () => {
      const sel = selectedNodes(), any = sel.length > 0, one = sel.length === 1, ids = sel.map((n) => n.id);
      return [
        { label: '&File', items: [
          { label: '&Open', disabled: !any && !page.selected, action: () => (at === COMPUTER ? page.openSelected() : view.openSelection()) }, { label: 'Ne&w', disabled: inBin() || at === COMPUTER, items: () => files.newMenu(at, made) }, { sep: true },
          inBin() ? null : { label: 'Se&nd To', disabled: !any, items: () => files.sendMenu(ids, (n) => { if (n) view.select([n.id]); }) }, inBin() ? { label: 'R&estore', disabled: !any, action: () => files.restore(ids) } : { label: 'Create &Shortcut', disabled: !one, action: () => files.shortcutTo(ids[0]) },
          { label: '&Delete', shortcut: 'Del', disabled: !any || locked(), action: () => files.remove(ids) }, { label: 'Rena&me', shortcut: 'F2', disabled: !one || locked() || inBin(), action: () => view.rename(ids[0]) },
          { label: 'P&roperties', action: () => (at === COMPUTER && !page.selected?.id ? launch('system') : files.properties(at === COMPUTER ? page.selected.id : any ? ids : at)), disabled: !!page.selected?.empty }, { sep: true }, { label: '&Close', action: () => win.close() }] },
        { label: '&Edit', items: [
          { label: files.undoLabel, shortcut: 'Ctrl+Z', disabled: !files.canUndo(), action: () => files.undo() }, { sep: true },
          { label: 'Cu&t', icon: 'cut', shortcut: 'Ctrl+X', disabled: !any || locked() || inBin(), action: () => files.cut(ids) }, { label: '&Copy', icon: 'copy', shortcut: 'Ctrl+C', disabled: !any || inBin(), action: () => files.copy(ids) },
          { label: '&Paste', icon: 'paste', shortcut: 'Ctrl+V', disabled: !files.canPaste(at), action: paste }, { sep: true },
          { label: 'Copy to &Folder...', disabled: !any || inBin(), action: () => files.sendTo(ids, 'copy', win) }, { label: 'Mo&ve to Folder...', disabled: !any || locked() || inBin(), action: () => files.sendTo(ids, 'move', win) }, { sep: true },
          { label: 'Select &All', shortcut: 'Ctrl+A', disabled: at === COMPUTER, action: () => { view.el.focus(); view.selectAll(); } },
          { label: '&Invert Selection', disabled: at === COMPUTER, action: () => { const cur = new Set(view.selected()); view.select(view.ids().filter((id) => !cur.has(id))); } }] },
        { label: '&View', items: [{ label: '&Toolbars', items: () => toolbar.menu() }, bar(['explorerStatus', 'Status &Bar']), { label: 'Task &Pane', checked: paneShown(), action: togglePane }, { label: '&Explorer Bar', disabled: os.wm.compact, items: [{ label: '&Search', icon: 'search', shortcut: 'F3', action: () => launch('search') }, ...[['favorites', '&Favorites', 'Ctrl+I'], ['history', '&History', 'Ctrl+H'], ['folders', 'F&olders', '']].map(([k, label, shortcut]) => ({ label, shortcut, checked: k === 'folders' ? treeShown() : barNow() === k, action: () => showBar(k) }))] }, { sep: true }, ...viewItems(), { sep: true }, { label: 'Arrange &Icons By', items: sortItems }, { sep: true },
          { label: '&Choose Details...', action: chooseDetails }, { label: 'C&ustomize This Folder...', disabled: at === COMPUTER || at === ROOT || inBin() || !!nodeAt(at)?.system, action: () => files.properties(at, 'custom') }, { sep: true },
          { label: 'G&o To', items: [{ label: '&Back', shortcut: 'Alt+Left', disabled: bBack.disabled, action: goBack }, { label: '&Forward', shortcut: 'Alt+Right', disabled: bFwd.disabled, action: goForward }, { label: '&Up One Level', disabled: bUp.disabled, action: goUp }, { sep: true }, ...PLACES.map(([id, label]) => ({ label, icon: placeIcon(id), radio: id === at, action: () => go(id) }))] },
          { label: '&Refresh', shortcut: 'F5', action: refresh }] },
        { label: 'F&avorites', items: favorites },
        bag() ? { label: '&Briefcase', items: [{ label: '&Update All...', icon: 'refresh', disabled: !vfs.children(bag()).length, action: () => files.updateBriefcase([bag()], win) }, { label: 'Update &Selection...', disabled: !any, action: () => files.updateBriefcase(ids, win) }, { sep: true }, { label: 'Split From &Original', disabled: !sel.some((n) => n.twin), action: () => { split(vfs, ids); os.announce('The copy no longer has an original.'); } }] } : null,
        { label: '&Tools', items: [{ label: '&Search...', icon: 'search', action: () => launch('search') }, { label: 'Disk &Cleanup...', icon: 'cleanup', action: () => launch('cleanup') }, { sep: true }, { label: 'Folder &Options...', action: () => launch('folderopts', at === COMPUTER ? {} : { view: mode }) }] },
        { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }, { sep: true }, { label: '&About Windows', action: () => launch('winver') }] },
      ].filter(Boolean);
    };
    let bagMenu = !!bag(); win.setMenu(menus); // the Briefcase menu is only there inside one
    win.keys({
      Backspace: (e) => { if (e.target !== view.el && !page.el.contains(e.target) && !tree.el.contains(e.target)) return false; goUp(); }, 'Alt+ArrowLeft': goBack, 'Alt+ArrowRight': goForward, 'Alt+ArrowUp': goUp, F5: refresh,
      'Alt+D': () => addr.focus(), 'Mod+I': () => (os.wm.compact ? false : showBar('favorites')), 'Mod+H': () => (os.wm.compact ? false : showBar('history')), F3: () => launch('search'), F4: () => (addrBar.hidden ? false : addrDrop.click()),
    });
    s.on(settings, 'explorerPane', paintPane); s.on(settings, 'showHidden', refresh); for (const k of ['pathInTitle', 'pathInAddress', 'hideExt']) s.on(settings, k, () => { delete film.dataset.id; paint(); }); for (const k of ['explorerFolders', 'explorerBar', 'webFavorites', 'webHistory']) s.on(settings, k, paintPane);
    s.on(window, 'resize', () => { if (pane.hidden === paneShown()) paintPane(); });
    s.on(sizes, 'sized', (id) => { if (at !== COMPUTER && view.selected().includes(id)) paintPane(); });
    s.on(os.bus, 'clipboard', () => { paintPane(); toolbar.refresh(); });
    s.on(vfs, 'change', () => { if (treeShown()) tree.render(); if (!exists(at)) show(vfs.has('documents') ? 'documents' : ROOT); else { newKind(); paint(); } });
    win.resume = () => ({ folder: at });
    win.on('args', (a) => { if (a.folder) go(a.folder); });

    win.body.classList.add('explorer');
    const one = (id, label, ic, el, can) => ({ id, label, icon: ic, els: [el].flat(), can }), act = (id, label, ic, fn, can, word) => one(id, label, ic, barButton(label, ic, fn, word), can);
    const ids = () => (at === COMPUTER ? [] : view.selected()), some = () => ids().length > 0, free = () => some() && !locked();
    const toolbar = customBar(os, win, { key: 'explorerButtons', label: 'Navigation', tail: [bPane], bars: () => [['explorerToolbar', '&Standard Buttons'], ['explorerAddress', '&Address Bar']].map(bar), buttons: [
      one('back', 'Back', 'back', [bBack, bBackTo]), one('forward', 'Forward', 'forward', [bFwd, bFwdTo]), one('up', 'Up', 'up', bUp), one('search', 'Search', 'search', bFind), one('folders', 'Folders', 'folder-open', bTree),
      one('views', 'Views', 'pictures', barButton('Views', 'pictures', (e) => os.menu(viewItems, { anchor: e.currentTarget, side: 'below' }, { label: 'View' }), 'Views', { menu: true })),
      act('moveto', 'Move To', 'transfer', () => files.sendTo(ids(), 'move', win), () => free() && !inBin()), act('copyto', 'Copy To', 'folder', () => files.sendTo(ids(), 'copy', win), () => some() && !inBin()), act('delete', 'Delete', 'delete', () => files.remove(ids()), free), act('undo', 'Undo', 'rotate-ccw', () => files.undo(), () => files.canUndo()),
      act('cut', 'Cut', 'cut', () => files.cut(ids()), () => free() && !inBin()), act('copy', 'Copy', 'copy', () => files.copy(ids()), () => some() && !inBin()), act('paste', 'Paste', 'paste', () => paste(), () => files.canPaste(at)),
      one('favorites', 'Favorites', 'star', bFav), one('history', 'History', 'datetime', bHist), act('refresh', 'Refresh', 'refresh', () => refresh()), act('home', 'Home', 'home', () => launch('browser')), act('props', 'Properties', 'info', () => (at === COMPUTER ? launch('system') : files.properties(some() ? ids() : at))), act('options', 'Folder Options', 'settings', () => launch('folderopts', at === COMPUTER ? {} : { view: mode }), null, 'Options'),
    ] });
    const addrBar = h('div', { class: 'addressbar' }, h('span', { 'aria-hidden': 'true' }, 'Address'), h('div', { class: 'addr-box' }, addrIcon, addr, addrDrop), h('button', { type: 'button', class: 'tool-btn go-btn', onclick: () => visit() }, icon('go', 18), h('span', null, 'Go')));
    for (const k of ['explorerToolbar', 'explorerAddress', 'explorerStatus']) s.on(settings, k, paintBars);
    paintBars();
    win.body.append(toolbar.el, addrBar, h('div', { class: 'explorer-main' }, pane, tree.el, side.el, h('div', { class: 'explorer-files' }, film, view.el, page.el, mark)), status);
    tree.el.hidden = true; if (at === COMPUTER) page.el.querySelector('.drive').dataset.autofocus = ''; else view.el.dataset.autofocus = '';
    show(at);
  },
});
