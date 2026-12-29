// The Network Connections folder, and the wizard that adds to it.
import { panelBars } from '../shell/navbars.js';
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { extOf, TRASH } from '../core/vfs.js';
import { wizard } from '../core/wizard.js';

const LAN = 'Local Area Connection', online = () => navigator.onLine !== false;

register({
  id: 'netconn', name: 'Network Connections', icon: 'network.lan', category: 'Accessories', width: 700, height: 500, minWidth: 300, minHeight: 280, single: true, keywords: 'internet lan status repair ncpa modem online',
  open(win, args, os) {
    const { vfs, dialogs } = os; let sel = 'lan', busy = false;
    const pane = h('nav', { class: 'task-pane', 'aria-label': 'Task pane' }), list = h('div', { class: 'drives', role: 'listbox', 'aria-label': 'Connections', tabIndex: 0, 'data-autofocus': '' });
    const saved = () => { const out = [], walk = (id) => { for (const n of vfs.children(id)) if (n.id !== TRASH) { if (n.type === 'folder') walk(n.id); else if (extOf(n.name) === 'ht') out.push(n); } }; walk('root'); return out; };
    const speed = () => (online() && navigator.connection?.downlink ? `About ${navigator.connection.downlink} Mbps` : 'Not reported');
    const groups = () => [
      ['LAN or High-Speed Internet', [{ id: 'lan', name: LAN, icon: online() ? 'network' : 'offline', state: busy ? 'Repairing' : online() ? 'Connected' : 'Not connected', kind: 'Your browser\'s connection', open: () => launch('netstatus') }]],
      ['Direct and Dial-up', saved().map((n) => ({ id: n.id, name: n.name.replace(/\.ht$/i, ''), icon: 'hyperterm', state: 'HyperTerminal session', kind: `In ${vfs.get(n.parent)?.name || 'My Computer'}`, open: () => launch('hyperterm', { file: n.id }) }))],
      ['Wizard', [{ id: 'new', name: 'New Connection Wizard', icon: 'link', state: 'Wizard', kind: 'Sets up another connection', open: () => launch('newconn') }]],
    ].filter(([, l]) => l.length);
    const all = () => groups().flatMap(([, l]) => l), one = () => all().find((c) => c.id === sel) || all()[0];
    /** Asks this site for its page again, past the browser's own copy, and says what came of it. */
    async function repair() {
      if (busy) return; busy = true; draw(); let text, good = false; const t0 = performance.now(), stop = new AbortController(), off = win.scope.timeout(() => stop.abort(), 10_000);
      if (location.protocol === 'file:') text = 'This copy of Windows was opened from a file, so there is no server to ask. Nothing needs repair.', good = true;
      else { try { const r = await fetch(location.href.split('#')[0], { method: 'HEAD', cache: 'no-store', signal: stop.signal }); good = r.ok; text = r.ok ? `Windows asked ${location.host} for its page again and got an answer in ${Math.max(1, Math.round(performance.now() - t0))} ms. The connection is working.` : `${location.host} answered, but with an error (${r.status}). The connection is working and the problem is at the other end.`; } catch { text = `Windows could not reach ${location.host}. Check that this device is online, then try again.`; } }
      off(); busy = false; if (win.closed) return; draw(); dialogs.alert({ title: `Repair ${LAN}`, owner: win, icon: good ? 'info' : 'warning', text });
    }
    const items = () => { const c = one(); return [{ label: c.id === 'lan' ? '&Status' : '&Open', bold: true, action: c.open }, ...(c.id === 'lan' ? [{ label: 'Re&pair', disabled: busy, action: repair }] : c.id === 'new' ? [] : [{ label: 'Open Containing &Folder', action: () => launch('explorer', { folder: vfs.get(c.id).parent }) }])]; };
    const link = (label, ic, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, label)), box = (title, ...kids) => h('details', { class: 'pane-box', open: true }, h('summary', null, title), h('div', null, kids.filter(Boolean)));
    function draw() {
      const n = all().length; status.firstChild.textContent = `${n} object${n === 1 ? '' : 's'}`;
      const c = one(); sel = c.id; const had = pane.contains(document.activeElement) && document.activeElement.textContent;
      list.replaceChildren(...groups().map(([t, l], i) => h('section', { role: 'group', 'aria-labelledby': `nc${win.id}-g${i}` }, h('h3', { id: `nc${win.id}-g${i}` }, t), h('div', null, l.map((x) => h('div', { class: 'drive', role: 'option', id: `nc${win.id}-${x.id}`, 'aria-selected': String(x.id === sel), dataset: { id: x.id } }, icon(x.icon, 48), h('span', null, h('b', null, x.name), h('small', null, x.state))))))));
      list.setAttribute('aria-activedescendant', `nc${win.id}-${sel}`);
      pane.replaceChildren(
        box('Network Tasks', link('Create a new connection', 'link', () => launch('newconn')), link('Set up a home or small office network', 'netsetup', () => launch('netsetup')), c.id === 'lan' ? link('View status of this connection', 'network', c.open) : c.id === 'new' ? null : link('Open this connection', 'hyperterm', c.open), c.id === 'lan' ? link('Repair this connection', 'success', repair) : null),
        box('See Also', link('Connect to another computer', 'remote', () => launch('remote')), link('Internet Options', 'browser', () => launch('inetopt')), link('Network help', 'help', () => launch('help', { topic: 'network' }))),
        box('Other Places', link('Control Panel', 'control', () => launch('control')), link('My Network Places', 'network', () => launch('explorer', { folder: 'network' })), link('My Computer', 'computer', () => launch('explorer', { folder: 'computer' }))),
        box('Details', h('p', { class: 'pane-info' }, h('b', null, c.name), h('br'), c.kind, h('br'), c.state, c.id === 'lan' ? [h('br'), `Speed: ${speed()}`] : '')));
      if (had) [...pane.querySelectorAll('button')].find((b) => b.textContent === had)?.focus();
    }
    list.addEventListener('pointerdown', (e) => { const o = e.target.closest('.drive'); if (o && o.dataset.id !== sel) { sel = o.dataset.id; draw(); } });
    list.addEventListener('dblclick', (e) => { if (document.elementFromPoint(e.clientX, e.clientY)?.closest('.drive')) one().open(); }); /* the first click may have drawn the list anew */
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (e.target.closest('.drive') || !e.clientX) os.menu(items(), { x: e.clientX, y: e.clientY }, { label: 'Connection' }); });
    list.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); one().open(); return; } if (!/^(Arrow|Home|End)/.test(e.key) || e.altKey) return; e.preventDefault();
      const l = all(), i = l.findIndex((c) => c.id === sel), to = e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : i + (/Up|Left/.test(e.key) ? -1 : 1); sel = l[Math.min(l.length - 1, Math.max(0, to))].id; draw(); list.querySelector('[aria-selected="true"]').scrollIntoView({ block: 'nearest' });
    });
    let view = 'tiles'; const status = h('div', { class: 'statusbar', role: 'status' }, h('span')), viewItems = () => [['tiles', 'Tile&s'], ['icons', 'Ico&ns']].map(([k, label]) => ({ label, radio: view === k, action: () => { view = list.dataset.view = k; } }));
    win.branded = true;
    win.setMenu(() => [
      { label: '&File', items: [...items(), { sep: true }, { label: '&New Connection...', action: () => launch('newconn') }, { sep: true }, { label: '&Close', action: () => win.close() }] },
      { label: '&View', items: [...viewItems(), { sep: true }, { label: '&Refresh', shortcut: 'F5', action: draw }] },
      { label: 'Adva&nced', items: [{ label: '&Internet Options...', action: () => launch('inetopt') }, { label: '&Services', action: () => launch('services') }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'network' }) }] },
    ]);
    win.keys({ F5: draw }); for (const t of ['online', 'offline']) win.scope.on(window, t, draw); win.scope.on(vfs, 'change', draw);
    win.body.append(...panelBars(os, win, viewItems), h('div', { class: 'explorer-main' }, pane, list), status); draw();
  },
});

const KINDS = [
  ['web', 'Connect to the Internet', 'Opens Internet Explorer, so you can browse the Web.', 'Your browser is already looking after the connection to the Internet, so there is nothing to set up. Internet Explorer opens when you click Finish.', () => launch('browser')],
  ['place', 'Connect to a network place', 'Puts a shortcut to a web site or folder in My Network Places.', 'The Add Network Place Wizard opens when you click Finish.', () => launch('addplace')],
  ['direct', 'Set up an advanced connection', 'Calls the Darkroom BBS, or a device on a serial port, with HyperTerminal.', 'HyperTerminal opens when you click Finish. Save the session there and it shows in Network Connections.', () => launch('hyperterm')],
];
register({
  id: 'newconn', name: 'New Connection Wizard', icon: 'network', category: null, width: 480, height: 370, minWidth: 300, minHeight: 350, resizable: false, single: true,
  open(win) {
    let kind = 'web'; const pick = () => KINDS.find((k) => k[0] === kind);
    const radios = KINDS.map(([id, label, about]) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name: `nc-kind-${win.id}`, value: id, checked: id === kind, onchange: () => { kind = id; } }), h('span', null, h('b', null, label), h('br'), about)));
    wizard(win, [
      () => [h('h2', null, 'Welcome to the New Connection Wizard'), h('p', null, 'This wizard helps you connect to the Internet, to a network place, or straight to another computer.'), h('p', null, 'To continue, click Next.')],
      () => [h('h2', null, 'Network Connection Type'), h('p', null, 'What do you want to do?'), ...radios],
      () => [h('h2', null, 'Completing the New Connection Wizard'), h('p', null, pick()[3]), h('p', null, 'To close this wizard, click Finish.')],
    ], () => pick()[4]());
  },
});
