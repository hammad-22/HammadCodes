// Internet Options, and the Favorites and History bars of Internet Explorer.
import { register, launch } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { projects, links } from '../content.js';
import { byDay, MAX_FAVORITES } from '../core/web-log.js';
import { HOME, normalizeUrl } from '../core/web-address.js';
import { sheet } from './control.js';

const btn = (label, fn, props = {}) => h('button', { type: 'button', class: 'btn', onclick: fn, ...props }, label);
const group = (title, ...kids) => h('fieldset', null, h('legend', null, title), kids);

/** Everything on the Favorites menu and bar: Hammad's links first, then the visitor's own. */
export const ownFavorites = () => settings.get('webFavorites');
export const builtIn = () => [...projects.map((p) => ({ name: p.name, url: p.url, icon: p.icon })), ...links.filter((l) => l.id !== 'email').map((l) => ({ name: l.label, url: l.url, icon: l.icon }))];

export async function addFavorite(os, owner, { url, title }) {
  const name = await os.dialogs.modal({ title: 'Add Favorite', owner, width: 360, build(win, done) {
    const field = h('input', { class: 'field', id: `fav-${win.id}`, value: title.slice(0, 80), maxLength: 80, autocomplete: 'off', 'data-autofocus': '' });
    const form = h('form', { onsubmit: (e) => { e.preventDefault(); if (field.value.trim()) done(field.value.trim()); } },
      h('div', { class: 'fav-add' }, icon('star', 32), h('div', null, h('p', null, 'Internet Explorer will add this page to your Favorites list.'), h('label', { for: field.id }, 'Name:'), field)),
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
      list.replaceChildren(...(all.length ? all.map((f, i) => h('div', { role: 'option', id: `fav-${win.id}-${i}`, 'aria-selected': String(i === at), title: f.url, onclick: () => { at = i; draw(); } }, icon('link', 16), h('span', null, f.name))) : [h('p', { class: 'empty-note' }, 'You have not added any favorites yet.')]));
      if (all.length) list.setAttribute('aria-activedescendant', `fav-${win.id}-${at}`); else list.removeAttribute('aria-activedescendant');
      rename.disabled = del.disabled = !all.length; up.disabled = !all.length || at === 0; down.disabled = !all.length || at === all.length - 1;
    }
    list.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); at = Math.max(0, Math.min(ownFavorites().length - 1, at + d)); draw(); } else if (e.key === 'Delete' && !del.disabled) del.click(); });
    win.body.append(h('div', { class: 'fav-organize' }, h('p', null, 'Rename, delete or reorder the favorites you added. The links to Hammad\u2019s work stay on the list.'), list, h('div', { class: 'fav-tools' }, rename, del, up, down)), h('div', { class: 'button-row' }, btn('Close', () => done(null))));
    draw();
  } });
}

/** The bar at the left of the window. `kind()` is 'favorites', 'history' or ''. */
export function sideBar({ kind, go, close, add, organize }) {
  const el = h('aside', { class: 'web-side', hidden: true });
  const row = (label, ic, url) => h('button', { type: 'button', class: 'web-side-link', title: url, onclick: () => go(url) }, icon(ic, 16), h('span', null, label));
  function draw() {
    const k = kind(); el.hidden = !k; if (!k) { el.replaceChildren(); return; }
    const title = k === 'favorites' ? 'Favorites' : 'History', seen = new Map([...el.querySelectorAll('details')].map((d) => [d.dataset.key, d.open])), was = el.dataset.kind === k, top = el.lastElementChild?.scrollTop || 0;
    el.dataset.kind = k; el.setAttribute('aria-label', title);
    const body = k === 'favorites'
      ? [h('div', { class: 'web-side-tools' }, h('button', { type: 'button', class: 'tool-btn', onclick: add }, icon('star', 16), 'Add...'), h('button', { type: 'button', class: 'tool-btn', onclick: organize }, icon('folder-open', 16), 'Organize...')), builtIn().map((f) => row(f.name, f.icon, f.url)), ownFavorites().map((f) => row(f.name, 'link', f.url))]
      : byDay(settings.get('webHistory')).map(([day, sites], i) => h('details', { open: seen.get(day) ?? i === 0, 'data-key': day }, h('summary', null, icon('datetime', 16), day), sites.map(([site, pages]) => h('details', { open: seen.get(`${day}/${site}`) ?? false, 'data-key': `${day}/${site}` }, h('summary', null, icon('folder', 16), site), pages.map((v) => row(v.title, 'link', v.url))))));
    if (k === 'history' && !body.length) body.push(h('p', { class: 'empty-note' }, 'No pages yet. Sites you open here are listed by day, only in this browser.'));
    el.replaceChildren(h('header', null, h('strong', null, title), h('button', { type: 'button', class: 'web-side-close', 'aria-label': `Close ${title}`, onclick: close }, '\u00d7')), h('div', { class: 'web-side-body' }, body));
    el.lastElementChild.scrollTop = was ? top : 0;
  }
  return { el, draw };
}

register({
  id: 'inetopt', name: 'Internet Options', icon: 'browser', category: null, width: 410, height: 440, minWidth: 300, minHeight: 340, resizable: false, sheet: true, single: true, keywords: 'home page history browser favorites clear',
  open(win, args, os) {
    sheet(win, ['webHome', 'webDays', 'webNote', 'webGo', 'webClick'], (s) => {
      const text = (u) => (u === HOME ? 'hammad://home' : u);
      const address = h('input', { class: 'field', id: `home-${win.id}`, value: text(s.draft.webHome), autocomplete: 'off', spellcheck: false, 'data-autofocus': '' });
      const put = (u) => { address.value = text(u); address.removeAttribute('aria-invalid'); s.set('webHome', u); };
      address.addEventListener('input', () => { const u = normalizeUrl(address.value); address.setAttribute('aria-invalid', String(!u)); if (u) s.set('webHome', u); });
      address.addEventListener('change', () => { if (!normalizeUrl(address.value)) put(s.draft.webHome); });
      const open = os.wm.topLevel().findLast((w) => w.appId === 'browser' && !w.closed);
      const days = h('input', { class: 'field', id: `days-${win.id}`, type: 'number', min: 0, max: 99, value: s.draft.webDays });
      days.addEventListener('input', () => { const n = Number(days.value); if (days.value !== '' && Number.isInteger(n) && n >= 0 && n <= 99) s.set('webDays', n); });
      days.addEventListener('change', () => { days.value = s.draft.webDays; });
      const clear = btn('Clear History', async () => { if (await os.dialogs.confirm({ title: 'Internet Options', owner: win, text: 'Delete the list of all sites you have visited in Internet Explorer?' })) { settings.set('webHistory', []); clear.disabled = true; } }, { disabled: !settings.get('webHistory').length });
      return [
        { id: 'general', label: 'General', build: () => h('div', { class: 'display-tab' },
          group('Home page', h('p', null, 'You can change which page to use for your home page.'), h('label', { for: address.id }, 'Address:'), address, h('div', { class: 'button-row' }, btn('Use Current', () => put(open.address()), { disabled: !open }), btn('Use Default', () => put(HOME)), btn('Use Blank', () => put('about:blank')))),
          group('History', h('p', null, 'The History bar lists the pages you opened, so you can go back to them. The list stays in this browser.'), h('div', { class: 'web-days' }, h('label', { for: days.id }, 'Days to keep pages in history:'), days, clear))) },
        { id: 'advanced', label: 'Advanced', build: () => h('div', { class: 'display-tab' }, group('Browsing', s.check('webNote', 'Say when a site may refuse to be shown here'), s.check('webGo', 'Show Go button in Address bar')), group('Multimedia', s.check('webClick', 'Play a sound when a page opens'))) },
      ];
    });
  },
});
export const openOptions = () => launch('inetopt');
