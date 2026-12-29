// Internet Options, and the Favorites and History bars of Internet Explorer.
import { register, launch } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { projects, links } from '../content.js';
import { byDay, isPlace, MAX_FAVORITES } from '../core/web-log.js';
import { HOME, normalizeUrl } from '../core/web-address.js';
import { LEVELS, MAX_SITES, USUAL, ZONES, hostOf } from '../core/web-zones.js';
import { LOOK, PAGE_FONTS, PLAIN_FONTS } from '../core/web-look.js';
import { sheet } from './control.js';

const btn = (label, fn, props = {}) => h('button', { type: 'button', class: 'btn', onclick: fn, ...props }, label);
const group = (title, ...kids) => h('fieldset', null, h('legend', null, title), kids);

/** Everything on the Favorites menu and bar: Hammad's links first, then the visitor's own. */
export const ownFavorites = () => settings.get('webFavorites');
export const builtIn = () => [...projects.map((p) => ({ name: p.name, url: p.url, icon: p.icon })), ...links.filter((l) => l.id !== 'email').map((l) => ({ name: l.label, url: l.url, icon: l.icon }))];

export const placeIcon = (url) => (!isPlace(url) ? 'link' : /\.html?$/i.test(url) ? 'webpage' : 'folder');

export async function addFavorite(os, owner, { url, title, what = 'page' }) {
  const name = await os.dialogs.modal({ title: 'Add Favorite', owner, width: 360, build(win, done) {
    const field = h('input', { class: 'field', id: `fav-${win.id}`, value: title.slice(0, 80), maxLength: 80, autocomplete: 'off', 'data-autofocus': '' });
    const form = h('form', { onsubmit: (e) => { e.preventDefault(); if (field.value.trim()) done(field.value.trim()); } },
      h('div', { class: 'fav-add' }, icon('star', 32), h('div', null, h('p', null, `Windows will add this ${what} to your Favorites list.`), h('label', { for: field.id }, 'Name:'), field)),
      h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), btn('Cancel', () => done(null))));
    win.body.append(form);
  } });
  if (!name) return;
  const rest = ownFavorites().filter((f) => f.url !== url);
  if (rest.length >= MAX_FAVORITES) { os.dialogs.error('The Favorites list is full. Delete one first.', 'Add Favorite', owner); return; }
  settings.set('webFavorites', [...rest, { name, url }]);
}

export function organizeFavorites(os, owner) {
  return os.dialogs.modal({ title: 'Organize Favorites', owner, width: 400, build(win, done) {
    let at = 0;
    const list = h('div', { class: 'fav-list', role: 'listbox', 'aria-label': 'Favorites', tabIndex: 0, 'data-autofocus': '' });
    const swap = (d) => { const l = [...ownFavorites()], to = at + d; [l[at], l[to]] = [l[to], l[at]]; at = to; settings.set('webFavorites', l); draw(); };
    const rename = dialogButton('&Rename...', async () => { const f = ownFavorites()[at]; const name = await os.dialogs.prompt({ title: 'Rename', text: 'New name:', value: f.name, owner: win }); if (name?.trim()) { settings.set('webFavorites', ownFavorites().map((x, i) => (i === at ? { ...x, name: name.trim().slice(0, 80) } : x))); draw(); } });
    const del = dialogButton('&Delete', () => { settings.set('webFavorites', ownFavorites().filter((_, i) => i !== at)); at = Math.max(0, Math.min(at, ownFavorites().length - 1)); draw(); list.focus(); });
    const up = dialogButton('Move &Up', () => swap(-1)), down = dialogButton('Move Dow&n', () => swap(1));
    function dialogButton(label, fn) { return os.dialogs.button(label, fn); }
    function draw() {
      const all = ownFavorites();
      list.replaceChildren(...(all.length ? all.map((f, i) => h('div', { role: 'option', id: `fav-${win.id}-${i}`, 'aria-selected': String(i === at), title: f.url, onclick: () => { at = i; draw(); } }, icon(placeIcon(f.url), 16), h('span', null, f.name))) : [h('p', { class: 'empty-note' }, 'You have not added any favorites yet.')]));
      if (all.length) list.setAttribute('aria-activedescendant', `fav-${win.id}-${at}`); else list.removeAttribute('aria-activedescendant');
      rename.disabled = del.disabled = !all.length; up.disabled = !all.length || at === 0; down.disabled = !all.length || at === all.length - 1;
    }
    list.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); at = Math.max(0, Math.min(ownFavorites().length - 1, at + d)); draw(); } else if (e.key === 'Delete' && !del.disabled) del.click(); });
    win.body.append(h('div', { class: 'fav-organize' }, h('p', null, 'Rename, delete or reorder the favorites you added. The links to Hammad\u2019s work stay on the list.'), list, h('div', { class: 'fav-tools' }, rename, del, up, down)), h('div', { class: 'button-row' }, btn('Close', () => done(null))));
    draw();
  } });
}

/** The bar at the left of the window. `kind()` is 'favorites', 'history' or ''. */
export function sideBar({ kind, go, close, add, organize, search }) {
  const el = h('aside', { class: 'web-side', hidden: true });
  // Kept between redraws, so that focus has somewhere to return to.
  const toolRow = h('div', { class: 'web-side-tools' }, h('button', { type: 'button', class: 'tool-btn', onclick: add }, icon('star', 16), 'Add...'), h('button', { type: 'button', class: 'tool-btn', onclick: organize }, icon('folder-open', 16), 'Organize...'));
  const row = (label, ic, url) => h('button', { type: 'button', class: 'web-side-link', title: url, onclick: () => go(url) }, icon(ic, 16), h('span', null, label));
  function draw() {
    const k = kind(); el.hidden = !k; if (!k) { el.replaceChildren(); delete el.dataset.kind; return; }
    const title = { favorites: 'Favorites', search: 'Search' }[k] || 'History', seen = new Map([...el.querySelectorAll('details')].map((d) => [d.dataset.key, d.open])), was = el.dataset.kind === k, top = el.lastElementChild?.scrollTop || 0;
    if (was && k === 'search') return; // what was found stays
    el.dataset.kind = k; el.setAttribute('aria-label', title);
    const body = k === 'search' ? [search.el] : k === 'favorites'
      ? [toolRow, builtIn().map((f) => row(f.name, f.icon, f.url)), ownFavorites().map((f) => row(f.name, placeIcon(f.url), f.url))]
      : byDay(settings.get('webHistory')).map(([day, sites], i) => h('details', { open: seen.get(day) ?? i === 0, 'data-key': day }, h('summary', null, icon('datetime', 16), day), sites.map(([site, pages]) => h('details', { open: seen.get(`${day}/${site}`) ?? false, 'data-key': `${day}/${site}` }, h('summary', null, icon('folder', 16), site), pages.map((v) => row(v.title, 'link', v.url))))));
    if (k === 'history' && !body.length) body.push(h('p', { class: 'empty-note' }, 'No pages yet. Sites you open here are listed by day, only in this browser.'));
    const held = el.contains(document.activeElement) ? document.activeElement : null, says = held && (held.title || held.textContent);
    el.replaceChildren(h('header', null, h('strong', null, title), h('button', { type: 'button', class: 'web-side-close', 'aria-label': `Close ${title}`, onclick: close }, '\u00d7')), h('div', { class: 'web-side-body' }, body));
    el.lastElementChild.scrollTop = was ? top : 0;
    // Drawing again must not drop the keyboard.
    if (held) (held.isConnected ? held : [...el.querySelectorAll('summary, button')].find((b) => (b.title || b.textContent) === says) || el.querySelector('button')).focus({ preventScroll: true });
  }
  return { el, draw };
}

/** Which sites a zone holds. */
const editSites = (os, owner, zone, now, other) => os.dialogs.modal({ title: zone[1], owner, width: 370, build(win, done) {
  let sites = [...now], at = 0; const field = h('input', { class: 'field', id: `zs-${win.id}`, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'data-autofocus': '' }), say = h('p', { class: 'field-error', role: 'alert' }), list = h('div', { class: 'fav-list zone-list', role: 'listbox', 'aria-label': 'Web sites', tabIndex: 0 });
  const remove = btn('Remove', () => { sites.splice(at, 1); draw(); list.focus(); });
  const add = (e) => { e?.preventDefault(); const host = hostOf(field.value), bad = !host ? 'Type the address of a site, such as www.example.com.' : other.includes(host) ? 'That site is in the other zone. Remove it there first.' : sites.length >= MAX_SITES ? 'This zone is full. Remove a site first.' : ''; say.textContent = bad; if (bad) { field.focus(); return; } if (!sites.includes(host)) sites = [...sites, host].sort(); at = sites.indexOf(host); field.value = ''; draw(); field.focus(); };
  function draw() { at = Math.max(0, Math.min(at, sites.length - 1)); list.replaceChildren(...(sites.length ? sites.map((x, i) => h('div', { role: 'option', id: `zs${win.id}-${i}`, 'aria-selected': String(i === at), onclick: () => { at = i; draw(); } }, icon('link', 16), h('span', null, x))) : [h('p', { class: 'empty-note' }, 'No sites yet.')])); if (sites.length) list.setAttribute('aria-activedescendant', `zs${win.id}-${at}`); else list.removeAttribute('aria-activedescendant'); remove.disabled = !sites.length; }
  list.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); at += d; draw(); } else if (e.key === 'Delete' && sites.length) remove.click(); });
  win.body.append(h('form', { class: 'tool-pad', onsubmit: add }, h('p', null, 'A site brings the names under it along: example.com also covers www.example.com.'), h('label', { for: field.id }, 'Add this Web site to the zone:'), h('div', { class: 'zone-add' }, field, h('button', { type: 'submit', class: 'btn' }, 'Add')), say, list, h('div', { class: 'button-row' }, remove)), h('div', { class: 'button-row' }, btn('OK', () => { if (field.value.trim()) { add(); if (say.textContent) return; } done(sites); }), btn('Cancel', () => done(null))));
  draw();
} });
const chooseColors = (os, owner, look) => os.dialogs.modal({ title: 'Colors', owner, width: 330, build(win, done) {
  const next = { ...look }, usual = h('input', { type: 'checkbox', checked: ['text', 'back'].every((k) => look[k] === LOOK[k]), 'data-autofocus': '' }), hover = h('input', { type: 'checkbox', checked: !!look.hover });
  const pick = (label, k, start) => { const el = h('input', { type: 'color', value: look[k] || start, id: `wc-${k}-${win.id}` }); el.addEventListener('input', () => { next[k] = el.value; }); return [h('label', { for: el.id }, label), el]; };
  const text = pick('Text:', 'text'), back = pick('Background:', 'back'), link = pick('Links:', 'link'), over = pick('Links under the mouse:', 'hover', '#ff0000');
  const sync = () => { text[1].disabled = back[1].disabled = usual.checked; over[1].disabled = !hover.checked; }; usual.addEventListener('change', sync); hover.addEventListener('change', sync); sync();
  win.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'These are for web pages on this computer that do not choose their own.'), h('label', { class: 'check-row' }, usual, ' Use Windows colors'), h('label', { class: 'check-row' }, hover, ' Use hover color'), h('div', { class: 'look-form' }, text, back, link, over)), h('div', { class: 'button-row' }, btn('OK', () => done({ ...next, ...(usual.checked ? { text: LOOK.text, back: LOOK.back } : {}), hover: hover.checked ? over[1].value : '' })), btn('Cancel', () => done(null))));
} });
const chooseFonts = (os, owner, look) => os.dialogs.modal({ title: 'Fonts', owner, width: 330, build(win, done) {
  const pick = (label, k, all) => { const el = h('select', { class: 'field', id: `wf-${k}-${win.id}` }, all.map((f) => h('option', { value: f, selected: f === look[k] }, f))); return [h('label', { for: el.id }, label), el]; }, font = pick('Web page font:', 'font', PAGE_FONTS), plain = pick('Plain text font:', 'plain', PLAIN_FONTS); font[1].dataset.autofocus = '';
  win.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'These are for web pages on this computer that do not choose their own.'), h('div', { class: 'look-form' }, font, plain)), h('div', { class: 'button-row' }, btn('OK', () => done({ ...look, font: font[1].value, plain: plain[1].value })), btn('Cancel', () => done(null))));
} });

register({
  id: 'inetopt', name: 'Internet Options', icon: 'browser', category: null, width: 460, height: 480, minWidth: 300, minHeight: 340, resizable: false, sheet: true, single: true, keywords: 'home page history browser favorites clear security zones pop-up autocomplete colors fonts',
  open(win, args, os) {
    const KEYS = ['webHome', 'webDays', 'webNote', 'webGo', 'webClick', 'webSites', 'webLevels', 'webPopups', 'webComplete', 'webEditor', 'webLook'];
    const t = sheet(win, KEYS, (s) => {
      const text = (u) => (u === HOME ? 'hammad://home' : u);
      const general = () => {
        const address = h('input', { class: 'field', id: `home-${win.id}`, value: text(s.draft.webHome), autocomplete: 'off', spellcheck: false, 'data-autofocus': '' });
        const put = (u) => { address.value = text(u); address.removeAttribute('aria-invalid'); s.set('webHome', u); };
        address.addEventListener('input', () => { const u = normalizeUrl(address.value); address.setAttribute('aria-invalid', String(!u)); if (u) s.set('webHome', u); });
        address.addEventListener('change', () => { if (!normalizeUrl(address.value)) put(s.draft.webHome); });
        const open = os.wm.topLevel().findLast((w) => w.appId === 'browser' && !w.closed);
        const days = h('input', { class: 'field', id: `days-${win.id}`, type: 'number', min: 0, max: 99, value: s.draft.webDays });
        days.addEventListener('input', () => { const n = Number(days.value); if (days.value !== '' && Number.isInteger(n) && n >= 0 && n <= 99) s.set('webDays', n); });
        days.addEventListener('change', () => { days.value = s.draft.webDays; });
        const clear = btn('Clear History', async () => { if (await os.dialogs.confirm({ title: 'Internet Options', owner: win, text: 'Delete the list of all sites you have visited in Internet Explorer?' })) { settings.set('webHistory', []); clear.disabled = true; } }, { disabled: !settings.get('webHistory').length });
        const look = async (choose) => { const next = await choose(os, win, s.draft.webLook); if (next && !win.closed) s.set('webLook', next); };
        return h('div', { class: 'display-tab' },
          group('Home page', h('p', null, 'You can change which page to use for your home page.'), h('label', { for: address.id }, 'Address:'), address, h('div', { class: 'button-row' }, btn('Use Current', () => put(open.address()), { disabled: !open }), btn('Use Default', () => put(HOME)), btn('Use Blank', () => put('about:blank')))),
          group('History', h('p', null, 'The History bar lists the pages you opened, so you can go back to them. The list stays in this browser.'), h('div', { class: 'web-days' }, h('label', { for: days.id }, 'Days to keep pages in history:'), days, clear)),
          h('div', { class: 'button-row' }, btn('Colors...', () => look(chooseColors)), btn('Fonts...', () => look(chooseFonts)), btn('Accessibility...', () => launch('access', { tab: 'display' }))));
      };
      const security = () => {
        let at = ZONES[0]; const list = h('div', { class: 'zones', role: 'listbox', tabIndex: 0, 'aria-label': 'Zones' }), about = h('p'), names = Object.keys(LEVELS), level = h('input', { type: 'range', min: 0, max: 2, step: 1, 'aria-label': 'Security level for this zone' }), says = h('p', { role: 'status' }), sites = btn('Sites...', async () => { const id = at[0], next = await editSites(os, win, at, s.draft.webSites[id], s.draft.webSites[id === 'trusted' ? 'restricted' : 'trusted']); if (next && !win.closed) s.set('webSites', { ...s.draft.webSites, [id]: next }); });
        const usual = btn('Default Level', () => put(USUAL[at[0]])), put = (l) => { s.set('webLevels', { ...s.draft.webLevels, [at[0]]: l }); draw(); };
        const draw = () => { const l = s.draft.webLevels[at[0]]; list.replaceChildren(...ZONES.map((z) => h('div', { role: 'option', id: `zn${win.id}-${z[0]}`, 'aria-selected': String(z === at), onclick: () => { at = z; draw(); } }, icon(z[2], 32), h('span', null, z[1])))); list.setAttribute('aria-activedescendant', `zn${win.id}-${at[0]}`); about.textContent = at[3]; level.value = names.indexOf(l); level.setAttribute('aria-valuetext', LEVELS[l][0]); says.replaceChildren(h('b', null, LEVELS[l][0]), ` ${LEVELS[l][1]}`); sites.disabled = at[0] === 'internet'; usual.disabled = l === USUAL[at[0]]; };
        level.addEventListener('input', () => put(names[+level.value])); list.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); at = ZONES[Math.max(0, Math.min(2, ZONES.indexOf(at) + d))]; draw(); } }); draw();
        return h('div', { class: 'display-tab' }, h('p', null, 'Select a zone to choose what its pages may do.'), list, h('div', { class: 'zone-about' }, about, sites), group('Security level for this zone', h('div', { class: 'speed-row' }, h('span', null, 'High'), level, h('span', null, 'Low')), says, h('div', { class: 'button-row' }, usual)), h('p', null, 'A change takes effect the next time a page opens.'));
      };
      const page = (...kids) => h('div', { class: 'display-tab' }, kids);
      return [
        { id: 'general', label: 'General', build: general },
        { id: 'security', label: 'Security', build: security },
        { id: 'privacy', label: 'Privacy', build: () => page(group('Pop-up Blocker', h('p', null, 'Stops sites from opening new windows. Links that open one do nothing either, unless the site is in the Trusted sites zone.'), s.check('webPopups', 'Block pop-ups')), group('Your visit', h('p', null, 'Sites opened here are not told which page you came from. Their cookies are kept by the browser you are really using, so delete them there.'))) },
        { id: 'content', label: 'Content', build: () => page(group('AutoComplete', h('p', null, 'AutoComplete lists addresses you used before, and your favorites, while you type in the Address bar.'), s.check('webComplete', 'Use AutoComplete for Web addresses'))) },
        { id: 'programs', label: 'Programs', build: () => { const ed = h('select', { class: 'field', id: `we-${win.id}` }, [['notepad', 'Notepad'], ['wordpad', 'WordPad']].map(([v, l]) => h('option', { value: v, selected: s.draft.webEditor === v }, l))); ed.addEventListener('change', () => s.set('webEditor', ed.value)); return page(group('Internet programs', h('p', null, 'You can choose which program Windows uses to edit a web page.'), h('div', { class: 'web-days' }, h('label', { for: ed.id }, 'HTML editor:'), ed)), group('Reset', h('p', null, 'You can put every Internet Explorer setting back to how it came. Your favorites and history stay.'), h('div', { class: 'button-row' }, btn('Reset Web Settings...', async () => { if (await os.dialogs.confirm({ title: 'Reset Web Settings', owner: win, icon: 'question', text: 'Do you want to reset your home page and all other settings of Internet Explorer?' }) && !win.closed) { for (const k of KEYS) s.set(k, settings.default(k)); settings.set('webText', settings.default('webText')); t.renew(); } })))); } },
        { id: 'advanced', label: 'Advanced', build: () => page(group('Browsing', s.check('webNote', 'Offer a new tab above sites shown in this window'), s.check('webGo', 'Show Go button in Address bar')), group('Multimedia', s.check('webClick', 'Play a sound when a page opens')), h('div', { class: 'button-row' }, btn('Restore Defaults', () => { for (const k of ['webNote', 'webGo', 'webClick']) s.set(k, settings.default(k)); t.renew(); }))) },
      ];
    });
    if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});
export const openOptions = () => launch('inetopt');
