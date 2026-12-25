// Web Browser. Many sites refuse to be framed, and a page cannot reliably tell
// when that happens, so every site also offers a plain "open in a new tab".
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { projects, links, person } from '../content.js';
import { play } from '../core/sound.js';

const HOME = 'hammad://home';
const REFUSES = /(^|\.)(github\.com|linkedin\.com|x\.com|twitter\.com|google\.com|youtube\.com|facebook\.com|instagram\.com|apple\.com|capitalone\.com|netlify\.com)$/i;

/** Returns a safe address, or null. Only http, https and our own pages load. */
export function normalizeUrl(raw) {
  let t = String(raw || '').trim();
  if (!t) return null;
  if (/^(hammad:\/\/)?home$/i.test(t) || t.toLowerCase() === HOME) return HOME;
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^https?:/i.test(t) && !/^[\w.-]+:\d+/.test(t)) return null; // javascript:, data:, file: and friends
  if (!/^https?:\/\//i.test(t)) t = `https://${t}`;
  try { const u = new URL(t); return (u.hostname.includes('.') || u.hostname === 'localhost') && !/\s/.test(u.hostname) ? u.href : null; } catch { return null; }
}

register({
  id: 'browser', name: 'Web Browser', icon: 'browser', category: 'Accessories', width: 820, height: 580, minWidth: 300, minHeight: 260, keywords: 'internet web site',
  open(win, args, os) {
    const s = win.scope;
    const back = [], ahead = [];
    let at = null, stopWait = null;
    const tool = (label, ic, fn, text) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 24), text ? h('span', null, text) : null);
    const bBack = tool('Back', 'back', () => move(back, ahead), 'Back'), bFwd = tool('Forward', 'forward', () => move(ahead, back));
    const addr = h('input', { class: 'field', type: 'text', inputmode: 'url', 'aria-label': 'Address', 'data-autofocus': '', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    const view = h('div', { class: 'web-view' });
    const status = h('div', { class: 'statusbar', role: 'status' }, h('span', null, 'Done'), h('span', { class: 'zone' }, icon('browser', 16), ' Internet'));
    const ext = h('a', { class: 'btn small', target: '_blank', rel: 'noopener' }, 'Open in new tab');
    const note = h('div', { class: 'web-note' }, icon('info', 16), h('span'), ext);
    const project = (url) => projects.find((p) => url.replace(/\/$/, '') === p.url) || links.find((l) => url.replace(/\/$/, '') === l.url);

    function home() {
      return h('div', { class: 'web-home scroll' }, h('header', null, icon('logo', 48), h('div', null, h('h1', null, person.name), h('p', null, 'Projects and links'))),
        h('div', { class: 'web-cards' }, projects.map((p) => h('button', { type: 'button', class: 'web-card', onclick: () => go(p.url) }, icon(p.icon, 48), h('b', null, p.name), h('small', null, p.site), h('span', null, p.blurb)))),
        h('h2', null, 'Elsewhere'), h('div', { class: 'web-links' }, links.map((l) => h('a', { class: 'big-link', href: l.url, target: l.id === 'email' ? null : '_blank', rel: 'noopener' }, icon(l.icon, 24), h('span', null, h('b', null, l.label), h('small', null, l.text))))));
    }
    function blocked(url, why) {
      const p = project(url), host = new URL(url).hostname;
      return h('div', { class: 'web-blocked scroll' }, icon(p?.icon || 'browser', 48), h('h1', null, p ? p.name || p.label : host), h('p', null, why), p?.blurb ? h('p', { class: 'selectable' }, p.blurb) : null, h('a', { class: 'btn primary', href: url, target: '_blank', rel: 'noopener' }, `Open ${host} in a new tab`), h('button', { type: 'button', class: 'inline-link', onclick: () => go(HOME) }, 'Back to the home page'));
    }
    function show(url) {
      stopWait?.();
      stopWait = null;
      at = url;
      addr.value = url;
      const p = url === HOME ? null : project(url);
      win.setTitle(`${url === HOME ? 'Home' : p?.name || p?.label || new URL(url).hostname} - Web Browser`);
      bBack.disabled = !back.length;
      bFwd.disabled = !ahead.length;
      note.hidden = true;
      if (url === HOME) { view.replaceChildren(home()); status.firstChild.textContent = 'Done'; return; }
      const host = new URL(url).hostname;
      if (REFUSES.test(host)) { view.replaceChildren(blocked(url, `${host} does not allow itself to be shown inside another page.`)); status.firstChild.textContent = 'Opens in a new tab'; return; }
      if (navigator.onLine === false) { view.replaceChildren(blocked(url, 'You appear to be offline. Check your connection, then press Refresh.')); status.firstChild.textContent = 'Offline'; return; }
      const frame = h('iframe', { src: url, title: host, sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox', referrerpolicy: 'no-referrer' });
      note.hidden = false;
      note.querySelector('span').textContent = `If ${host} stays blank, it does not allow being shown here.`;
      ext.href = url;
      status.firstChild.textContent = `Opening ${host}...`;
      frame.addEventListener('load', () => { stopWait?.(); if (frame.isConnected) status.firstChild.textContent = 'Done'; });
      stopWait = s.timeout(() => { view.replaceChildren(blocked(url, `${host} took too long to answer, or does not allow being shown here.`)); note.hidden = true; status.firstChild.textContent = 'The page did not load'; }, 15000);
      view.replaceChildren(frame);
    }
    function go(raw) {
      const url = normalizeUrl(raw);
      if (!url) { os.dialogs.error(`"${String(raw).slice(0, 200)}" is not a web address this browser can open. Try something like rentback.nyc.`, 'Web Browser', win).then(() => { addr.focus(); addr.select(); }); return; }
      if (at && at !== url) { back.push(at); ahead.length = 0; }
      play('click');
      show(url);
    }
    function move(from, to) { if (!from.length) return; to.push(at); play('click'); show(from.pop()); }
    const stop = () => { stopWait?.(); const f = view.querySelector('iframe'); if (f && status.firstChild.textContent !== 'Done') { view.replaceChildren(blocked(at, 'Loading was stopped.')); note.hidden = true; status.firstChild.textContent = 'Stopped'; } };
    addr.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(addr.value); } else if (e.key === 'Escape') { addr.value = at; addr.select(); } });
    addr.addEventListener('focus', () => addr.select());

    const favorites = () => [...projects.map((p) => ({ label: p.name, icon: p.icon, action: () => go(p.url) })), { sep: true }, ...links.filter((l) => l.id !== 'email').map((l) => ({ label: l.label, icon: l.icon, action: () => go(l.url) }))];
    win.setMenu(() => [
      { label: '&File', items: [{ label: 'Open in new browser &tab', disabled: at === HOME, action: () => window.open(at, '_blank', 'noopener') }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Copy address', icon: 'copy', disabled: at === HOME, action: () => navigator.clipboard?.writeText(at).then(() => { status.firstChild.textContent = 'Address copied'; }, () => {}) }, { label: '&Select address', shortcut: 'Ctrl+L', action: () => addr.focus() }] },
      { label: '&View', items: [{ label: '&Back', disabled: !back.length, action: () => move(back, ahead) }, { label: '&Forward', disabled: !ahead.length, action: () => move(ahead, back) }, { label: '&Home', action: () => go(HOME) }, { sep: true }, { label: '&Stop', action: stop }, { label: '&Refresh', shortcut: 'F5', action: () => show(at) }] },
      { label: 'F&avorites', items: favorites },
      { label: '&Tools', items: [{ label: '&Control Panel...', icon: 'control', action: () => launch('control') }] },
      { label: '&Help', items: [{ label: '&Why do some sites open in a new tab?', action: () => os.dialogs.alert({ title: 'Web Browser', owner: win, text: 'Many sites tell browsers not to show them inside another page, as a safety measure. This browser respects that and gives you a link that opens them in a real tab instead.' }) }] },
    ]);
    win.keys({ F5: () => show(at), 'Mod+R': () => show(at), 'Alt+ArrowLeft': () => move(back, ahead), 'Alt+ArrowRight': () => move(ahead, back), 'Mod+L': () => addr.focus() });
    win.on('args', (a) => a.url && go(a.url));
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Browser' }, bBack, bFwd, tool('Stop', 'delete', stop), tool('Refresh', 'refresh', () => show(at)), tool('Home', 'home', () => go(HOME)), h('span', { class: 'tool-sep' }),
      h('button', { type: 'button', class: 'tool-btn', 'aria-haspopup': 'menu', onclick: (e) => os.menu(favorites, { anchor: e.currentTarget, side: 'below' }, { label: 'Favorites' }) }, icon('star', 24), h('span', null, 'Favorites'))),
    h('form', { class: 'addressbar', onsubmit: (e) => { e.preventDefault(); go(addr.value); } }, h('span', { 'aria-hidden': 'true' }, 'Address'), h('div', { class: 'addr-box' }, h('span', { class: 'addr-icon' }, icon('link', 16)), addr), h('button', { type: 'submit', class: 'tool-btn', 'aria-label': 'Go' }, icon('forward', 16), h('span', null, 'Go'))), note, view, status);
    const file = args.file && os.vfs.get(args.file);
    show(normalizeUrl(file ? file.content : args.url) || HOME);
    if (file && !normalizeUrl(file.content)) os.dialogs.error(`The shortcut "${file.name}" does not contain a web address.`, 'Web Browser', win);
  },
  exts: ['url'],
});
