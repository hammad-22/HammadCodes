// Internet Explorer. Sites that let themselves be framed show in the window. Most refuse, and a
// page cannot tell when that happens, so the others open at once in a tab of the visitor's own
// browser. With a year chosen, every address shows here as the Internet Archive kept it.
import { wording } from '../core/policy.js';
import { fullScreenOf } from '../shell/fullscreen.js';
import { register, launch } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { HOME, BLANK, YEARS, inYear, isWords, normalizeUrl, searchFor, showsHere } from '../core/web-address.js';
import { isPlace, visit, prune, recentAddresses } from '../core/web-log.js';
import { addFavorite, organizeFavorites, sideBar, builtIn, placeIcon, ownFavorites, openOptions } from './internet.js';
import { download, h } from '../core/util.js';
import { extOf } from '../core/vfs.js';
import { besides, isPageName, openPage } from '../core/local-page.js';
import { ZONES, complete, permits, zoneOf } from '../core/web-zones.js';
import { findOnPage, linksBar, pageProperties, printable, searchBar } from './browser-extras.js';
import { TEXT_SIZES, lookRules } from '../core/web-look.js';
import { barButton, customBar } from '../shell/toolbar.js';
import { suggest } from '../shell/suggest.js';
import { icon } from '../core/icons.js';
import { projects, links, person } from '../content.js';
import { play } from '../core/sound.js';
/** Group Policy can add who provides it. */
const brandName = () => `Microsoft Internet Explorer${wording('ieTitle') ? ` provided by ${wording('ieTitle')}` : ''}`;

/** Sites of the time, for the home page. */
const THEN = [['Yahoo!', 'http://www.yahoo.com/'], ['Google', 'http://www.google.com/'], ['MSN', 'http://www.msn.com/'], ['eBay', 'http://www.ebay.com/'], ['Amazon', 'http://www.amazon.com/'], ['Apple', 'http://www.apple.com/'], ['Neopets', 'http://www.neopets.com/'], ['Miniclip', 'http://www.miniclip.com/']];
/** Opens a page in the visitor's own browser. False when that browser held it back. */
function newTab(url) { const w = window.open(url, '_blank'); if (!w) return false; try { w.opener = null; } catch { /* already another site */ } return true; }

register({
  id: 'browser', name: 'Internet Explorer', icon: 'browser', category: 'Accessories', width: 820, height: 580, minWidth: 300, minHeight: 260, keywords: 'internet web browser site',
  open(win, args, os) {
    const s = win.scope;
    const back = [], ahead = [], { vfs } = os;
    // Pages on this computer are known by their path, as in C:\\My Documents\\page.htm.
    const isLocal = (url) => /^[a-z]:\\/i.test(url || ''), isWeb = () => /^https?:/i.test(at || '');
    let titleOf = '';
    let at = null, stopWait = null, year = 0; const here = new Set(); // hosts that were asked to show in the window anyway
    const bBack = barButton('Back', 'back', () => move(back, ahead), 'Back', { always: true }), bFwd = barButton('Forward', 'forward', () => move(ahead, back));
    const named = (url) => (url === HOME ? 'Home' : url === BLANK ? 'Blank page' : isLocal(url) ? (url === at && titleOf) || url.split('\\').pop() : project(url)?.name || project(url)?.label || new URL(url).hostname);
    /** The arrow beside Back or Forward: the last pages, nearest first. */
    const trail = (label, from, to) => h('button', { type: 'button', class: 'tool-btn tool-drop desk-only', 'aria-label': label, title: label, 'aria-haspopup': 'menu', onclick: (e) => os.menu(() => from.map((url, i) => ({ label: named(url), action: () => { const moved = from.splice(i); moved.shift(); to.push(at, ...moved.reverse()); play('click'); show(url); } })).slice(-9).reverse(), { anchor: e.currentTarget, side: 'below' }, { label }) });
    const bBackTo = trail('Recent pages to go back to', back, ahead), bFwdTo = trail('Recent pages to go forward to', ahead, back);
    let bar = os.wm.compact ? '' : settings.get('webBar');
    const showBar = (kind) => { bar = bar === kind ? '' : kind; if (!os.wm.compact) settings.set('webBar', bar); side.draw(); paintBars(); if (bar === 'search') search.focus(); else if (!bar) (view.querySelector('button, a, iframe') || addr).focus(); };
    const add = () => (!isWeb() && !isLocal(at) ? null : addFavorite(os, win, { url: at, title: named(at) }));
    const organize = () => organizeFavorites(os, win);
    const visitFrom = (url) => { if (os.wm.compact) { bar = ''; side.draw(); paintBars(); } go(url); }, search = searchBar({ vfs, go: visitFrom });
    const side = sideBar({ kind: () => bar, search, go: visitFrom, close: () => showBar(bar), add, organize });
    const addr = h('input', { class: 'field', type: 'text', inputmode: 'url', 'aria-label': 'Address', 'data-autofocus': '', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    const view = h('div', { class: 'web-view' });
    const status = h('div', { class: 'statusbar', role: 'status' }, h('span', null, 'Done'), h('span', { class: 'zone' }, icon('browser', 16), h('span', null, ' Internet')));
    const ext = h('a', { class: 'btn small', target: '_blank', rel: 'noopener' }, 'Open in new tab');
    const today = h('button', { type: 'button', class: 'btn small', onclick: () => { year = 0; show(at, { open: true }); } }, 'Back to today'), note = h('div', { class: 'web-note' }, icon('info', 16), h('span'), today, ext);
    const project = (url) => projects.find((p) => url.replace(/\/$/, '') === p.url) || links.find((l) => url.replace(/\/$/, '') === l.url);

    function home() {
      return h('div', { class: 'web-home scroll' }, h('header', null, icon('logo', 48), h('div', null, h('h1', null, person.name), h('p', null, 'Projects and links'))),
        h('div', { class: 'web-cards' }, projects.map((p) => h('button', { type: 'button', class: 'web-card', onclick: () => go(p.url) }, icon(p.icon, 48), h('b', null, p.name), h('small', null, p.site), h('span', null, p.blurb)))),
        h('h2', null, 'Elsewhere'), h('div', { class: 'web-links' }, links.map((l) => h('a', { class: 'big-link', href: l.url, target: l.id === 'email' ? null : '_blank', rel: 'noopener' }, icon(l.icon, 24), h('span', null, h('b', null, l.label), h('small', null, l.text))))),
        h('h2', null, 'The web in 2003'), h('p', null, 'These open here as they looked then, from the Internet Archive.'), h('div', { class: 'web-then' }, THEN.map(([name, url]) => h('button', { type: 'button', class: 'inline-link', onclick: () => { year = 2003; go(url); } }, name))));
    }
    /** What the window shows for a page that is not in it. */
    function outside(url, why, again) {
      const p = project(url), host = new URL(url).hostname;
      return h('div', { class: 'web-blocked scroll' }, icon(p?.icon || 'browser', 48), h('h1', null, p ? p.name || p.label : host), h('p', { role: 'status' }, why), p?.blurb ? h('p', { class: 'selectable' }, p.blurb) : null, h('a', { class: 'btn primary', href: url, target: '_blank', rel: 'noopener' }, again ? `Open ${host} again` : `Open ${host} in a new tab`),
        h('p', { class: 'web-ways' }, p ? null : h('button', { type: 'button', class: 'inline-link', onclick: () => { year = 2003; show(at); } }, 'See it as it was in 2003'), here.has(host) || p ? null : h('button', { type: 'button', class: 'inline-link', onclick: () => { here.add(host); show(at); } }, 'Try it in this window'), h('button', { type: 'button', class: 'inline-link', onclick: () => go(HOME) }, 'Back to the home page')));
    }
    /** The zone of the page, at the right of the status bar. */
    function paintZone() { const z = isWeb() ? ZONES.find(([id]) => id === zoneOf(new URL(at).hostname, settings.get('webSites'))) : ZONES[0]; status.querySelector('.zone').replaceChildren(icon(isLocal(at) ? 'computer' : z[2], 16), h('span', null, isLocal(at) ? ' My Computer' : ` ${z[1]}`)); }
    function show(url, { open = false } = {}) {
      stopWait?.();
      stopWait = null;
      at = url; titleOf = '';
      addr.value = url;
      win.setTitle(`${named(url)} - ${brandName()}`);
      bBack.disabled = !back.length;
      bFwd.disabled = !ahead.length;
      bBackTo.disabled = bBack.disabled; bFwdTo.disabled = bFwd.disabled;
      note.hidden = true; tools.refresh();
      paintZone();
      if (url === HOME) { view.replaceChildren(home()); status.firstChild.textContent = 'Done'; return; }
      if (url === BLANK) { view.replaceChildren(); status.firstChild.textContent = 'Done'; return; }
      if (isLocal(url)) { local(url); return; }
      settings.set('webHistory', visit(settings.get('webHistory'), url, named(url), settings.get('webDays')));
      const host = new URL(url).hostname;
      const then = year && !project(url) && !/(^|\.)archive\.org$/i.test(host);
      if (navigator.onLine === false) { view.replaceChildren(outside(url, 'You appear to be offline. Check your connection, then press Refresh.')); status.firstChild.textContent = 'Offline'; return; }
      if (!then && !showsHere(host) && !here.has(host) && zoneOf(host, settings.get('webSites')) !== 'trusted') { const did = open && newTab(url); view.replaceChildren(outside(url, did ? 'This page is open in a new tab of your browser.' : 'This page opens in a new tab of your browser.', did)); status.firstChild.textContent = did ? 'Opened in a new tab' : 'Done'; return; }
      const frame = h('iframe', { src: then ? inYear(url, year) : url, title: host, sandbox: permits(settings.get('webLevels')[zoneOf(host, settings.get('webSites'))], settings.get('webPopups')), referrerpolicy: 'no-referrer' });
      note.hidden = !then && (!settings.get('webNote') || /(^|\.)(wiki\w+|archive)\.org$/i.test(host));
      note.querySelector('span').textContent = then ? `${host} as it was around ${year}, kept by the Internet Archive.` : `Is ${host} blank? It is one click away in a tab of its own.`;
      ext.href = url; today.hidden = !then;
      status.firstChild.textContent = `Opening ${host}...`;
      frame.addEventListener('load', () => { stopWait?.(); if (frame.isConnected) status.firstChild.textContent = 'Done'; });
      stopWait = s.timeout(() => { view.replaceChildren(outside(url, `${host} is taking a long time to answer.`)); note.hidden = true; status.firstChild.textContent = 'Done'; }, then ? 40_000 : 15_000);
      view.replaceChildren(frame);
    }
    const missing = (text) => { view.replaceChildren(h('div', { class: 'web-blocked scroll' }, icon('warning', 48), h('h1', null, 'The page cannot be displayed'), h('p', null, text), h('button', { type: 'button', class: 'inline-link', onclick: () => go(HOME) }, 'Back to the home page'))); status.firstChild.textContent = 'Done'; };
    /** A page from the disk runs in a closed box: its own scripts work, but it cannot reach this desktop or the network. */
    async function local(url) {
      const node = vfs.resolve(url); if (node?.type !== 'file') { missing('The file may have been moved, renamed or deleted.'); return; }
      status.firstChild.textContent = `Opening ${node.name}...`;
      let page; try { page = await openPage(vfs, node, { look: lookRules(settings.get('webLook'), settings.get('webText')) }); } catch (e) { console.warn(e); if (at === url && !win.closed) missing('The page or something it uses could not be read.'); return; }
      if (at !== url || win.closed) return;
      titleOf = page.title.slice(0, 200); win.setTitle(`${titleOf} - ${brandName()}`);
      const frame = h('iframe', { title: titleOf, sandbox: 'allow-scripts', referrerpolicy: 'no-referrer' }); frame.srcdoc = page.html;
      frame.addEventListener('load', () => { if (frame.isConnected) status.firstChild.textContent = 'Done'; }); view.replaceChildren(frame);
    }
    s.on(window, 'message', (e) => {
      const frame = view.querySelector('iframe'), href = e.data?.xpLink; if (!isLocal(at) || !frame || e.source !== frame.contentWindow || typeof href !== 'string') return;
      const from = vfs.resolve(at), to = from && besides(vfs, from, href); if (to && isPageName(to.name)) go(vfs.path(to.id)); else if (to && !to.app && !['bat', 'cmd', 'sys'].includes(extOf(to.name))) os.files.open(to); else if (/^https?:/i.test(href)) go(href); else if (/^mailto:/i.test(href)) launch('compose'); else os.dialogs.error(`Cannot find "${href.slice(0, 200)}".`, 'Internet Explorer', win);
    });
    /** A typed path, file: address or web address, made ready to show. */
    const place = (raw) => { const t = String(raw || '').trim().replace(/^file:\/*(?=[a-z]:)/i, ''); if (!/^[a-z]:[\\/]/i.test(t)) return normalizeUrl(raw); let n = null; try { n = vfs.resolve(decodeURI(t)) || vfs.resolve(t); } catch { n = vfs.resolve(t); } return n?.type === 'file' && isPageName(n.name) ? vfs.path(n.id) : null; };
    const openLocal = async () => { const r = await os.dialogs.file({ mode: 'open', owner: win, folder: isLocal(at) ? vfs.resolve(at)?.parent : undefined, filters: [{ label: 'Web pages (*.htm, *.html)', exts: ['htm', 'html'] }] }); if (r && !win.closed) go(vfs.path(r.node.id)); };
    const saveAs = async () => { const n = vfs.resolve(at); if (n) download(n.name, new Blob([(await openPage(vfs, n, { links: false })).html], { type: 'text/html' })); };
    const isHome = () => at === HOME, readable = () => isHome() || isLocal(at);
    async function print() { if (isHome()) { os.print(h('article', { class: 'print-page' }, h('h1', null, person.name), projects.map((p) => [h('h2', null, p.name), h('p', null, p.site), h('p', null, p.blurb)]), h('h2', null, 'Elsewhere'), h('ul', null, links.map((l) => h('li', null, `${l.label}: ${l.text}`)))), `${person.name}: projects and links`); return; } const n = isLocal(at) && vfs.resolve(at); if (n) { const page = await openPage(vfs, n, { links: false }); if (!win.closed) os.print(printable(page.html), page.title); } }
    const find = () => { if (readable()) findOnPage(os, win, view); }, properties = () => { const n = isLocal(at) ? vfs.resolve(at) : null; pageProperties(os, win, { title: named(at), address: at, node: n, ic: n ? 'webpage' : 'browser', kind: isWeb() ? 'Web page' : 'HTML Document', zone: status.querySelector('.zone').textContent.trim() }); };
    const sendLink = () => launch('compose', { to: '', subject: named(at), body: at }), toDesktop = () => { const n = vfs.create('desktop', { name: `${named(at).replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 60) || 'Web page'}.url`, content: at }, { unique: true }); status.firstChild.textContent = `"${n.name}" is on the desktop.`; };
    const sendItems = () => [{ label: '&Link by E-mail...', icon: 'mail', disabled: !isWeb(), action: sendLink }, { label: '&Shortcut to Desktop', icon: 'desktop', disabled: !isWeb(), action: toDesktop }];
    const fullScreen = fullScreenOf(win, () => paintBars());
    const source = () => { const n = vfs.resolve(at); if (n) launch(settings.get('webEditor'), { file: n.id }, { force: true }); };
    function go(raw) {
      const folder = isPlace(raw) && vfs.resolve(raw); if (folder?.type === 'folder') { os.files.open(folder); return; }
      if (isWords(raw) && !/^(hammad:\/\/)?home$/i.test(String(raw).trim())) raw = searchFor(String(raw).trim());
      const url = place(raw);
      if (!url) { os.dialogs.error(`"${String(raw).slice(0, 200)}" is not a web address this browser can open. Try something like rentback.nyc.`, 'Internet Explorer', win).then(() => { addr.focus(); addr.select(); }); return; }
      if (at && at !== url) { back.push(at); ahead.length = 0; }
      if (settings.get('webClick')) play('click');
      show(url, { open: true });
    }
    function move(from, to) { if (!from.length) return; to.push(at); play('click'); show(from.pop()); }
    const stop = () => { stopWait?.(); const f = view.querySelector('iframe'); if (f && status.firstChild.textContent !== 'Done') { view.replaceChildren(outside(at, 'Loading was stopped.')); note.hidden = true; status.firstChild.textContent = 'Stopped'; } };
    addr.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(addr.value); } else if (e.key === 'Escape') { addr.value = at; addr.select(); } });
    // The click that enters the bar selects the whole address; a second one places the cursor.
    let entering = false; addr.addEventListener('pointerdown', () => { entering = document.activeElement !== addr; }); addr.addEventListener('focus', () => addr.select());
    addr.addEventListener('click', () => { if (entering && addr.selectionStart === addr.selectionEnd) addr.select(); entering = false; });
    const known = () => [...builtIn(), ...ownFavorites(), ...settings.get('webHistory').map((v) => ({ url: v.url, name: v.title }))];
    const hints = suggest(addr, s, { find: (t) => (settings.get('webComplete') ? complete(t, known()) : []), go: (url) => go(url) });

    const toItems = (list) => list.map((f) => ({ label: f.name.replace(/&/g, '&&'), icon: f.icon || placeIcon(f.url), action: () => go(f.url) }));
    const favorites = () => [{ label: '&Add to Favorites...', shortcut: 'Ctrl+D', disabled: !isWeb() && !isLocal(at), action: add }, { label: '&Organize Favorites...', action: organize }, { sep: true }, ...toItems(builtIn()), ...(ownFavorites().length ? [{ sep: true }, ...toItems(ownFavorites())] : [])];
    const setYear = (y) => { year = y; if (isWeb()) show(at); else status.firstChild.textContent = y ? `Addresses you type now open as they were in ${y}.` : 'Addresses open as they are today.'; };
    const goHome = () => go(settings.get('webHome'));
    const recent = () => { const list = recentAddresses(settings.get('webHistory')); return [{ label: HOME, icon: 'home', action: () => go(HOME) }, ...list.map((url) => ({ label: url.length > 70 ? `${url.slice(0, 69)}\u2026` : url, icon: 'link', action: () => go(url) }))]; };
    const addrDrop = h('button', { type: 'button', class: 'addr-drop', 'aria-label': 'Recent addresses', 'aria-haspopup': 'menu', onclick: () => os.menu(recent, { anchor: addr, side: 'below' }, { label: 'Recent addresses' }) });
    const mailItems = () => [{ label: 'Read &Mail', icon: 'mail', action: () => launch('mail') }, { label: '&New Message...', action: () => launch('compose', {}, { force: true }) }, { label: 'Send a &Link...', disabled: !isWeb(), action: sendLink }];
    win.branded = true;
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Open...', shortcut: 'Ctrl+O', action: openLocal }, { label: `&Edit with ${settings.get('webEditor') === 'wordpad' ? 'WordPad' : 'Notepad'}`, disabled: !isLocal(at), action: source }, { label: 'Save &As...', disabled: !isLocal(at), action: saveAs }, { sep: true }, { label: '&New', items: [{ label: '&Window', action: () => launch('browser', at === HOME ? {} : { url: at }, { force: true }) }, { label: '&Message', icon: 'mail', action: () => launch('compose', {}, { force: true }) }] }, { label: '&Print...', shortcut: 'Ctrl+P', icon: 'print', disabled: !readable(), action: print }, { label: 'Sen&d', items: sendItems }, { label: 'P&roperties', action: properties }, { sep: true }, { label: 'Open in new browser &tab', disabled: !isWeb(), action: () => window.open(at, '_blank', 'noopener') }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Copy address', icon: 'copy', disabled: !isWeb() && !isLocal(at), action: () => navigator.clipboard?.writeText(at).then(() => { status.firstChild.textContent = 'Address copied'; }, () => {}) }, { label: '&Select address', shortcut: 'Ctrl+L', action: () => { settings.set('webAddress', true); addr.focus(); } }, { sep: true }, { label: '&Find (on This Page)...', shortcut: 'Ctrl+F', disabled: !readable(), action: find }] },
      { label: '&View', items: [{ label: '&Back', disabled: !back.length, action: () => move(back, ahead) }, { label: '&Forward', disabled: !ahead.length, action: () => move(ahead, back) }, { label: '&Home', shortcut: 'Alt+Home', action: goHome }, { sep: true },
        { label: '&Toolbars', items: () => tools.menu() }, { label: '&Explorer Bar', items: [{ label: '&Search', shortcut: 'Ctrl+E', checked: bar === 'search', action: () => showBar('search') }, { label: '&Favorites', shortcut: 'Ctrl+I', checked: bar === 'favorites', action: () => showBar('favorites') }, { label: '&History', shortcut: 'Ctrl+H', checked: bar === 'history', action: () => showBar('history') }] }, { label: 'Status &Bar', checked: !status.hidden, action: () => settings.set('webStatus', status.hidden) }, { sep: true }, { label: '&Stop', action: stop }, { label: '&Refresh', shortcut: 'F5', action: () => show(at) }, { sep: true }, { label: '&Year of the Web', items: [{ label: '&Today', radio: !year, action: () => setYear(0) }, { sep: true }, ...YEARS.map((y) => ({ label: String(y), radio: year === y, action: () => setYear(y) }))] }, { label: 'Te&xt Size', items: Object.entries(TEXT_SIZES).map(([id, [label]]) => ({ label, radio: settings.get('webText') === id, action: () => settings.set('webText', id) })) }, { label: 'Sour&ce', disabled: !isLocal(at), action: source }, { sep: true }, { label: 'F&ull Screen', shortcut: 'F11', checked: win.el.classList.contains('web-full'), action: () => fullScreen() }] },
      { label: 'F&avorites', items: favorites },
      { label: '&Tools', items: [{ label: '&Mail and News', items: () => mailItems() }, { label: '&Pop-up Blocker', items: [{ label: settings.get('webPopups') ? 'Turn Off Pop-up &Blocker' : 'Turn On Pop-up &Blocker', action: () => settings.set('webPopups', !settings.get('webPopups')) }, { label: '&Pop-up Blocker Settings...', action: () => launch('inetopt', { tab: 'privacy' }) }] }, { sep: true }, { label: 'Windows &Update', icon: 'restore.update', action: () => launch('wupdate') }, { label: 'Internet &Options...', icon: 'browser', action: openOptions }, { sep: true }, { label: '&Control Panel...', icon: 'control', action: () => launch('control') }] },
      { label: '&Help', items: [{ label: '&Why do some sites open in a new tab?', action: () => os.dialogs.alert({ title: 'Internet Explorer', owner: win, text: 'Most large sites tell browsers not to show them inside another page, as a safety measure. Those open in a new tab of your own browser.\n\nTo see almost any site right here, open the View menu, choose Year of the Web and pick a year. The Internet Archive keeps old copies.' }) }] },
    ]);
    win.keys({ F11: () => fullScreen(), 'Mod+F': find, 'Mod+P': () => { if (readable()) print(); }, 'Mod+E': () => showBar('search'), F5: () => show(at), 'Mod+R': () => show(at), 'Alt+ArrowLeft': () => move(back, ahead), 'Alt+ArrowRight': () => move(ahead, back), 'Mod+L': () => addr.focus(), 'Mod+O': openLocal, 'Mod+D': add, 'Mod+I': () => showBar('favorites'), 'Mod+H': () => showBar('history'), 'Alt+Home': goHome, F4: () => addrDrop.click() });
    win.address = () => at;
    win.on('args', (a) => { const n = a.file && vfs.get(a.file); if (n) go(isPageName(n.name) ? vfs.path(n.id) : n.content); else if (a.url) go(a.url); });
    const bSearch = barButton('Search', 'search', () => showBar('search'), 'Search', { always: true }), bFav = barButton('Favorites', 'star', () => showBar('favorites'), 'Favorites', { always: true }), bHist = barButton('History', 'datetime', () => showBar('history'));
    const bMail = barButton('Mail', 'mail', (e) => os.menu(mailItems, { anchor: e.currentTarget, side: 'below' }, { label: 'Mail' }), 'Mail', { menu: true }), bWindow = h('button', { type: 'button', class: 'btn small web-restore', onclick: () => fullScreen(false) }, 'Restore');
    const bGo = h('button', { type: 'submit', class: 'tool-btn', 'aria-label': 'Go' }, icon('go', 18), h('span', null, 'Go'));
    const paintBars = () => { bSearch.setAttribute('aria-pressed', String(bar === 'search')); tools.el.hidden = !settings.get('webTools') && !win.el.classList.contains('web-full'); addrBar.hidden = !settings.get('webAddress'); linkBar.hidden = !settings.get('webLinks'); bFav.setAttribute('aria-pressed', String(bar === 'favorites')); bHist.setAttribute('aria-pressed', String(bar === 'history')); status.hidden = !settings.get('webStatus'); bGo.hidden = !settings.get('webGo'); };
    for (const k of ['webStatus', 'webGo', 'webTools', 'webAddress', 'webLinks']) s.on(settings, k, paintBars);
    for (const k of ['webFavorites', 'webHistory']) s.on(settings, k, side.draw);
    for (const k of ['webSites', 'webLevels', 'webPopups']) s.on(settings, k, paintZone);
    const paintText = () => { view.style.setProperty('--web-text', TEXT_SIZES[settings.get('webText')][1] / 16); }; paintText();
    for (const k of ['webText', 'webLook']) s.on(settings, k, () => { paintText(); if (isLocal(at)) local(at); });
    status.querySelector('.zone').addEventListener('dblclick', () => launch('inetopt', { tab: 'security' }));
    s.on(settings, 'webNote', () => { if (!settings.get('webNote')) note.hidden = true; });
    s.on(settings, 'webDays', () => settings.set('webHistory', prune(settings.get('webHistory'), settings.get('webDays'))));
    const sizeItems = () => Object.entries(TEXT_SIZES).map(([id, [label]]) => ({ label, radio: settings.get('webText') === id, action: () => settings.set('webText', id) }));
    const one = (id, label, ic, el, can) => ({ id, label, icon: ic, els: [el].flat(), can }), drop = (items, label) => (e) => os.menu(items, { anchor: e.currentTarget, side: 'below' }, { label });
    const tools = customBar(os, win, { key: 'webButtons', label: 'Browser', tail: [bWindow], bars: () => [['webTools', '&Standard Buttons'], ['webAddress', '&Address Bar'], ['webLinks', '&Links']].map(([k, label]) => ({ label, checked: settings.get(k), action: () => settings.set(k, !settings.get(k)) })), buttons: [
      one('back', 'Back', 'back', [bBack, bBackTo]), one('forward', 'Forward', 'forward', [bFwd, bFwdTo]), one('stop', 'Stop', 'delete', barButton('Stop', 'delete', stop)), one('refresh', 'Refresh', 'refresh', barButton('Refresh', 'refresh', () => show(at))), one('home', 'Home', 'home', barButton('Home', 'home', goHome)),
      one('search', 'Search', 'search', bSearch), one('favorites', 'Favorites', 'star', bFav), one('history', 'History', 'datetime', bHist), one('mail', 'Mail', 'mail', bMail), one('print', 'Print', 'print', barButton('Print', 'print', print), readable),
      one('find', 'Find on This Page', 'magnifier', barButton('Find on This Page', 'magnifier', find, 'Find'), readable), one('size', 'Text Size', 'fonts', barButton('Text Size', 'fonts', drop(sizeItems, 'Text Size'), 'Size', { menu: true })), one('edit', 'Edit', 'notepad', barButton('Edit', 'notepad', source), () => isLocal(at)), one('full', 'Full Screen', 'best-fit', barButton('Full Screen', 'best-fit', () => fullScreen())), one('props', 'Properties', 'info', barButton('Properties', 'info', properties)),
    ] }), linkBar = linksBar(os, s, go);
    const addrBar = h('form', { class: 'addressbar', onsubmit: (e) => { e.preventDefault(); go(addr.value); } }, h('span', { 'aria-hidden': 'true' }, 'Address'), h('div', { class: 'addr-box' }, h('span', { class: 'addr-icon' }, icon('link', 16)), addr, addrDrop, hints.el), bGo);
    paintBars();
    // The flag waves for as long as the status bar says that a page is opening.
    const watch = new MutationObserver(() => win.wave(/^Opening .*\.\.\.$/.test(status.firstChild.textContent))); watch.observe(status.firstChild, { childList: true, characterData: true, subtree: true }); s.add(() => watch.disconnect());
    win.body.append(tools.el, addrBar, linkBar, note, h('div', { class: 'web-main' }, side.el, view), status);
    side.draw();
    const file = args.file && os.vfs.get(args.file);
    const first = file ? (isPageName(file.name) ? vfs.path(file.id) : normalizeUrl(file.content)) : place(args.url);
    show(first || settings.get('webHome'), { open: !!first });
    if (file && !first) os.dialogs.error(`The shortcut "${file.name}" does not contain a web address.`, 'Internet Explorer', win);
  },
  exts: ['url', 'htm', 'html'],
});
