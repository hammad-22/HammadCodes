// Security Center. Everything it reports is read from the browser when the
// window opens; nothing here pretends to be a real firewall or virus scanner.
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { storage } from '../core/storage.js';
import { settings } from '../core/settings.js';

/** What the address of the page says about the connection. */
export function connection({ protocol, hostname }) {
  if (protocol === 'file:') return { state: 'on', label: 'LOCAL', text: 'This copy of Windows was opened from a file on your computer. No connection is needed.' };
  if (['localhost', '127.0.0.1', '[::1]'].includes(hostname) || hostname.endsWith('.localhost')) return { state: 'on', label: 'LOCAL', text: 'This copy of Windows comes from your own computer. It did not travel over the Internet.' };
  if (protocol === 'https:') return { state: 'on', label: 'ON', text: `The connection to ${hostname} is encrypted.` };
  return { state: 'off', label: 'OFF', text: `The connection to ${hostname} is not encrypted. Others on your network could read or change what is sent.` };
}

register({
  id: 'security', name: 'Security Center', icon: 'shield', category: 'System', width: 600, height: 440, minWidth: 300, minHeight: 300, single: true, keywords: 'protection privacy firewall safe cookies storage',
  open(win, args, os) {
    const main = h('div', { class: 'sec-main', tabIndex: 0, role: 'region', 'aria-label': 'Security essentials' });
    const link = (label, ic, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, label));
    const pane = h('nav', { class: 'task-pane', 'aria-label': 'Task pane' },
      h('details', { class: 'pane-box', open: true }, h('summary', null, 'Resources'), h('div', null, link('Check the network connection', 'network', () => launch('netstatus')), link('Make a restore point', 'restore', () => launch('restore')), link('Free up disk space', 'cleanup', () => launch('cleanup')), link('Check for the latest updates', 'restore', () => launch('wupdate', { check: true })), link('Get help', 'help', () => launch('help')))));
    const part = (name, ic, { state, label, text }, ...more) => h('section', { class: 'sec-part' }, h('h3', null, icon(ic, 16), h('span', null, name), h('b', { class: `sec-state ${state}` }, label)), h('p', null, text), more);
    async function draw() {
      const store = navigator.storage;
      const kept = storage.available ? await store?.persisted?.().catch(() => false) : false;
      if (win.closed) return;
      const files = !storage.available ? { state: 'off', label: 'OFF', text: 'Your browser does not let this page save anything. Your files will be gone when you close the page.' }
        : kept ? { state: 'on', label: 'ON', text: 'Your browser has promised to keep your documents and settings until you delete them.' }
          : { state: 'warn', label: 'BASIC', text: 'Your documents and settings are saved, but your browser may clear them when it runs low on space.' };
      const ask = h('button', { type: 'button', class: 'btn', onclick: async () => {
        const ok = await store.persist().catch(() => false);
        if (win.closed) return;
        await draw();
        if (!ok) os.dialogs.alert({ title: 'Security Center', owner: win, text: 'Your browser chose not to give this page protected storage. Browsers often allow it after you visit a page a few times or bookmark it.' });
      } }, 'Protect my files');
      main.replaceChildren(h('h2', null, 'Security essentials'), h('p', null, 'Security Center shows how your visit is protected.'),
        part('Connection', 'network', connection(location)),
        part('File protection', 'cleanup', files, storage.available && !kept && store?.persist ? h('div', { class: 'button-row' }, ask) : null),
        part('Automatic Updates', 'restore', settings.get('autoUpdate') === 'off' ? { state: 'warn', label: 'OFF', text: 'Windows does not check by itself whether a newer copy of this site exists.' } : { state: 'on', label: 'ON', text: 'Windows checks for a newer copy of this site after you log on, and asks before it installs one.' }, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => launch('system', { tab: 'updates' }) }, 'Change settings'))),
        part('Your computer', 'shield', { state: 'on', label: 'ON', text: 'This Windows is a web page. Its programs run inside your browser and cannot open files on your real computer unless you choose them.' }));
    }
    win.scope.add(settings.on('autoUpdate', draw)); win.body.append(h('div', { class: 'explorer-main' }, pane, main));
    draw();
  },
});
