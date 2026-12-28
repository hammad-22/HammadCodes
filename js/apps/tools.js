// The small system programs: Volume Control, Disk Cleanup
// and About Windows.
import { register, launch } from '../core/registry.js';
import { h, formatBytes } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { play, LINES } from '../core/sound.js';
import { TRASH } from '../core/vfs.js';
import { tabs } from '../core/tabs.js';
import { keepNewest, olderSize, points } from '../core/restore.js';
import { person } from '../content.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const helpMenu = (os, win, name, text) => ({ label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }, { sep: true }, { label: `&About ${name}`, action: () => os.dialogs.alert({ title: name, owner: win, text }) }] });

// ---- Volume Control ----
register({
  id: 'volume', name: 'Volume Control', icon: 'volume', category: 'Accessories', width: 506, height: 352, minWidth: 300, minHeight: 310, resizable: false, single: true, keywords: 'sound mixer balance mute loud music games',
  open(win, args, os) {
    const get = (id) => ({ v: 1, b: 0, m: false, ...settings.get('mixer')[id] }), put = (id, part) => settings.set('mixer', { ...settings.get('mixer'), [id]: { ...get(id), ...part } });
    const speaker = () => { const i = icon('volume', 12); i.setAttribute('aria-hidden', 'true'); return i; };
    const column = (name, read, write, sample, all = false) => {
      const vol = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': `${name} volume` }), bal = h('input', { type: 'range', min: -100, max: 100, step: 10, 'aria-label': `${name} balance` }), mute = h('input', { type: 'checkbox' });
      const sync = () => { const l = read(); vol.value = Math.round(l.v * 100); vol.setAttribute('aria-valuetext', `${vol.value}%`); bal.value = Math.round(l.b * 100); mute.checked = l.m; };
      vol.addEventListener('input', () => write({ v: vol.value / 100 })); if (sample) vol.addEventListener('change', () => play('ding'));
      bal.addEventListener('input', () => write({ b: bal.value / 100 })); bal.addEventListener('dblclick', () => write({ b: 0 })); if (sample) bal.addEventListener('change', () => play('ding'));
      mute.addEventListener('change', () => write({ m: mute.checked }));
      sync();
      return [h('section', null, h('h3', null, name), h('small', null, 'Balance:'), h('div', { class: 'mix-balance' }, speaker(), bal, speaker()), h('small', null, 'Volume:'), h('div', { class: 'up' }, vol), h('label', null, mute, all ? ' Mute all' : ' Mute')), sync];
    };
    const all = [
      column('Volume Control', () => ({ v: settings.get('volume'), b: settings.get('balance'), m: settings.get('muted') }), (p) => { if (p.b !== undefined) settings.set('balance', p.b); if (p.v !== undefined) settings.set('volume', p.v); if (p.m !== undefined) settings.set('muted', p.m); }, true, true),
      ...LINES.map(([id, name]) => column(name, () => get(id), (p) => put(id, p), id === 'events')),
    ];
    for (const k of ['volume', 'muted', 'balance', 'mixer']) win.scope.on(settings, k, () => all.forEach(([, sync]) => sync()));
    const reset = () => { settings.set('mixer', {}); settings.set('muted', false); settings.set('balance', 0); settings.set('tone', { bass: 0, treble: 0 }); };
    const room = h('div', { class: 'mix' }, all.map(([el]) => el)), lines = () => LINES.forEach(([id], i) => { all[i + 1][0].hidden = settings.get('mixerHidden').includes(id); }); lines(); win.scope.on(settings, 'mixerHidden', lines);
    // Advanced Controls: a button under the first line, for the tone of everything.
    const advanced = () => os.dialogs.modal({ title: 'Advanced Controls for Volume Control', owner: win, width: 380, build(w, done) {
      const slide = (key, name) => { const el = h('input', { type: 'range', min: -100, max: 100, step: 10, value: Math.round(settings.get('tone')[key] * 100), 'aria-label': name }), say = () => el.setAttribute('aria-valuetext', +el.value ? `${el.value > 0 ? '+' : ''}${(el.value * 0.12).toFixed(1)} decibels` : 'Normal'); say();
        el.addEventListener('input', () => { settings.set('tone', { ...settings.get('tone'), [key]: el.value / 100 }); say(); }); el.addEventListener('dblclick', () => { el.value = 0; el.dispatchEvent(new Event('input')); }); el.addEventListener('change', () => play('ding'));
        return h('div', { class: 'tone-row' }, h('span', { 'aria-hidden': 'true' }, `${name}:`), h('small', { 'aria-hidden': 'true' }, 'Low'), el, h('small', { 'aria-hidden': 'true' }, 'High')); };
      w.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'These settings can be used to make fine adjustments to your audio.'), h('fieldset', null, h('legend', null, 'Tone Controls'), h('p', null, 'These settings control how the tone of your audio sounds.'), slide('bass', 'Bass'), slide('treble', 'Treble'))),
        h('div', { class: 'button-row' }, btn('Close', () => done(true), { 'data-autofocus': '' })));
    } });
    const bAdvanced = btn('Advanced', advanced, { 'aria-label': 'Advanced controls for Volume Control' }); all[0][0].append(bAdvanced);
    const tall = () => (settings.get('mixerAdvanced') ? 384 : 352), showAdvanced = () => { bAdvanced.hidden = !settings.get('mixerAdvanced'); if (!os.wm.compact) win.setRect({ h: tall() }); }; showAdvanced(); win.scope.on(settings, 'mixerAdvanced', showAdvanced);
    // Ctrl+S makes the window small, and full again, as it did in XP.
    let small = false; win.keys({ 'Mod+S': () => { if (os.wm.compact) return; small = !small; win.el.classList.toggle('mix-small', small); win.min.h = small ? 200 : 310; win.setRect({ h: small ? 218 : tall() }); all[0][0].querySelector('.up input').focus(); } });
    const properties = () => os.dialogs.modal({ title: 'Properties', owner: win, width: 320, build(w, done) {
      const boxes = LINES.map(([id, name]) => [id, h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked: !settings.get('mixerHidden').includes(id) }), ` ${name}`)]);
      w.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'Mixer device: Windows Audio'), h('fieldset', null, h('legend', null, 'Show the following volume controls:'), boxes.map(([, el]) => el))),
        h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => { settings.set('mixerHidden', boxes.filter(([, el]) => !el.firstChild.checked).map(([id]) => id)); done(true); } }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(false) }, 'Cancel')));
    } });
    win.setMenu(() => [{ label: '&Options', items: [{ label: 'P&roperties', action: properties }, { label: '&Advanced Controls', checked: settings.get('mixerAdvanced'), action: () => settings.set('mixerAdvanced', !settings.get('mixerAdvanced')) }, { sep: true }, { label: '&Sounds and Audio Devices', action: () => launch('sounds') }, { label: '&Reset balance and lines', action: reset }, { sep: true }, { label: 'E&xit', action: () => win.close() }] }, helpMenu(os, win, 'Volume Control', 'Windows Sounds are the system events, Music is Media Player, and Games are the pinball tables. Double-click a balance slider to center it. Press Ctrl+S for a smaller window.')]);
    win.body.append(room, h('div', { class: 'statusbar' }, h('span', null, 'Windows Audio')));
  },
});

// ---- Disk Cleanup ----
register({
  id: 'cleanup', name: 'Disk Cleanup', icon: 'cleanup', category: 'System', width: 390, height: 480, minWidth: 300, minHeight: 380, resizable: false, single: true, keywords: 'free space delete temporary recycle',
  open(win, args, os) {
    const { vfs, dialogs } = os; win.setTitle('Disk Cleanup for (C:)');
    const bytes = (v) => new TextEncoder().encode(JSON.stringify(v)).length;
    const listed = (k) => (settings.get(k).length ? bytes(settings.get(k)) : 0);
    const ITEMS = [
      { name: 'Recycle Bin', icon: 'recycle', on: true, size: () => vfs.size(TRASH), view: () => launch('explorer', { folder: TRASH }), text: 'The Recycle Bin holds files you have deleted. They are not permanently removed until you empty it.', clean: () => vfs.emptyTrash() },
      { name: 'Internet Explorer history', icon: 'browser', on: false, size: () => listed('webHistory'), text: 'The list of pages you opened in Internet Explorer here, which the History bar shows. Your favorites stay.', clean: () => settings.set('webHistory', []) },
      { name: 'Recently used programs', icon: 'run', on: true, size: () => listed('recentApps') + (Object.keys(settings.get('appUse')).length ? bytes(settings.get('appUse')) : 0), text: 'The list of programs you opened, which the Start menu shows, and how often you used each. Clearing it removes no programs.', clean: () => { settings.set('recentApps', []); settings.set('appUse', {}); } },
      { name: 'Recent documents', icon: 'documents', on: true, size: () => listed('recentDocs'), text: 'The list of files you opened, which My Recent Documents shows. The files themselves stay.', clean: () => settings.set('recentDocs', []) },
      { name: 'Your desktop background picture', icon: 'image', on: false, size: () => (os.wallpaper.hasCustom() && settings.get('wallpaper') !== 'custom' ? os.wallpaper.customData().length : 0), text: 'A picture of yours that was once the background and is not in use now.', clean: () => os.wallpaper.forget() },
    ];
    let at = 0; const view = btn('View Files', () => ITEMS[at].view()); const about = h('p'), total = h('strong'), ok = btn('OK', () => clean(), { 'data-autofocus': '' });
    const rows = ITEMS.map((it, i) => { const c = h('input', { type: 'checkbox', checked: it.on }), out = h('output'); c.addEventListener('change', sum); c.addEventListener('focus', () => { at = i; about.textContent = it.text; view.hidden = !it.view; }); return { it, c, out, el: h('label', null, c, icon(it.icon, 16), h('span', null, it.name), out) }; });
    function sum() { let t = 0; for (const r of rows) { const n = r.it.size(); r.out.textContent = formatBytes(n); if (r.c.checked) t += n; } total.textContent = formatBytes(t); ok.disabled = !t; }
    async function clean() {
      const todo = rows.filter((r) => r.c.checked && r.it.size());
      if (!todo.length || !(await dialogs.confirm({ title: 'Disk Cleanup', owner: win, icon: 'question', text: 'Are you sure you want to delete these files?', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) || win.closed) return;
      try { for (const r of todo) r.it.clean(); } catch (err) { await dialogs.error(err.message, 'Disk Cleanup', win); sum(); return; }
      play('recycle'); os.announce('Disk Cleanup is finished.'); win.close();
    }
    win.scope.on(vfs, 'change', sum); for (const k of ['webHistory', 'recentApps', 'recentDocs']) win.scope.add(settings.on(k, sum));
    about.textContent = ITEMS[0].text;
    const count = h('p', { role: 'status' }), older = btn('Clean up...', async () => {
      if (!(await dialogs.confirm({ title: 'Disk Cleanup', owner: win, icon: 'question', text: 'Are you sure you want to delete all but the most recent restore point?', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) || win.closed) return;
      const n = keepNewest(); play('recycle'); say(); os.announce(`${n} restore point${n === 1 ? ' was' : 's were'} deleted.`);
    });
    const say = () => { const n = points().length; older.disabled = n < 2; count.textContent = n < 2 ? (n ? 'There is one restore point, and it stays.' : 'There are no restore points.') : `${n} restore points. The older ones use ${formatBytes(olderSize())}.`; };
    const more = (title, ic, text, ...kids) => h('fieldset', { class: 'clean-more' }, h('legend', null, title), icon(ic, 32), h('div', null, h('p', null, text), kids));
    const t = tabs([{ id: 'clean', label: 'Disk Cleanup', build: () => h('div', { class: 'tool-pad' }, h('p', null, 'You can use Disk Cleanup to free up disk space on (C:).'), h('span', null, 'Files to delete:'), h('div', { class: 'clean-list', role: 'group', 'aria-label': 'Files to delete' }, rows.map((r) => r.el)), h('p', null, 'Total amount of disk space you gain: ', total), h('fieldset', null, h('legend', null, 'Description'), about, h('div', { class: 'clean-view' }, view))) },
    { id: 'more', label: 'More Options', build: () => { say(); return h('div', { class: 'tool-pad' }, more('Windows components', 'logo', 'You can free more disk space by turning off the parts of Windows you do not use.', btn('Clean up...', () => launch('components'))), more('Installed programs', 'addremove', 'You can free more disk space by removing programs that you do not use.', btn('Clean up...', () => launch('programs'))), more('System Restore', 'restore', 'You can free more disk space by removing all but the most recent restore point.', count, older)); } }], { label: 'Disk Cleanup' });
    win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, ok, btn('Cancel', () => win.close())));
    win.keys({ Escape: () => { win.close(); } });
    sum();
  },
});

// ---- About Windows ----
register({
  id: 'winver', name: 'About Windows', icon: 'logo', width: 410, height: 0, resizable: false, single: true, keywords: 'winver version',
  open(win, args, os) {
    win.body.append(h('div', { class: 'winver-head' }, h('div', { class: 'brand' }, icon('logo', 56), h('strong', null, 'Windows', h('em', null, 'xp')))),
      h('div', { class: 'tool-pad winver' }, h('p', null, 'Microsoft \u00ae Windows'), h('p', null, 'Version 5.1 (Hammad Shahid edition)'), h('p', null, 'A portfolio in the style of Windows XP. The programs, icons, sounds and games were made for this site. Windows and its logo belong to Microsoft, which has no part in this site.'), h('hr'), h('p', null, `This product is registered to:\n    ${person.name}`), h('hr'), h('p', null, `Files on this desktop use: ${formatBytes(os.vfs.size('root'))}`)),
      h('div', { class: 'button-row' }, btn('OK', () => win.close(), { 'data-autofocus': '' })));
    win.keys({ Escape: () => { win.close(); } });
  },
});
