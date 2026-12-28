// The connection's status, and the wizard that adds a web address or a
// folder to My Network Places. Every figure here comes from the browser itself.
import { register, launch } from '../core/registry.js';
import { h, formatBytes } from '../core/util.js';
import { icon } from '../core/icons.js';
import { tabs } from '../core/tabs.js';
import { wizard } from '../core/wizard.js';
import { normalizeUrl } from '../core/web-address.js';

const span = (s) => `${s >= 86400 ? `${Math.floor(s / 86400)} day${s >= 172800 ? 's' : ''} ` : ''}${[Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, Math.floor(s) % 60].map((n) => String(n).padStart(2, '0')).join(':')}`;
let since = 0; // when the connection last came back, on the page's own clock
addEventListener('online', () => { since = performance.now(); });

register({
  id: 'netstatus', name: 'Network Connection', icon: 'network', category: null, width: 370, height: 400, minWidth: 300, minHeight: 360, resizable: false, single: true, keywords: 'internet online connection status',
  open(win) {
    const rows = (list) => h('dl', { class: 'wizard-sum' }, list.flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)])), group = (t, ...kids) => h('fieldset', null, h('legend', null, t), kids);
    const o = Object.fromEntries(['status', 'time', 'speed', 'files', 'bytes'].map((k) => [k, h('output')])), lights = h('div', { class: 'net-lights' }, icon('network', 48));
    let heard = -1;
    function draw() {
      const on = navigator.onLine !== false, got = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')], bytes = got.reduce((t, r) => t + (r.transferSize || 0), 0), mbps = navigator.connection?.downlink;
      const put = (k, v) => { if (o[k].textContent !== v) o[k].textContent = v; };
      put('status', on ? 'Connected' : 'Not connected'); put('time', on ? span((performance.now() - since) / 1000) : ''); put('speed', on && mbps ? `About ${mbps} Mbps` : 'Not reported'); put('files', String(got.length)); put('bytes', formatBytes(bytes));
      lights.classList.toggle('busy', heard >= 0 && bytes !== heard); lights.classList.toggle('off', !on); heard = bytes;
    }
    const t = tabs([
      { id: 'general', label: 'General', build: () => h('div', { class: 'display-tab' }, group('Connection', rows([['Status:', o.status], ['Duration:', o.time], ['Speed:', o.speed]])), group('Activity', lights, rows([['Files loaded:', o.files], ['Received:', o.bytes]]))) },
      { id: 'support', label: 'Support', build: () => h('div', { class: 'display-tab' }, group('Internet Protocol', rows([['Page address:', location.protocol === 'file:' ? 'Opened from a file' : location.host], ['Secure:', location.protocol === 'https:' ? 'Yes' : 'No'], ['Cookies:', navigator.cookieEnabled ? 'Allowed' : 'Blocked']])), h('p', { class: 'hint' }, 'These figures come from your browser and stay in this window.')) },
    ]);
    win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => launch('explorer', { folder: 'network' }) }, 'Network Places'), h('button', { type: 'button', class: 'btn default', 'data-autofocus': '', onclick: () => win.close() }, 'Close')));
    win.keys({ Escape: () => win.close() }); win.scope.interval(draw, 1000); win.scope.on(window, 'online', draw); win.scope.on(window, 'offline', draw); draw();
  },
});

register({
  id: 'addplace', name: 'Add Network Place Wizard', icon: 'network', category: null, width: 480, height: 350, minWidth: 300, minHeight: 320, resizable: false, single: true,
  open(win, args, os) {
    const field = (value = '') => h('input', { class: 'field', type: 'text', maxLength: 500, autocomplete: 'off', spellcheck: false, value }), addr = field(), name = field(), show = h('input', { type: 'checkbox', checked: true }), err = h('p', { class: 'hint', role: 'alert' }), { vfs, files, dialogs } = os;
    addr.id = `np-a-${win.id}`; name.id = `np-n-${win.id}`; name.maxLength = 60; let kind = 'web', url = '', folder = null, given = '';
    const small = (label, fn) => h('button', { type: 'button', class: 'btn small', onclick: fn }, label), pick = (k) => { if (k !== kind) addr.value = ''; kind = k; };
    const choice = (k, title, text) => h('label', { class: 'check-row np-choice' }, h('input', { type: 'radio', name: `np-k-${win.id}`, checked: kind === k, onchange: () => pick(k) }), icon(k === 'web' ? 'browser' : 'folder', 32), h('span', null, h('b', null, title), h('br'), text));
    const browse = async () => { const at = vfs.resolve(addr.value)?.type === 'folder' ? vfs.resolve(addr.value).id : 'shared', got = await files.pickFolder({ title: 'Browse For Folder', verb: 'OK', start: at, owner: win, text: 'Select the folder this network place should open.', allow: (id) => id !== 'network' && !vfs.isInside(id, 'network') }); if (got && !win.closed) { addr.value = vfs.path(got); err.textContent = ''; addr.focus(); } };
    const examples = () => dialogs.alert({ title: 'Add Network Place Wizard', owner: win, icon: 'info', text: 'A web site:\n    https://www.example.com\n    www.example.com/photos\n\nA folder on this computer:\n    C:\\Hammad\\Shared Documents' });
    const suggest = (text) => { if (!name.value.trim() || name.value === given) name.value = given = text; };
    const found = () => {
      if (kind === 'folder' || /^[a-z]:/i.test(addr.value.trim())) { const n = vfs.resolve(addr.value); if (addr.value.trim() && n?.type === 'folder' && !vfs.isInside(n.id, 'network')) { folder = n.id; suggest(n.parent ? n.name : 'Local Disk (C)'); return true; } err.textContent = 'The folder you entered does not appear to be valid. Click Browse to find it.'; return false; }
      folder = null; url = normalizeUrl(addr.value); if (url && /^https?:/.test(url)) { suggest(new URL(url).hostname.replace(/^www\./, '')); return true; }
      err.textContent = 'That is not a web address. Check the spelling and try again.'; return false;
    };
    wizard(win, [
      () => [h('h2', null, 'Welcome to the Add Network Place Wizard'), h('p', null, 'This wizard puts a shortcut in My Network Places to a web site you visit often, or to a folder on this computer.'), h('p', null, 'To continue, click Next.')],
      () => [h('h2', null, 'Where do you want to create this network place?'), h('div', { class: 'np-list', role: 'radiogroup', 'aria-label': 'Kind of network place' }, choice('web', 'A web site', 'Opens the address in Internet Explorer.'), choice('folder', 'A folder on this computer', 'Opens the folder in Windows Explorer.'))],
      () => { err.textContent = ''; return { body: [h('h2', null, 'What is the address of this network place?'), h('label', { for: addr.id }, 'Internet or network address:'), h('div', { class: 'np-addr' }, addr, kind === 'folder' ? small('Browse...', browse) : null), h('p', null, h('button', { type: 'button', class: 'inline-link', onclick: examples }, 'View some examples')), err], ok: () => found() || (addr.focus(), false) }; },
      () => { err.textContent = ''; return { body: [h('h2', null, 'What do you want to name this place?'), h('p', null, 'Create a name for this shortcut that will help you easily identify this network place:'), h('p', { class: 'np-where' }, folder ? vfs.path(folder) : url), h('label', { for: name.id }, 'Type a name for this network place:'), name, err], ok: () => { const n = name.value.trim(); err.textContent = !n ? 'Type a name.' : /[\\/:*?"<>|]/.test(n) ? 'A name cannot contain any of these: \\ / : * ? " < > |' : ''; if (!err.textContent) return true; name.focus(); return false; } }; },
      () => [h('h2', null, 'Completing the Add Network Place Wizard'), h('p', null, 'You have successfully created this network place:'), h('p', null, h('b', null, name.value.trim())), h('label', { class: 'check-row' }, show, h('span', null, 'Open this network place when I click Finish')), h('p', null, 'To close this wizard, click Finish.')],
    ], () => {
      const label = name.value.trim(); let made;
      try { made = vfs.create('network', folder ? { name: label, app: { id: 'explorer', args: { folder } }, link: true } : { name: `${label.replace(/\.url$/i, '')}.url`, type: 'file', content: url }, { unique: true }); } catch (e) { dialogs.error(e.message, 'Add Network Place Wizard'); return; }
      launch('explorer', { folder: 'network' }); if (show.checked) files.open(made);
    });
  },
});
