// Internet Explorer besides the page: the Search bar, Find, Links, printing a page and its Properties.
import { h, formatBytes, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { projects } from '../content.js';
import { isPageName } from '../core/local-page.js';
import { builtIn, ownFavorites } from './internet.js';

/** The Search bar looks through this site, your favorites, your history and pages on the disk. The web is one more click, in a new tab. */
export function searchBar({ vfs, go }) {
  const box = h('input', { class: 'field', type: 'search', 'aria-label': 'Search for', autocomplete: 'off', maxLength: 200 }), out = h('div', { class: 'web-found', role: 'status' }), form = h('form', { class: 'web-search' }, h('p', null, 'What are you looking for?'), h('div', { class: 'web-search-row' }, box, h('button', { type: 'submit', class: 'btn small' }, 'Search')));
  const row = (label, ic, url) => h('button', { type: 'button', class: 'web-side-link', title: url, onclick: () => go(url) }, icon(ic, 16), h('span', null, label));
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const q = box.value.trim(), words = q.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) { out.replaceChildren(); box.focus(); return; }
    const has = (...t) => { const s = t.join(' ').toLowerCase(); return words.every((w) => s.includes(w)); }, seen = new Set(), once = (l) => l.filter((x) => !seen.has(x.url) && seen.add(x.url));
    const here = once(builtIn().filter((f) => { const p = projects.find((x) => x.url === f.url); return has(f.name, f.url, p?.blurb || ''); })), own = once(ownFavorites().filter((f) => has(f.name, f.url))), past = once(settings.get('webHistory').map((v) => ({ url: v.url, name: v.title })).filter((v) => has(v.name, v.url)));
    const pages = vfs.search('*', { from: 'root' }).filter((n) => n.type === 'file' && !n.hidden && isPageName(n.name) && has(n.name, String(n.content).replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]*>/gi, ' '))).map((n) => ({ url: vfs.path(n.id), name: n.name }));
    const part = (name, list, ic) => (list.length ? [h('h3', null, name), ...list.slice(0, 12).map((f) => row(f.name, f.icon || ic, f.url))] : []);
    const found = [...part('On this site', here, 'link'), ...part('Favorites', own, 'link'), ...part('History', past, 'datetime'), ...part('Pages on this computer', pages, 'webpage')];
    out.replaceChildren(...(found.length ? found : [h('p', null, `Nothing here matches "${q}".`)]), h('h3', null, 'The web'), h('a', { class: 'web-side-link', href: `https://duckduckgo.com/?q=${encodeURIComponent(q)}`, target: '_blank', rel: 'noopener noreferrer' }, icon('browser', 16), h('span', null, `Search the web for "${q}" in a new tab`)));
  });
  return { el: h('div', null, form, out), focus: () => box.focus() };
}

/** The Links bar: one row, and an arrow for the ones that do not fit. */
export function linksBar(os, scope, go) {
  const row = h('div', { class: 'web-links-row' }), more = h('button', { type: 'button', class: 'tool-btn web-links-more', 'aria-label': 'More links', title: 'More links', 'aria-haspopup': 'menu' }, '\u00bb'), el = h('div', { class: 'web-links-bar', role: 'toolbar', 'aria-label': 'Links' }, h('span', { 'aria-hidden': 'true' }, 'Links'), row, more), all = () => [...builtIn(), ...ownFavorites()];
  const fit = () => { const kids = [...row.children]; for (const k of kids) k.style.visibility = ''; const top = kids[0]?.offsetTop || 0, out = kids.filter((k) => k.offsetTop > top + 4); for (const k of out) k.style.visibility = 'hidden'; more.hidden = !out.length; };
  more.addEventListener('click', () => os.menu(() => { const hidden = [...row.children].filter((k) => k.style.visibility).length; return all().slice(-hidden).map((f) => ({ label: f.name.replace(/&/g, '&&'), icon: f.icon || 'link', action: () => go(f.url) })); }, { anchor: more, side: 'below' }, { label: 'More links' }));
  const draw = () => { row.replaceChildren(...all().map((f) => h('button', { type: 'button', class: 'tool-btn', title: f.url, onclick: () => go(f.url) }, icon(f.icon || 'link', 16), h('span', null, f.name)))); fit(); };
  const ro = new ResizeObserver(fit); ro.observe(row); scope.add(() => ro.disconnect()); scope.on(settings, 'webFavorites', draw); draw(); return el;
}

/** Selects the next place in our own page that holds the words. A page from the disk looks for itself, because it is out of reach. */
function findHere(root, words, { same, back }) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [], q = same ? words : words.toLowerCase(), sel = getSelection(); let n;
  while ((n = walk.nextNode())) { const t = same ? n.data : n.data.toLowerCase(); for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + q.length); hits.push(r); } }
  if (!hits.length) return false;
  const now = sel.rangeCount && root.contains(sel.anchorNode) ? sel.getRangeAt(0) : null, side = (r) => r.compareBoundaryPoints(Range.START_TO_START, now), to = !now ? hits.at(back ? -1 : 0) : back ? hits.findLast((r) => side(r) < 0) || hits.at(-1) : hits.find((r) => side(r) > 0) || hits[0];
  sel.removeAllRanges(); sel.addRange(to); to.startContainer.parentElement.scrollIntoView({ block: 'nearest' }); return true;
}
let last = '';
/** Find on This Page. It stays open while it looks, and can be moved out of the way. */
export function findOnPage(os, win, view) {
  return os.dialogs.modal({ title: 'Find', owner: win, width: 360, build(w, done) {
    const box = h('input', { class: 'field', id: `wf-${w.id}`, value: last, autocomplete: 'off', maxLength: 200, 'data-autofocus': '' }), same = h('input', { type: 'checkbox' }), up = h('input', { type: 'checkbox' }), say = h('p', { class: 'field-error', role: 'alert' }), next = h('button', { type: 'submit', class: 'btn' }, 'Find Next');
    const tell = (ok) => { say.textContent = ok ? '' : `Cannot find "${last}".`; };
    w.scope.on(window, 'message', (e) => { const f = view.querySelector('iframe'); if (f && e.source === f.contentWindow && typeof e.data?.xpFound === 'boolean') { tell(e.data.xpFound); box.focus(); } });
    const go = (e) => { e.preventDefault(); if (!box.value) return; last = box.value; const how = { same: same.checked, back: up.checked }, f = view.querySelector('iframe'); if (f) f.contentWindow.postMessage({ xpFind: last, ...how }, '*'); else { tell(findHere(view, last, how)); } }, sync = () => { next.disabled = !box.value; say.textContent = ''; }; box.addEventListener('input', sync); sync();
    w.body.append(h('form', { onsubmit: go }, h('div', { class: 'tool-pad' }, h('div', { class: 'nv-grid' }, h('label', { for: box.id }, 'Find what:'), box), h('label', { class: 'check-row' }, same, ' Match case'), h('label', { class: 'check-row' }, up, ' Search up'), say), h('div', { class: 'button-row' }, next, os.dialogs.button('Cancel', () => done(null)))));
  } });
}

const KEEP = new Set('p div span h1 h2 h3 h4 h5 h6 b strong i em u s small sub sup br hr ul ol li dl dt dd table thead tbody tfoot tr td th caption blockquote pre code a img figure figcaption section article header footer main'.split(' ')), DROP = new Set('script style title noscript template iframe object embed form'.split(' '));
/** The words, pictures and tables of a page, made anew, so that nothing else of it reaches this desktop. */
export function printable(html) {
  const from = new DOMParser().parseFromString(html, 'text/html').body, copy = (n) => {
    if (n.nodeType === 3) return [document.createTextNode(n.data)]; if (n.nodeType !== 1 || DROP.has(n.localName)) return []; const kids = [...n.childNodes].flatMap(copy); if (!KEEP.has(n.localName)) return kids;
    if (n.localName === 'img') { const src = n.getAttribute('src') || ''; return /^data:image\//.test(src) ? [h('img', { src, alt: n.getAttribute('alt') || '' })] : []; }
    const el = document.createElement(n.localName); for (const k of ['colspan', 'rowspan']) if (/^\d{1,2}$/.test(n.getAttribute(k) || '')) el.setAttribute(k, n.getAttribute(k)); el.append(...kids); return [el];
  };
  return h('article', { class: 'print-page' }, [...from.childNodes].flatMap(copy));
}

/** Properties of the page that is open. */
export const pageProperties = (os, owner, { title, address, ic, node, kind, zone }) => os.dialogs.modal({ title: 'Properties', owner, width: 380, build(win, done) {
  const row = (k, v) => h('div', { class: 'prop-row' }, h('dt', null, k), h('dd', null, v));
  win.body.append(h('div', { class: 'tool-pad' }, h('div', { class: 'web-prop' }, icon(ic, 32), h('b', null, title)), h('dl', { class: 'prop-list' }, row('Protocol:', node ? 'File Protocol' : /^https:/.test(address) ? 'HyperText Transfer Protocol with Privacy' : /^http:/.test(address) ? 'HyperText Transfer Protocol' : 'Part of this site'), row('Type:', kind), row('Zone:', zone), row('Address:', address), row('Size:', node ? formatBytes(os.vfs.size(node.id)) : 'Not available'), ...(node?.created ? [row('Created:', formatDate(node.created))] : []), ...(node?.modified ? [row('Modified:', formatDate(node.modified))] : []))), h('div', { class: 'button-row' }, os.dialogs.button('OK', () => done(true), { 'data-autofocus': '' })));
} });
