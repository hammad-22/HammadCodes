// Remote Desktop Connection. One other computer answers on this network: the
// Windows 98 edition of this site, kept in assets/old/windows98.html.
import { register, launch } from '../core/registry.js';
import { h, svg } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { resolveAsset } from '../core/pictures.js';
import { fullScreenOf } from '../shell/fullscreen.js';

const HOST = 'WIN98', PAGE = 'assets/old/windows98.html', SIZES = [[640, 480], [800, 600], [1024, 768], null];
const sizeName = (s) => (s ? `${s[0]} by ${s[1]} pixels` : 'Full Screen');

register({
  id: 'remote', name: 'Remote Desktop Connection', icon: 'remote', category: 'Accessories', width: 410, height: 0, resizable: false, single: true, keywords: 'mstsc rdp windows 98 old site terminal computer',
  open(win, args, os) {
    const uid = (k) => `${k}-${win.id}`, now = () => settings.get('remote'), put = (part) => settings.set('remote', { ...now(), ...part });
    const name = h('input', { class: 'field', id: uid('rdc'), type: 'text', list: uid('rdl'), autocomplete: 'off', spellcheck: false, value: HOST, 'data-autofocus': '' }), err = h('p', { class: 'field-error', role: 'alert' });
    const size = h('input', { type: 'range', id: uid('rds'), min: 0, max: SIZES.length - 1, step: 1, value: now().size }), says = h('output', { for: size.id }), sound = h('select', { class: 'field', id: uid('rda') }, [['here', 'Bring to this computer'], ['none', 'Do not play']].map(([v, t]) => h('option', { value: v, selected: now().sound === v }, t)));
    const tell = () => { says.textContent = sizeName(SIZES[size.value]); size.setAttribute('aria-valuetext', says.textContent); }; size.addEventListener('input', () => { put({ size: +size.value }); tell(); }); sound.addEventListener('change', () => put({ sound: sound.value })); tell();
    const more = h('div', { class: 'rd-more', id: uid('rdm'), hidden: true }, h('fieldset', null, h('legend', null, 'Remote desktop size'), h('p', null, h('label', { for: size.id }, 'Choose the size of your remote desktop. Drag the slider all the way to the right to go full screen.')), h('div', { class: 'rd-size' }, h('span', { 'aria-hidden': 'true' }, 'Less'), size, h('span', { 'aria-hidden': 'true' }, 'More')), says), h('fieldset', null, h('legend', null, 'Remote computer sound'), sound)); sound.setAttribute('aria-label', 'Remote computer sound');
    const opts = h('button', { type: 'button', class: 'btn', 'aria-controls': more.id, 'aria-expanded': 'false', onclick: () => { more.hidden = !more.hidden; opts.setAttribute('aria-expanded', String(!more.hidden)); opts.textContent = more.hidden ? 'Options >>' : 'Options <<'; } }, 'Options >>');
    const connect = (e) => {
      e.preventDefault(); const want = name.value.trim().replace(/^\\\\/, ''); err.textContent = '';
      if (!want) { err.textContent = 'Type the name of a computer.'; name.focus(); return; }
      if (want.toUpperCase() !== HOST) { os.dialogs.error(`The remote computer "${want}" could not be found.\n\nThe only other computer on this network is ${HOST}.`, 'Remote Desktop Disconnected', win).then(() => { if (!win.closed) name.select(); }); return; }
      win.close(); launch('remotepc');
    };
    win.keys({ Escape: () => win.close() });
    win.body.append(h('form', { class: 'rd', onsubmit: connect }, h('div', { class: 'rd-banner', 'aria-hidden': 'true' }, icon('remote', 48), h('span', null, h('b', null, 'Remote Desktop'), ' Connection')),
      h('div', { class: 'rd-form' }, h('label', { for: name.id }, 'Computer:'), name, h('datalist', { id: uid('rdl') }, h('option', { value: HOST })), h('p', { class: 'hint' }, 'WIN98 runs the Windows 98 edition of this site.'), err), more,
      h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn default' }, 'Connect'), h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'Cancel'), h('button', { type: 'button', class: 'btn', onclick: () => launch('help', { topic: 'remote' }) }, 'Help'), opts)));
  },
});

register({
  id: 'remotepc', name: `${HOST} - Remote Desktop`, icon: 'remote', category: null, width: 808, height: 632, minWidth: 300, minHeight: 280, single: true,
  open(win, args, os) {
    const opts = settings.get('remote'), want = SIZES[opts.size], stage = h('div', { class: 'rd-stage' }, h('p', { role: 'status' }, `Connecting to ${HOST}...`)), full = fullScreenOf(win, (on) => { if (!on) frame?.focus(); }); let frame = null;
    const act = (label, ic, fn) => h('button', { type: 'button', 'aria-label': label, title: label, onclick: fn }, svg(`<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${ic}" fill="none" stroke="currentColor" stroke-width="1.600"/></svg>`));
    const bar = h('div', { class: 'rd-bar', role: 'toolbar', 'aria-label': 'Connection' }, h('b', null, HOST), act('Minimize', 'M2 9.500h8', () => { full(false); win.minimize(); }), act('Leave full screen', 'M4 4V2h6v6H8M2 4.500h6V10H2z', () => full(false)), act('Disconnect', 'M2.500 2.500l7 7M9.500 2.500l-7 7', () => win.close()));
    async function start() {
      let html; try { const r = await fetch(resolveAsset(PAGE)); if (!r.ok) throw new Error(String(r.status)); html = await r.text(); } catch { if (win.closed) return; stage.replaceChildren(h('div', { class: 'rd-lost' }, h('p', { role: 'alert' }, `The connection to ${HOST} could not be made. Check that this device is online, then try again.`), h('button', { type: 'button', class: 'btn', onclick: () => { stage.replaceChildren(h('p', { role: 'status' }, `Connecting to ${HOST}...`)); start(); } }, 'Try Again'))); stage.querySelector('button').focus(); return; }
      if (win.closed) return; const quiet = opts.sound === 'none' || settings.get('muted');
      frame = h('iframe', { title: 'The Windows 98 desktop', name: quiet ? 'quiet' : 'sound', sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox', referrerpolicy: 'no-referrer' }); frame.srcdoc = html;
      frame.addEventListener('load', () => { stage.querySelector('p')?.remove(); if (os.wm.active === win) frame.focus(); }, { once: true }); stage.append(frame);
    }
    win.scope.on(window, 'message', (e) => { if (!frame || e.source !== frame.contentWindow) return; if (e.data?.remote === 'mail') launch('contact'); else if (e.data?.remote === 'full') full(); });
    win.keys({ F11: () => full() });
    win.body.append(bar, stage);
    // The size that was chosen is the size of the desktop inside, so the frame comes on top of it.
    if (!os.wm.compact) { const r = win.rect, a = os.wm.area(), [w, t] = want || SIZES[1], wide = Math.min(a.w, w + r.w - stage.clientWidth), tall = Math.min(a.h, t + r.h - stage.clientHeight); win.setRect({ w: wide, h: tall, x: Math.round((a.w - wide) / 2), y: Math.round((a.h - tall) / 2) }); }
    if (!want) full(true); start();
  },
});
