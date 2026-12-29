// Windows Update: looks for a newer copy of this site, and lists what was added.
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { dateText, dateTimeText } from '../core/region.js';
import { check, HISTORY, VERSION } from '../core/updates.js';

const NAME = 'Windows Update';
register({
  id: 'wupdate', name: NAME, icon: 'restore.update', category: 'System', width: 620, height: 450, minWidth: 300, minHeight: 320, single: true, keywords: 'new version update history whats new automatic wuauclt',
  open(win, args, os) {
    let page = 'home', found = null, busy = false; const main = h('div', { class: 'sec-main wu', tabIndex: 0, role: 'region', 'aria-label': NAME, 'aria-live': 'polite' });
    const link = (label, ic, to) => h('button', { type: 'button', class: 'pane-link', onclick: to }, icon(ic, 16), h('span', null, label)), btn = (label, fn, main_) => h('button', { type: 'button', class: main_ ? 'btn default' : 'btn', disabled: busy, onclick: fn }, label);
    const go = (p) => () => { page = p; draw(); }, last = () => { const t = settings.get('updateChecked'); return t ? dateTimeText(t) : 'Never'; };
    async function look() { if (busy) return; busy = true; page = 'home'; found = null; draw(); const r = await check(); busy = false; if (win.closed) return; found = r; draw(); }
    /** The newer copy arrives with a fresh start, after every program had a chance to save. */
    async function install() { if (await os.shell.closeAll()) location.reload(); }
    const SAYS = {
      current: ['success', 'Your computer is up to date', 'This is the newest copy of the site. There is nothing to install.'],
      new: ['shield', 'A newer copy of this site is ready', 'Windows closes your programs, asking you to save first, and starts again with the new copy. Your files and settings stay.'],
      local: ['info', 'This copy does not update itself', 'It was opened from a file on your computer. To get a newer one, open the site or a newer file.'],
      failed: ['warning', 'Windows could not check for updates', 'The site did not answer. Check your connection, then try again.'],
    };
    const PAGES = {
      home: () => { const s = found && SAYS[found.state]; return [h('h2', null, 'Keep your computer up to date'), h('p', null, 'Windows Update asks this site whether a newer copy of it exists. Nothing about you or your files is sent.'),
        busy ? h('p', { class: 'wu-say' }, h('progress', { 'aria-label': 'Checking' }), h('span', null, 'Checking for the latest updates...')) : s ? h('section', { class: 'sec-part' }, h('h3', null, icon(s[0], 16), h('span', null, s[1])), h('p', null, s[2])) : null,
        h('div', { class: 'button-row' }, found?.state === 'new' ? btn('Install Now', install, true) : btn(found ? 'Check Again' : 'Check for Updates', look, true)), h('dl', { class: 'perf-nums' }, h('dt', null, 'Installed copy:'), h('dd', null, VERSION), h('dt', null, 'Last checked:'), h('dd', null, last()))]; },
      history: () => [h('h2', null, 'Review your update history'), h('p', null, 'What was added to this Windows, newest first.'), h('ul', { class: 'wu-list' }, HISTORY.map(([d, t, about]) => h('li', null, icon('success', 16), h('span', null, h('b', null, t), h('br'), about), h('small', null, dateText(new Date(`${d}T12:00`))))))],
    };
    function draw() { const had = main.contains(document.activeElement); main.replaceChildren(...PAGES[page]().filter(Boolean)); main.scrollTop = 0; if (had) (main.querySelector('.btn:not(:disabled)') || main).focus(); }
    const box = (title, ...kids) => h('details', { class: 'pane-box', open: true }, h('summary', null, title), h('div', null, kids));
    win.body.append(h('div', { class: 'explorer-main' }, h('nav', { class: 'task-pane', 'aria-label': 'Task pane' }, box(NAME, link('Check for updates', 'restore', look), link('Review your update history', 'datetime', go('history')), link('Change settings', 'system', () => launch('system', { tab: 'updates' }))), box('See Also', link('Security Center', 'shield', () => launch('security')), link('System Restore', 'restore', () => launch('restore')))), main));
    draw(); main.querySelector('.btn').dataset.autofocus = ''; win.on('args', (a) => a.check && look()); if (args.check) look();
  },
});

/** Looks once, a while after signing in, if Automatic Updates allows it. */
export function autoUpdate(os) {
  const mode = settings.get('autoUpdate'); if (mode === 'off' || os.shell.state !== 'desktop' || Date.now() - settings.get('updateChecked') < 3_600_000) return;
  check().then((r) => { if (r.state === 'new') os.notify({ title: 'Updates are ready for your computer', icon: 'shield', text: 'A newer copy of this site is ready. Click here to install it.', action: () => launch('wupdate', { check: true }) }); });
}
