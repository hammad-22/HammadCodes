// View workgroup computers, and the Network Setup Wizard that names this one.
import { h } from '../core/util.js';
import { launch } from '../core/registry.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { neighbors } from '../core/neighbors.js';
import { services } from '../core/services.js';
import { wizard } from '../core/wizard.js';
import { panelBars } from '../shell/navbars.js';
import { showMessage } from '../shell/workgroup.js';

export const NAME_RULE = 'Use up to 15 letters, numbers and hyphens, and not only numbers.', goodName = (v) => /^(?!\d+$)[a-z0-9-]{1,15}$/i.test(v.trim());

export const app = {
  open(win, args, os) {
    const { dialogs } = os, all = neighbors(); let sel = 'me', view = 'tiles'; const pane = h('nav', { class: 'task-pane', 'aria-label': 'Task pane' }), list = h('div', { class: 'drives', role: 'listbox', 'aria-label': 'Computers in the workgroup', tabIndex: 0, 'data-autofocus': '' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const share = () => { if (!settings.get('netSharing')) { dialogs.error(`\\\\${all.name} is not accessible. File sharing is turned off on this computer.\n\nThe Network Setup Wizard can turn it on.`, 'Workgroup', win); return; } launch('explorer', { folder: 'shared' }); };
    const items = () => [{ id: 'me', name: all.name, note: settings.get('computerNote') || 'This computer', about: settings.get('netSharing') ? 'Shares Shared Documents' : 'Shares nothing', open: share }, ...all.list().map((o) => ({ id: o.id, name: o.name, note: 'Another window of this Windows', about: 'Open in this browser', open: () => write(o) })), { id: 'win98', name: 'WIN98', note: 'The Windows 98 edition of this site', about: 'Takes Remote Desktop connections', open: () => launch('remote') }], one = () => items().find((c) => c.id === sel) || items()[0];
    /** Sends a message, as NET SEND does. */
    async function write(o = one()) {
      if (o.id === 'win98') return; const text = await dialogs.prompt({ title: `Send a Message to ${o.name}`, owner: win, icon: 'mail', text: 'Message:', value: '', ok: 'Send', validate: (v) => (!v.trim() ? 'Type a message.' : v.length > 500 ? 'Use up to 500 characters.' : null) }); if (!text || win.closed) return;
      if (o.id === 'me') { if (services.running('messenger')) showMessage(os, { from: all.name, to: all.name, text }); else dialogs.error('The Messenger service is not started.', 'Workgroup', win); return; }
      const ok = await all.send(o.id, text); if (win.closed) return; if (ok) { status.firstChild.textContent = `The message was sent to ${o.name}.`; os.announce(status.textContent); } else dialogs.error(`${o.name} did not take the message. It may be closed, or its Messenger service may be stopped.`, 'Workgroup', win);
    }
    const link = (label, ic, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, label)), box = (title, ...kids) => h('details', { class: 'pane-box', open: true }, h('summary', null, title), h('div', null, kids.filter(Boolean)));
    function draw() {
      const l = items(), c = one(), group = settings.get('workgroup'); sel = c.id; win.setTitle(group.charAt(0) + group.slice(1).toLowerCase()); const had = pane.contains(document.activeElement) && document.activeElement.textContent;
      list.replaceChildren(h('section', { role: 'group', 'aria-label': group }, h('div', null, l.map((x) => h('div', { class: 'drive', role: 'option', id: `wg${win.id}-${x.id}`, 'aria-selected': String(x.id === sel), dataset: { id: x.id } }, icon('computer', 48), h('span', null, h('b', null, x.name), h('small', null, x.note))))))); list.setAttribute('aria-activedescendant', `wg${win.id}-${sel}`); status.firstChild.textContent = `${l.length} objects`;
      pane.replaceChildren(box('Network Tasks', link('View network connections', 'network', () => launch('netconn')), link('Set up a home or small office network', 'netsetup', () => launch('netsetup')), c.id === 'win98' ? link('Connect to this computer', 'remote', c.open) : link('Send a message', 'mail', () => write())), box('Other Places', link('My Network Places', 'network', () => launch('explorer', { folder: 'network' })), link('My Computer', 'computer', () => launch('explorer', { folder: 'computer' })), link('Shared Documents', 'documents', () => launch('explorer', { folder: 'shared' }))), box('Details', h('p', { class: 'pane-info' }, h('b', null, c.name), h('br'), c.note, h('br'), c.about)));
      if (had) [...pane.querySelectorAll('button')].find((b) => b.textContent === had)?.focus();
    }
    const menuItems = () => { const c = one(); return [{ label: c.id === 'win98' ? '&Connect...' : c.id === 'me' ? '&Open' : '&Send a Message...', bold: true, action: c.open }, ...(c.id === 'me' ? [{ label: '&Send a Message...', action: () => write() }, { sep: true }, { label: 'P&roperties', action: () => launch('system', { tab: 'name' }) }] : [])]; };
    list.addEventListener('pointerdown', (e) => { const o = e.target.closest('.drive'); if (o && o.dataset.id !== sel) { sel = o.dataset.id; draw(); } }); list.addEventListener('dblclick', (e) => { if (document.elementFromPoint(e.clientX, e.clientY)?.closest('.drive')) one().open(); }); /* the first click may have drawn the list anew */ list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (e.target.closest('.drive') || !e.clientX) os.menu(menuItems(), { x: e.clientX, y: e.clientY }, { label: 'Computer' }); });
    list.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); one().open(); return; } if (!/^(Arrow|Home|End)/.test(e.key) || e.altKey) return; e.preventDefault(); const l = items(), i = l.findIndex((c) => c.id === sel), to = e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : i + (/Up|Left/.test(e.key) ? -1 : 1); sel = l[Math.min(l.length - 1, Math.max(0, to))].id; draw(); list.querySelector('[aria-selected="true"]').scrollIntoView({ block: 'nearest' }); });
    const viewItems = () => [['tiles', 'Tile&s'], ['icons', 'Ico&ns']].map(([k, label]) => ({ label, radio: view === k, action: () => { view = list.dataset.view = k; } })); win.branded = true;
    win.setMenu(() => [{ label: '&File', items: [...menuItems(), { sep: true }, { label: '&Close', action: () => win.close() }] }, { label: '&View', items: [...viewItems(), { sep: true }, { label: '&Refresh', shortcut: 'F5', action: draw }] }, { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'workgroup' }) }] }]);
    win.keys({ F5: draw }); win.scope.on(all, 'change', draw); for (const k of ['computerName', 'computerNote', 'workgroup', 'netSharing']) win.scope.on(settings, k, draw); win.body.append(...panelBars(os, win, viewItems), h('div', { class: 'explorer-main' }, pane, list), status); draw();
  },
};

export const setup = {
  open(win, args, os) {
    const id = (k) => `nset-${win.id}-${k}`, input = (k, value, max) => h('input', { class: 'field', id: id(k), type: 'text', value, maxLength: max, autocomplete: 'off', spellcheck: false }), note = input('note', settings.get('computerNote'), 48), name = input('name', settings.get('computerName'), 15), group = input('group', settings.get('workgroup'), 15), err = h('p', { class: 'field-error', role: 'alert' }), bar = h('progress', { max: 100, value: 0, style: { width: '100%' }, 'aria-label': 'Setting up the network' }), said = h('p', { role: 'status' }); let share = settings.get('netSharing'), done = false;
    const upper = (el) => el.value.trim().toUpperCase(), field = (label, el, hint) => [h('label', { for: el.id }, label), el, hint ? h('p', { class: 'hint' }, hint) : null], pick = (v, title, text) => h('label', { class: 'check-row np-choice' }, h('input', { type: 'radio', name: id('share'), checked: share === v, onchange: () => { share = v; } }), h('span', null, h('b', null, title), h('br'), text)), check = (el, what) => { err.textContent = goodName(el.value) ? '' : `${what} ${NAME_RULE}`; if (!err.textContent) return true; el.focus(); el.select(); return false; };
    /** Puts the choices in place, a step at a time, as the bar moves. */
    async function apply() { if (done) return true; const wait = (ms) => new Promise((r) => { win.scope.timeout(r, ms); win.scope.add(r); }); for (const [text, at, fn] of [['Naming this computer', 30, () => { settings.set('computerNote', note.value.trim()); settings.set('computerName', upper(name)); }], ['Joining the workgroup', 60, () => settings.set('workgroup', upper(group))], ['Setting up file sharing', 90, () => settings.set('netSharing', share)], ['Looking for other computers', 100, () => neighbors().back()]]) { said.textContent = `${text}...`; await wait(350); if (win.closed) return false; fn(); bar.value = at; } await wait(250); done = true; return !win.closed; }
    wizard(win, [
      () => [h('h2', null, 'Welcome to the Network Setup Wizard'), h('p', null, 'This wizard helps you name this computer, join a workgroup, and share files with the other computers in it.'), h('p', null, 'The workgroup is every tab and window of this browser that has this Windows open. Nothing goes out to a real network.'), h('p', null, 'To continue, click Next.')],
      () => { err.textContent = ''; return { body: [h('h2', null, 'Give this computer a description and name'), ...field('Computer description:', note, 'Examples: Family Room Computer or Studio Computer'), ...field('Computer name:', name, `The current computer name is ${settings.get('computerName')}.`), err], ok: () => check(name, 'That name cannot be used.') }; },
      () => { err.textContent = ''; return { body: [h('h2', null, 'Name your network'), h('p', null, 'Give all computers on your network the same workgroup name.'), ...field('Workgroup name:', group, 'Examples: HOME or OFFICE'), err], ok: () => check(group, 'That name cannot be used.') }; },
      () => [h('h2', null, 'File and printer sharing'), h('p', null, 'What do you want to do?'), h('div', { class: 'np-list', role: 'radiogroup', 'aria-label': 'File sharing' }, pick(true, 'Turn on file and printer sharing', 'Shared Documents can be opened from the workgroup.'), pick(false, 'Turn off file and printer sharing', 'This computer shows in the workgroup, but shares nothing.'))],
      () => ({ body: [h('h2', null, 'Ready to apply network settings'), h('p', null, 'The wizard will apply the following settings. To apply them, click Next.'), h('dl', { class: 'perf-nums' }, [['Computer description:', note.value.trim() || '(none)'], ['Computer name:', upper(name)], ['Workgroup name:', upper(group)], ['File sharing:', share ? 'Turned on' : 'Turned off']].map(([k, v]) => [h('dt', null, k), h('dd', null, v)])), bar, said], ok: apply }),
      () => [h('h2', null, 'Completing the Network Setup Wizard'), h('p', null, 'You have successfully set up this computer for home or small office networking.'), h('p', null, 'Open this site in another tab, and it joins the workgroup by itself. NET SEND in the Command Prompt sends it a message.'), h('p', null, 'To close this wizard, click Finish.')],
    ], () => launch('workgroup'));
  },
};
