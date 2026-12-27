// Control Panel and its property sheets: sounds, mouse, user account, date and
// time, taskbar, system.
import { dateText, timeText } from '../core/region.js';
import { register, launch, getApp, appForFile, iconFor, kindOf, openers, knownTypes } from '../core/registry.js';
import { associate, chooseProgram } from '../shell/openwith.js';
import { h, pickFiles, formatBytes, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { tabs } from '../core/tabs.js';
import { CITIES, cityOf, clockZone, drawWorld, hasDaylight, nearest, offsetText, standardOffset, wrap } from '../core/world.js';
import { settings } from '../core/settings.js';
import { storage } from '../core/storage.js';
import { play, channel, decode, SOUND_EVENTS } from '../core/sound.js';
import { userSounds, MAX_BYTES } from '../core/user-sounds.js';
import { PICTURES, pictureOf, ownPicture, squarePicture } from '../core/avatars.js';
import { FONT_SIZES } from '../shell/access.js';
import { TRAY } from '../shell/taskbar.js';
import { SCHEMES, pointerPicture } from '../shell/pointer.js';
import { person } from '../content.js';
import { addressBar } from '../shell/navbars.js';
import { fullName, isGuest } from '../core/account.js';
import { points } from '../core/restore.js';
import { environmentVariables, performanceOptions } from './sysprops.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const group = (legend, ...kids) => h('fieldset', null, h('legend', null, legend), ...kids);

/**
 * A property sheet that changes nothing until OK or Apply. `build(sheet)` gets
 * { draft, set } and returns the tabs; `extra` carries changes that are not settings.
 */
export function sheet(win, keys, build, extra = { dirty: () => false, commit() {} }) {
  const draft = Object.fromEntries(keys.map((k) => [k, settings.get(k)]));
  const same = (k) => JSON.stringify(draft[k]) === JSON.stringify(settings.get(k));
  const apply = btn('Apply', () => commit(), { disabled: true });
  const changed = () => { apply.disabled = keys.every(same) && !extra.dirty(); };
  const touched = new Set(); let writing = false;
  const commit = () => { writing = true; try { extra.commit(); for (const k of keys) if (!same(k)) settings.set(k, draft[k]); } finally { writing = false; } touched.clear(); changed(); };
  const set = (k, v) => { draft[k] = v; touched.add(k); changed(); };
  // A choice made elsewhere meanwhile, such as by a shortcut, shows here too, and OK does not undo it.
  for (const k of keys) win.scope.on(settings, k, () => { if (writing || touched.has(k) || same(k)) return; draft[k] = settings.get(k); t.renew(); changed(); });
  const check = (k, label) => { const c = h('input', { type: 'checkbox', checked: draft[k] }); c.addEventListener('change', () => set(k, c.checked)); return h('label', { class: 'check-row' }, c, ` ${label}`); };
  const t = tabs(build({ draft, set, check, changed }), { label: win.title });
  win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, btn('OK', () => { commit(); win.close(); }), btn('Cancel', () => win.close()), apply));
  win.keys({ Escape: () => { win.close(); } });
  return t;
}
const listKeys = (el, all, at, pick) => el.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = all(), i = Math.max(0, Math.min(l.length - 1, l.indexOf(at()) + d)); pick(l[i]); el.children[i]?.scrollIntoView({ block: 'nearest' }); });

// ---- Control Panel ----
const CATEGORIES = [
  { id: 'look', name: 'Appearance and Themes', icon: 'display', tasks: [['Change the computer\'s theme', 'display', { tab: 'themes' }], ['Change the desktop background', 'display', { tab: 'desktop' }], ['Choose a screen saver', 'display', { tab: 'saver' }], ['Change the color scheme', 'display', { tab: 'look' }]], applets: ['display', 'folderopts', 'fonts', 'taskbar'] },
  { id: 'sound', name: 'Sounds, Speech, and Audio Devices', icon: 'sounds', tasks: [['Adjust the system volume', 'sounds', { tab: 'volume' }], ['Change the sound scheme', 'sounds', { tab: 'sounds' }]], applets: ['sounds'] },
  { id: 'programs', name: 'Add or Remove Programs', icon: 'addremove', tasks: [['Remove a program, or add one back', 'programs']], applets: ['programs'] },
  { id: 'users', name: 'User Accounts', icon: 'users', tasks: [['Change an account', 'users'], ['Change your picture', 'users', { page: 'picture' }]], applets: ['users'] },
  { id: 'access', name: 'Accessibility Options', icon: 'access', tasks: [['Make the text on the screen larger', 'access', { tab: 'display' }], ['See a flash when Windows plays a sound', 'access', { tab: 'sound' }], ['Type with the mouse', 'osk'], ['Enlarge part of the screen', 'magnifier'], ['Have the screen read aloud', 'narrator']], applets: ['access'] },
  { id: 'date', name: 'Date, Time, Language, and Regional Options', icon: 'datetime', tasks: [['Look at the date and time', 'datetime'], ['Change the format of numbers, dates, and times', 'region'], ['Change the time zone of the clock', 'datetime', { tab: 'zone' }]], applets: ['region', 'datetime'] },
  { id: 'hardware', name: 'Printers and Other Hardware', icon: 'print', tasks: [['View installed printers', 'printers'], ['Add a printer', 'addprinter'], ['Copy pictures from a camera', 'camera'], ['Change how the pointer looks', 'mouse', { tab: 'pointers' }], ['Change how the mouse buttons and wheel work', 'mouse', { tab: 'buttons' }]], applets: ['printers', 'camera', 'mouse'] },
  { id: 'security', name: 'Security Center', icon: 'shield', tasks: [['Check how your visit is protected', 'security']], applets: ['security'] },
  { id: 'network', name: 'Network and Internet Connections', icon: 'network', tasks: [['See the status of your connection', 'netstatus'], ['Set up or repair a connection', 'netconn'], ['Add a network place', 'addplace'], ['Set up or change your Internet Options', 'inetopt'], ['Look at your network places', 'explorer', { folder: 'network' }]], applets: ['netconn', 'inetopt'] },
  { id: 'system', name: 'Performance and Maintenance', icon: 'system', tasks: [['See basic information about your computer', 'system'], ['See what is running', 'taskmgr'], ['See what happened on this computer', 'eventvwr'], ['Move files and settings to another computer', 'transfer'], ['Choose when the monitor turns off', 'power'], ['Free up space on your hard disk', 'cleanup'], ['Rearrange items on your hard disk', 'defrag'], ['Put your computer back to an earlier time', 'restore'], ['Open a program at a set time', 'tasks'], ['Reset Windows', 'display', { tab: 'settings' }]], applets: ['admintools', 'tasks', 'system', 'taskmgr'] },
];
export const APPLETS = ['access', 'programs', 'admintools', 'datetime', 'display', 'folderopts', 'fonts', 'inetopt', 'mouse', 'netconn', 'power', 'printers', 'region', 'camera', 'tasks', 'security', 'sounds', 'system', 'taskbar', 'users'];
register({
  id: 'control', name: 'Control Panel', icon: 'control', category: 'System', width: 680, height: 540, minWidth: 300, minHeight: 280, single: true, keywords: 'settings options preferences',
  open(win, args, os) {
    let view = settings.get('controlView'), at = null; const back = [], ahead = [];
    const place = () => ({ view, at });
    const go = (p, note = true) => { if (p.view === view && p.at === at) return; if (note) { back.push(place()); ahead.length = 0; } if (p.view !== view) settings.set('controlView', p.view); ({ view, at } = p); draw(true); };
    const step = (from, to) => { if (!from.length) return; to.push(place()); play('click'); go(from.pop(), false); };
    const tool = (label, ic, fn, text) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 24), text ? h('span', null, text) : null);
    const up = () => { if (at) go({ view, at: null }); else launch('explorer', { folder: 'computer' }); };
    const bBack = tool('Back', 'back', () => step(back, ahead), 'Back'), bFwd = tool('Forward', 'forward', () => step(ahead, back));
    const take = (v) => { const c = CATEGORIES.find((x) => x.name.toLowerCase() === v.toLowerCase()), home = /^control panel$/i.test(v); if (c) go({ view: 'category', at: c.id }); else if (home) go({ view, at: null }); return !!c || home; };
    const addr = addressBar(os, win, { take, menuLabel: 'Categories', menu: () => [{ label: 'Control Panel', icon: 'control', radio: !at, action: () => go({ view, at: null }) }, ...CATEGORIES.map((c) => ({ label: c.name, icon: c.icon, radio: at === c.id, action: () => go({ view: 'category', at: c.id }) }))] });
    const label = () => { const cat = CATEGORIES.find((c) => c.id === at); win.setTitle(cat ? cat.name : 'Control Panel'); addr.set(win.title, cat ? cat.icon : 'control'); bBack.disabled = !back.length; bFwd.disabled = !ahead.length; };
    const pane = h('nav', { class: 'task-pane', 'aria-label': 'Task pane' }), main = h('div', { class: 'cp-main', tabIndex: -1, 'data-autofocus': '' });
    const box = (title, ...links) => { const d = h('details', { class: 'pane-box', open: true }, h('summary', null, title), h('div', null, links)); return d; };
    const link = (label, ic, fn) => h('button', { type: 'button', class: 'pane-link', onclick: fn }, icon(ic, 16), h('span', null, label));
    const applet = (id) => { const a = getApp(id); return h('button', { type: 'button', class: 'cp-applet', onclick: () => launch(id) }, icon(a.icon, 32), h('span', null, a.name)); };
    const shown = (ids) => ids.filter((id) => !settings.get('hiddenApplets').includes(id)); // hidden in Tweak UI
    win.scope.on(settings, 'hiddenApplets', () => draw());
    const setView = (v) => go({ view: v, at: null });
    function draw(refocus) {
      const cat = CATEGORIES.find((c) => c.id === at);
      label();
      pane.replaceChildren(box('Control Panel', view === 'category' ? link('Switch to Classic View', 'control', () => setView('classic')) : link('Switch to Category View', 'control', () => setView('category')), cat ? link('All categories', 'back', () => go({ view, at: null })) : null), box('See Also', link('Windows Update', 'restore', () => launch('wupdate')), link('Help and Support', 'help', () => launch('help')), link('My Computer', 'computer', () => launch('explorer', { folder: 'computer' }))));
      main.className = `cp-main ${view}`;
      if (view === 'classic') main.replaceChildren(h('div', { class: 'cp-icons' }, shown(APPLETS).map(applet)));
      else if (cat) main.replaceChildren(h('button', { type: 'button', class: 'cp-back', onclick: () => go({ view, at: null }) }, 'All categories'), h('header', null, icon(cat.icon, 48), h('h2', null, cat.name)), h('h3', null, 'Pick a task...'), h('ul', { class: 'cp-tasks' }, cat.tasks.map(([label, id, args]) => h('li', null, h('button', { type: 'button', onclick: () => launch(id, args) }, label)))), h('h3', null, 'or pick a Control Panel icon'), h('div', { class: 'cp-icons' }, shown(cat.applets).map(applet)));
      else main.replaceChildren(h('h2', null, 'Pick a category'), h('div', { class: 'cp-cats' }, CATEGORIES.map((c) => h('button', { type: 'button', onclick: () => go({ view, at: c.id }) }, icon(c.icon, 48), h('span', null, c.name)))));
      if (refocus) main.querySelector('button')?.focus();
    }
    win.branded = true;
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Close', action: () => win.close() }] },
      { label: '&View', items: [{ label: '&Back', shortcut: 'Alt+Left', disabled: !back.length, action: () => step(back, ahead) }, { label: '&Forward', shortcut: 'Alt+Right', disabled: !ahead.length, action: () => step(ahead, back) }, { label: '&Up One Level', action: up }, { sep: true }, { label: '&Category View', radio: view === 'category', action: () => setView('category') }, { label: 'C&lassic View', radio: view === 'classic', action: () => setView('classic') }] },
      { label: '&Tools', items: [{ label: '&Search...', icon: 'search', action: () => launch('search') }, { sep: true }, { label: 'Folder &Options...', action: () => launch('folderopts') }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    win.keys({ Backspace: (e) => { if (e.target === addr.field) return false; up(); }, 'Alt+ArrowLeft': () => step(back, ahead), 'Alt+ArrowRight': () => step(ahead, back), 'Alt+ArrowUp': up });
    win.body.classList.add('control'); win.body.append(
      h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Navigation' }, bBack, bFwd, tool('Up', 'up', up), h('span', { class: 'tool-sep' }), tool('Search', 'search', () => launch('search'), 'Search')),
      addr.el,
      h('div', { class: 'explorer-main' }, pane, main));
    draw();
  },
});

// ---- Sounds and Audio Devices ----
register({
  id: 'sounds', name: 'Sounds and Audio Devices', icon: 'sounds', category: null, width: 480, height: 540, minWidth: 320, minHeight: 440, resizable: false, sheet: true, single: true, keywords: 'volume mute sound scheme wav',
  open(win, args, os) {
    let sel = SOUND_EVENTS[0].id;
    // A rising pair of notes from one side only.
    const side = (pan, name) => btn(name, () => { const ch = channel(win.scope, 0.8, 'events'); if (!ch) return; ch.ctx.resume?.().catch(() => {}); [660, 880].forEach((f, i) => ch.tone({ f, t: i * 0.18, d: 0.3, v: 0.2, pan })); }, { 'aria-label': `Test the ${name.toLowerCase()} speaker` });
    function volumeTab(check) {
      const range = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': 'Device volume' }), mute = h('input', { type: 'checkbox' }), out = h('output');
      const sync = () => { range.value = Math.round(settings.get('volume') * 100); out.textContent = `${range.value}%`; mute.checked = settings.get('muted'); };
      range.addEventListener('input', () => settings.set('volume', range.value / 100)); range.addEventListener('change', () => play('ding', { always: true })); mute.addEventListener('change', () => settings.set('muted', mute.checked));
      win.scope.on(settings, 'volume', sync); win.scope.on(settings, 'muted', sync); sync();
      return h('div', { class: 'display-tab' }, group('Device volume', h('div', { class: 'cp-volume' }, icon('sounds', 32), h('span', null, 'Low'), range, h('span', null, 'High'), out), h('label', { class: 'check-row' }, mute, ' Mute'), check('trayVolume', 'Place volume icon in the taskbar'), h('div', { class: 'button-row' }, btn('Advanced...', () => launch('volume'), { 'aria-label': 'Volume of each program' }))), group('Speaker settings', h('p', null, 'Use these settings to test the speakers and to change how loud each one is.'), h('div', { class: 'speaker-row' }, side(-1, 'Left'), side(1, 'Right'), h('div', { class: 'button-row' }, btn('Speaker Volume...', () => launch('volume'))))), h('p', null, 'Volume changes take effect right away, for system sounds, music and games.'));
    }
    const build = ({ draft, set, check }) => {
      const list = h('div', { class: 'pick-list tall', role: 'listbox', 'aria-label': 'Program events', tabIndex: 0 }), name = h('output', { class: 'cp-sound' });
      const silent = (id) => draft.silentSounds.includes(id);
      const event = () => SOUND_EVENTS.find((e) => e.id === sel);
      const bPlay = btn('Play', () => play(sel, { always: true, as: userSounds.files.has(sel) ? null : draft.soundMap[sel] || sel }), { 'aria-label': 'Play the selected sound' }), use = h('select', { class: 'field', 'aria-label': 'Sound for the selected event' });
      const scheme = h('select', { class: 'field', id: `sch-${win.id}` }), saved = () => settings.get('soundSchemes');
      const sameSet = (x) => x.silent.length === draft.silentSounds.length && x.silent.every((id) => draft.silentSounds.includes(id)) && JSON.stringify(Object.entries(x.map).sort()) === JSON.stringify(Object.entries(draft.soundMap).sort());
      const saveAs = btn('Save As...', async () => {
        const n = (await os.dialogs.prompt({ title: 'Save Scheme As', owner: win, text: 'Save this sound scheme as:', value: scheme.value.startsWith('own:') ? scheme.value.slice(4) : '', validate: (x) => (!x.trim() ? 'Type a name for the scheme.' : ['windows default', 'no sounds', 'custom'].includes(x.trim().toLowerCase()) ? 'That name belongs to Windows. Choose another.' : '') }))?.trim().slice(0, 40); if (!n || win.closed) return;
        if (!Object.hasOwn(saved(), n) && Object.keys(saved()).length >= 12) { os.dialogs.error('There is no room for another scheme. Delete one first.', 'Sounds and Audio Devices', win); return; }
        settings.set('soundSchemes', { ...saved(), [n]: { silent: [...draft.silentSounds], map: { ...draft.soundMap } } }); draw(`own:${n}`);
      }, { 'aria-label': 'Save this sound scheme as' }), drop = btn('Delete', async () => { const n = scheme.value.slice(4); if (!(await os.dialogs.confirm({ title: 'Sounds and Audio Devices', owner: win, icon: 'question', text: `Are you sure you want to delete the sound scheme "${n}"?` })) || win.closed) return; const rest = { ...saved() }; delete rest[n]; settings.set('soundSchemes', rest); draw(); }, { 'aria-label': 'Delete this sound scheme' });
      const pick = (e) => { sel = e.id; draw(); };
      function draw(want = scheme.value) {
        list.replaceChildren(...SOUND_EVENTS.map((e) => h('div', { role: 'option', class: 'pick', 'aria-selected': String(e.id === sel), onclick: () => pick(e) }, silent(e.id) ? h('span', { class: 'no-icon' }) : icon('volume', 16), e.name)));
        const own = userSounds.files.get(sel);
        const other = draft.soundMap[sel]; use.replaceChildren(h('option', { value: 'none', selected: silent(sel) }, '(None)'), h('option', { value: 'built', selected: !silent(sel) && !own && !other }, `${event().name} (built in)`), h('optgroup', { label: 'Sounds of other events' }, SOUND_EVENTS.filter((e) => e.id !== sel).map((e) => h('option', { value: `as:${e.id}`, selected: !silent(sel) && !own && other === e.id }, e.name))), own ? h('option', { value: 'own', selected: !silent(sel) }, own.name) : null);
        bPlay.disabled = silent(sel);
        const n = draft.silentSounds.length, mine = Object.entries(saved()).filter(([, x]) => !userSounds.files.size && sameSet(x)).map(([k]) => `own:${k}`), now = mine.includes(want) ? want : n === SOUND_EVENTS.length ? 'none' : mine[0] || (n || userSounds.files.size || Object.keys(draft.soundMap).length ? 'custom' : 'default');
        scheme.replaceChildren(...[['default', 'Windows Default'], ['none', 'No Sounds'], ...Object.keys(saved()).sort().map((k) => [`own:${k}`, k]), ...(now === 'custom' ? [['custom', 'Custom']] : [])].map(([v, t]) => h('option', { value: v, selected: v === now }, t))); drop.disabled = !now.startsWith('own:'); saveAs.disabled = !!userSounds.files.size;
        name.textContent = own ? `Your file: ${own.name}` : '';
      }
      use.addEventListener('change', () => { const v = use.value; set('silentSounds', v === 'none' ? [...new Set([...draft.silentSounds, sel])] : draft.silentSounds.filter((x) => x !== sel)); if (v !== 'none' && v !== 'own') { const rest = { ...draft.soundMap }; delete rest[sel]; set('soundMap', v === 'built' ? rest : { ...rest, [sel]: v.slice(3) }); } if (v !== 'none' && v !== 'own' && userSounds.files.has(sel)) userSounds.remove(sel); else draw(); });
      scheme.addEventListener('change', () => { if (scheme.value === 'none') set('silentSounds', SOUND_EVENTS.map((e) => e.id)); else if (scheme.value !== 'custom') { const v = scheme.value, x = v === 'default' ? { silent: [], map: {} } : saved()[v.slice(4)]; set('silentSounds', [...x.silent]); set('soundMap', { ...x.map }); for (const id of [...userSounds.files.keys()]) userSounds.remove(id); draw(v); return; } draw(); });
      const browse = async () => {
        const files = await pickFiles('audio/*,.wav,.mp3,.ogg', true); if (!files.length || win.closed) return;
        let done = 0, last = null, kept = true; const bad = [];
        for (const f of files) {
          // One file goes to the selected event. Several are matched to events by their names.
          const to = files.length === 1 ? event() : SOUND_EVENTS.find((e) => e.file.test(f.name));
          if (!to) { bad.push(`${f.name}: no matching event`); continue; }
          if (f.size > MAX_BYTES) { bad.push(`${f.name}: larger than ${formatBytes(MAX_BYTES)}`); continue; }
          try { const bytes = await f.arrayBuffer(); await decode(bytes); kept = (await userSounds.set(to.id, f.name.slice(0, 120), bytes)) && kept; done++; last = to; } catch { bad.push(`${f.name}: not a sound this browser can play`); }
        }
        if (win.closed) return;
        if (last) { set('silentSounds', draft.silentSounds.filter((x) => x !== last.id)); if (files.length === 1) play(last.id, { always: true }); }
        draw();
        if (bad.length) os.dialogs.error(`${done ? `${done} added. ` : ''}These files were left out:\n\n${bad.slice(0, 8).join('\n')}`, 'Sounds and Audio Devices', win); else if (files.length > 1 || !kept) os.dialogs.alert({ title: 'Sounds and Audio Devices', owner: win, text: kept ? `${done} sounds are now in use.` : 'The sound is in use, but this browser could not save it for your next visit.' });
      };
      win.scope.on(userSounds, 'change', () => draw());
      listKeys(list, () => SOUND_EVENTS, event, pick);
      draw();
      return [{ id: 'volume', label: 'Volume', build: () => volumeTab(check) }, { id: 'sounds', label: 'Sounds', build: () => h('div', { class: 'display-tab' }, h('p', null, 'A sound scheme is a set of sounds applied to events in Windows. Pick an event to hear it, silence it, or use a sound file from your computer.'), h('div', { class: 'saver-row' }, h('label', { for: scheme.id }, 'Sound scheme:'), scheme, saveAs, drop), h('div', null, h('span', null, 'Program events:'), list), h('div', { class: 'saver-row' }, use, bPlay, btn('Browse...', browse)), name, h('small', null, 'Pick several files at once and Windows matches them to events by name. Your files stay in this browser.')) }];
    };
    const t = sheet(win, ['silentSounds', 'soundMap', 'trayVolume'], build);
    t.show(args.tab || 'sounds'); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});

// ---- Mouse ----
register({
  id: 'mouse', name: 'Mouse', icon: 'mouse', category: null, width: 400, height: 530, minWidth: 300, minHeight: 400, resizable: false, sheet: true, single: true, keywords: 'left handed swap switch buttons pointer cursor trails double click speed clicklock wheel scroll', open(win, args) {
    win.setTitle('Mouse Properties');
    const t = sheet(win, ['pointerScheme', 'pointerTrails', 'swapButtons', 'doubleClick', 'clickLock', 'clickLockTime', 'wheelLines', 'wheelScreen'], ({ draft, set, check }) => [
      { id: 'buttons', label: 'Buttons', build: () => {
        const slide = (label, k, min, max, step, ends, flip) => { const r = h('input', { type: 'range', min, max, step, value: flip ? min + max - draft[k] : draft[k], 'aria-label': label, 'aria-valuetext': `${draft[k]} milliseconds` }); r.addEventListener('input', () => { const v = flip ? min + max - r.value : +r.value; set(k, v); r.setAttribute('aria-valuetext', `${v} milliseconds`); }); return h('div', { class: 'speed-row' }, h('span', null, ends[0]), r, h('span', null, ends[1])); };
        const test = h('button', { type: 'button', class: 'speed-test', 'aria-label': 'Test folder', title: 'Double-click to test' }, icon('folder', 48)); let before = -1e9, open_ = false;
        test.addEventListener('click', (e) => { const quick = e.timeStamp - before <= draft.doubleClick; before = quick ? -1e9 : e.timeStamp; if (quick) { open_ = !open_; test.replaceChildren(icon(open_ ? 'folder-open' : 'folder', 48)); test.dataset.open = open_; } });
        const hold = slide('Hold time', 'clickLockTime', 200, 2200, 100, ['Short', 'Long']), lock = check('clickLock', 'Turn on ClickLock'), swap = check('swapButtons', 'Switch primary and secondary buttons'), picture = h('div', { class: 'mouse-picture', 'aria-hidden': 'true' }, h('i'), h('i')), about = h('p'), dim = () => { hold.querySelector('input').disabled = !draft.clickLock || draft.swapButtons; lock.querySelector('input').disabled = draft.swapButtons; picture.classList.toggle('swapped', draft.swapButtons); about.textContent = draft.swapButtons ? 'ClickLock works only while the left button is the primary button.' : 'Lets you select or drag without holding down the mouse button. To set it, hold the button for a moment. To let go, click again.'; }; for (const c of [lock, swap]) c.querySelector('input').addEventListener('change', dim); dim();
        return h('div', { class: 'display-tab' }, group('Button configuration', h('div', { class: 'speed-top' }, h('div', null, swap, h('p', null, 'Select this check box to make the button on the right the one you use for selecting and dragging.')), picture)), group('Double-click speed', h('p', null, 'Double-click the folder to test your setting. If it does not open or close, try a slower one.'), h('div', { class: 'speed-top' }, slide('Double-click speed', 'doubleClick', 200, 900, 50, ['Slow', 'Fast'], true), test)), group('ClickLock', lock, about, hold));
      } },
      { id: 'pointers', label: 'Pointers', build: () => {
        const sel = h('select', { class: 'field', id: `ps-${win.id}` }, SCHEMES.map(([v, t]) => h('option', { value: v, selected: v === draft.pointerScheme }, t)));
        const list = h('div', { class: 'pick-list tall', role: 'list', 'aria-label': 'Pointers' });
        let turn = 0;
        const draw = async () => {
          const mine = ++turn, rows = [['arrow', 'Normal Select'], ['help', 'Help Select'], ['busy', 'Working In Background'], ['wait', 'Busy'], ['cross', 'Precision Select'], ['text', 'Text Select'], ['no', 'Unavailable'], ['ns', 'Vertical Resize'], ['ew', 'Horizontal Resize'], ['nwse', 'Diagonal Resize 1'], ['nesw', 'Diagonal Resize 2'], ['move', 'Move'], ['hand', 'Link Select']];
          const made = await Promise.all(rows.map(async ([id, label]) => h('div', { class: 'pick pointer-row', role: 'listitem' }, h('span', null, label), h('img', { src: (await pointerPicture(id, draft.pointerScheme).catch(() => null)) || 'data:,', alt: '' }))));
          if (mine === turn) list.replaceChildren(...made);
        };
        sel.addEventListener('change', () => { set('pointerScheme', sel.value); draw(); }); draw();
        return h('div', { class: 'display-tab' }, group('Scheme', h('label', { class: 'visually-hidden', for: sel.id }, 'Scheme'), sel), h('div', null, h('span', null, 'Pointers:'), list));
      } },
      { id: 'options', label: 'Pointer Options', build: () => h('div', { class: 'display-tab' }, group('Visibility', check('pointerTrails', 'Display pointer trails'), h('p', null, 'Trails stay off while your computer asks for reduced motion.'))) },
      { id: 'wheel', label: 'Wheel', build: () => {
        const n = h('input', { type: 'number', class: 'field', min: 1, max: 100, value: draft.wheelLines, 'aria-label': 'Lines for each notch' }), pick = (v, t) => { const r = h('input', { type: 'radio', name: `wh-${win.id}`, checked: draft.wheelScreen === v }); r.addEventListener('change', () => { set('wheelScreen', v); n.disabled = v; }); return h('label', { class: 'check-row' }, r, ` ${t}`); };
        n.disabled = draft.wheelScreen; n.addEventListener('input', () => { const v = Math.round(+n.value); if (v >= 1 && v <= 100) set('wheelLines', v); }); n.addEventListener('change', () => { n.value = draft.wheelLines; });
        return h('div', { class: 'display-tab' }, group('Scrolling', h('p', null, 'Roll the wheel one notch to scroll:'), pick(false, 'The following number of lines at a time'), h('div', { class: 'wheel-lines' }, n), pick(true, 'One screen at a time')));
      } },
    ]);
    if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});

// ---- User Accounts ----
register({
  id: 'users', name: 'User Accounts', icon: 'users', category: null, width: 660, height: 480, minWidth: 300, minHeight: 320, single: true, keywords: 'picture avatar photo account',
  open(win, args, os) {
    let pick = settings.get('userPicture');
    const grid = h('div', { class: 'pic-grid', role: 'radiogroup', 'aria-label': 'Pictures' }), now = h('span');
    const ok = btn('Change Picture', () => { settings.set('userPicture', pick); draw(); });
    const link = (label, ic, fn) => h('button', { type: 'button', class: 'help-task', onclick: fn }, icon(ic, 24), h('span', null, label));
    const tile = (name, about, art, fn) => h('button', { type: 'button', class: 'user-tile', onclick: fn }, art, h('span', null, h('strong', null, name), h('small', null, about)));
    const face = (id) => h('span', { class: `avatar${id === 'person' ? '' : ' photo'}` }, pictureOf(id, 48)), mine = () => tile(fullName, isGuest ? 'Guest account' : 'Computer administrator', face(settings.get('userPicture')), () => go('account'));
    function draw() {
      const had = grid.contains(document.activeElement), all = [...PICTURES, ...(ownPicture() ? [{ id: 'own', name: 'Your picture' }] : [])];
      now.replaceChildren(h('span', { class: `avatar${settings.get('userPicture') === 'person' ? '' : ' photo'}` }, pictureOf(settings.get('userPicture'), 48)));
      grid.replaceChildren(...all.map((p) => h('button', { type: 'button', role: 'radio', class: 'pic', 'aria-checked': String(p.id === pick), tabIndex: p.id === pick ? 0 : -1, title: p.name, 'aria-label': p.name, onclick: () => { pick = p.id; draw(); } }, pictureOf(p.id, 48))));
      if (had) grid.querySelector('[aria-checked=true]')?.focus();
      ok.disabled = pick === settings.get('userPicture');
    }
    grid.addEventListener('keydown', (e) => { const l = [...grid.children], i = l.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || i < 0) return; e.preventDefault(); l[(i + d + l.length) % l.length].click(); });
    const browse = async () => {
      const [f] = await pickFiles('image/*'); if (!f || win.closed) return;
      try { const kept = storage.write('picture', await squarePicture(f)); pick = 'own'; settings.set('userPicture', 'own'); settings.emit('userPicture', 'own'); draw(); if (!kept) os.dialogs.alert({ title: 'User Accounts', owner: win, text: 'Your picture is in use, but this browser could not save it for your next visit.' }); } catch { os.dialogs.error(`"${f.name}" is not a picture Windows can use. Try a JPEG or PNG file.`, 'User Accounts', win); }
    };
    const logon = () => os.dialogs.modal({ title: 'Select logon and logoff options', owner: win, width: 380, build(w, done) {
      const c = h('input', { type: 'checkbox', checked: !settings.get('classicLogon'), 'data-autofocus': '' });
      w.body.append(h('div', { class: 'tool-pad' }, h('label', { class: 'check-row' }, c, ' Use the Welcome screen'), h('p', null, 'With the Welcome screen, you click your name to sign in. If you turn it off, the classic Log On window appears instead.')), h('div', { class: 'button-row' }, btn('Apply Options', () => { settings.set('classicLogon', !c.checked); done(true); }), btn('Cancel', () => done(null))));
    } });
    // ---- The pages, with Back and Home above them ----
    const learn = h('aside', { class: 'users-learn' }, h('h2', null, 'Learn About'), [['User accounts and guests', 'accounts'], ['Programs that open when you log on', 'startup'], ['Making Windows easier to use', 'access']].map(([t, topic]) => h('button', { type: 'button', class: 'pane-link', onclick: () => launch('help', { topic }) }, icon('help', 16), h('span', null, t))));
    const back = []; let at = 'home'; const page = h('div', { class: 'users-page scroll', tabIndex: -1, 'data-autofocus': '' });
    const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', onclick: fn }, icon(ic, 24), h('span', null, label)), bBack = tool('Back', 'back', () => { if (back.length) { at = back.pop(); show(true); } });
    const go = (to) => { if (to === at) return; back.push(at); at = to; show(true); };
    const PAGES = {
      home: () => [h('h2', null, 'Pick a task...'), link('Change an account', 'users', () => go('account')), ...(isGuest ? [] : [link('Change the way users log on or off', 'settings', logon)]), h('h2', null, 'or pick an account to change'), h('div', { class: 'user-tiles' }, mine(), isGuest ? null : tile('Guest', `Guest account is ${settings.get('guestAccount') ? 'on' : 'off'}`, face('palm'), () => go('guest')))],
      account: () => [h('h2', null, 'What do you want to change about your account?'), link('Change my picture', 'image', () => go('picture')), h('div', { class: 'user-tiles' }, mine()), h('p', null, isGuest ? 'Files and settings you change as a guest are gone when you log off.' : 'This account has no password, so anyone can look around.')],
      guest: () => (settings.get('guestAccount')
        ? [h('h2', null, 'What do you want to change about the guest account?'), link('Turn off the guest account', 'shutdown', () => { settings.set('guestAccount', false); at = back.pop() || 'home'; show(true); }), link('Switch to the guest account', 'logoff', () => os.shell.switchUser())]
        : [h('h2', null, 'Do you want to turn on the guest account?'), h('p', null, 'If you turn it on, the Welcome screen also offers Guest. A guest starts with a fresh desktop, and the files and settings they change are gone when they log off. Yours stay as they are.'), h('div', { class: 'button-row' }, btn('Turn On the Guest Account', () => { settings.set('guestAccount', true); at = back.pop() || 'home'; show(true); }), btn('Cancel', () => { at = back.pop() || 'home'; show(true); }))]),
      picture: () => [h('header', null, now, h('div', null, h('h2', null, 'Pick a new picture for your account'), h('p', null, 'It appears on the Welcome screen and the Start menu.'))), grid, h('button', { type: 'button', class: 'inline-link', onclick: browse }, 'Browse for more pictures'), h('div', { class: 'button-row' }, ok, btn('Close', () => win.close()))],
    };
    function show(focus) { if (at === 'picture') draw(); page.dataset.page = at; page.replaceChildren(...PAGES[at]().filter(Boolean)); page.scrollTop = 0; bBack.disabled = !back.length; if (focus) page.focus({ preventScroll: true }); }
    win.scope.on(settings, 'userPicture', () => at !== 'picture' && show()); win.on('args', (a) => { if (PAGES[a.page]) go(a.page); });
    win.keys({ 'Alt+ArrowLeft': () => bBack.click() }); win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'User Accounts' }, bBack, tool('Home', 'home', () => go('home'))), h('div', { class: 'users-main' }, learn, page));
    if (Object.hasOwn(PAGES, args.page)) at = args.page; show();
  },
});

// ---- Date and Time ----
const nameOf = (zone) => { const c = cityOf(zone); return c ? c[0] : zone.replaceAll('_', ' '); };
const zones = () => { try { return Intl.supportedValuesOf('timeZone'); } catch { return ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Europe/London', 'Asia/Karachi', 'Asia/Tokyo', 'UTC']; } };
register({
  id: 'datetime', name: 'Date and Time', icon: 'datetime', category: null, width: 440, height: 450, minWidth: 320, minHeight: 380, resizable: false, sheet: true, single: true, keywords: 'clock calendar time zone world map daylight saving internet synchronize',
  open(win, args, os) {
    win.setTitle('Date and Time Properties');
    const home = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const t = sheet(win, ['timeZone', 'daylight'], ({ draft, set, check }) => {
      const canvas = h('canvas', { width: 300, height: 300, role: 'img', class: 'clock-face' }), digital = h('output', { class: 'clock-digits' }), zone = h('p');
      const parts = () => Object.fromEntries(new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23', timeZone: clockZone(draft.timeZone, draft.daylight) }).formatToParts(new Date()).map((p) => [p.type, +p.value]));
      function face() {
        const g = canvas.getContext('2d'), { hour, minute, second } = parts(), T = Math.PI * 2;
        g.setTransform(1, 0, 0, 1, 150, 150); g.clearRect(-150, -150, 300, 300);
        const q = g.createRadialGradient(-40, -50, 10, 0, 0, 145); q.addColorStop(0, '#fff'); q.addColorStop(1, '#dfe8f7'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 142, 0, T); g.fill(); g.lineWidth = 6; g.strokeStyle = '#7d95c4'; g.stroke();
        for (let i = 0; i < 60; i++) { const a = i * T / 60, big = i % 5 === 0; g.beginPath(); g.arc(Math.sin(a) * 124, -Math.cos(a) * 124, big ? 5 : 1.800, 0, T); g.fillStyle = big ? '#1f5fc9' : '#7d95c4'; g.fill(); }
        const hand = (turn, len, w, c) => { const a = turn * T; g.beginPath(); g.moveTo(-Math.sin(a) * len * 0.15, Math.cos(a) * len * 0.15); g.lineTo(Math.sin(a) * len, -Math.cos(a) * len); g.lineWidth = w; g.lineCap = 'round'; g.strokeStyle = c; g.stroke(); };
        hand((hour % 12 + minute / 60) / 12, 72, 9, '#16316b'); hand((minute + second / 60) / 60, 106, 6, '#16316b'); hand(second / 60, 116, 2.500, '#d8321c'); g.beginPath(); g.arc(0, 0, 7, 0, T); g.fillStyle = '#16316b'; g.fill();
        digital.textContent = timeText(Date.now(), { timeZone: clockZone(draft.timeZone, draft.daylight) }); canvas.setAttribute('aria-label', `Clock showing ${digital.textContent}`);
        zone.textContent = `Current time zone: ${nameOf(draft.timeZone || home)}`;
      }
      win.scope.interval(face, 1000);
      const sel = h('select', { class: 'field', id: `tz-${win.id}` });
      const listed = CITIES.map((c) => ({ c, off: standardOffset(c[1]) })).sort((a, b) => a.off - b.off || a.c[0].localeCompare(b.c[0])), title = ({ c, off }) => `(GMT${off ? offsetText(off) : ''}) ${c[0]}`, row = (value, text) => h('option', { value, selected: value === draft.timeZone }, text);
      sel.replaceChildren(row('', `This computer's time zone (${home.replaceAll('_', ' ')})`), ...listed.map((x) => row(x.c[1], title(x))), h('optgroup', { label: 'Other places' }, zones().filter((z) => !cityOf(z)).map((z) => row(z, z.replaceAll('_', ' ')))));
      // The map turns until the chosen zone is in the middle. Clicking it chooses the nearest place in the list.
      const map = h('canvas', { width: 720, height: 360, class: 'zone-map', role: 'img', title: 'Click to choose the nearest place in the list' }), saves = check('daylight', 'Automatically adjust clock for daylight saving changes'), box = saves.querySelector('input'), place = () => { const z = draft.timeZone || home, c = cityOf(z), off = standardOffset(z) / 4; return { z, c, off: wrap(off) }; };
      const world = () => { const { z, c, off } = place(); box.disabled = !hasDaylight(z); drawWorld(map.getContext('2d'), 720, 360, { middle: c ? c[2] : off, band: off, spot: c && [c[2], c[3]] }); map.setAttribute('aria-label', `World map. ${nameOf(z)} is in the middle. The dark part is where it is night now.`); };
      map.addEventListener('click', (e) => { const r = map.getBoundingClientRect(), { c, off } = place(); sel.value = nearest((e.clientX - r.x) / r.width * 360 - 180 + (c ? c[2] : off), 90 - (e.clientY - r.y) / r.height * 180)[1]; sel.dispatchEvent(new Event('change')); });
      box.addEventListener('change', face); win.scope.interval(world, 60000); world();
      sel.addEventListener('change', () => { set('timeZone', sel.value); face(); world(); });
      // ---- Internet Time: this site's own server says what time it has ----
      const said = h('p', { role: 'status' }), go = btn('Update Now', async () => {
        go.disabled = true; said.textContent = `Please wait while Windows checks the time with ${location.host}...`;
        let sent, got, theirs = 0;
        try {
          sent = Date.now(); const r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(12_000) }); got = Date.now(); theirs = r.ok && Date.parse(r.headers.get('date'));
        } catch { /* no connection: said below */ }
        go.disabled = false; if (!theirs) { said.textContent = `The time could not be checked with ${location.host}. Try again when you are connected.`; return; }
        const ahead = Math.round(((sent + got) / 2 - theirs - 500) / 1000), many = (n) => (n < 120 ? `${n} seconds` : n < 7200 ? `${Math.round(n / 60)} minutes` : `${Math.round(n / 3600)} hours`), on = `on ${dateText(got, { timeZone: clockZone(draft.timeZone, draft.daylight) })} at ${timeText(got, { timeZone: clockZone(draft.timeZone, draft.daylight) })}`;
        said.textContent = Math.abs(ahead) < 2 ? `Your computer's clock agreed with ${location.host} ${on}.` : `Your computer's clock was ${many(Math.abs(ahead))} ${ahead > 0 ? 'ahead of' : 'behind'} ${location.host} ${on}. To set it, use the settings of your own computer.`;
      }), alone = location.protocol === 'file:'; go.disabled = alone; if (alone) said.textContent = 'This copy of Windows was opened from a file, so there is no server to ask.'; else said.textContent = 'The time has not been checked yet.';
      face();
      return [
        { id: 'date', label: 'Date & Time', build: () => { const cal = h('div', { class: 'calendar' }); os.taskbar.calendar(cal, true); return h('div', { class: 'display-tab' }, h('div', { class: 'datetime-cols' }, group('Date', cal), group('Time', canvas, digital)), zone, h('p', null, 'Windows takes the time from your computer.')); } },
        { id: 'zone', label: 'Time Zone', build: () => h('div', { class: 'display-tab' }, h('label', { for: sel.id }, 'Time zone for the clock'), sel, map, saves) },
        { id: 'internet', label: 'Internet Time', build: () => h('div', { class: 'display-tab' }, group('Internet time server', h('div', { class: 'access-row' }, h('span', null, `Server: ${alone ? 'none' : location.host}`), go), said), h('p', null, 'A web page cannot set the clock of your computer. It can tell you whether the clock is right.')) },
      ];
    });
    if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});

// ---- Accessibility Options ----
const MOUSE = [['mouseKeysHotkey', 'Offer it on left Alt, left Shift and Num Lock'], ['mouseKeysSpeed', 'Top speed:', Array.from({ length: 10 }, (_, i) => [i + 1, i ? (i === 9 ? '10 (fastest)' : String(i + 1)) : '1 (slowest)'])], ['mouseKeysAccel', 'Acceleration:', [[1, 'Slow'], [2, 'Medium'], [3, 'Fast']]], ['mouseKeysCtrl', 'Hold Ctrl to speed up and Shift to slow down'], ['mouseKeysNum', 'Use it while Num Lock is on'], ['mouseKeysTray', 'Show it beside the clock']];
const STICKY = [['stickyHotkey', 'Offer it when Shift is pressed five times'], ['stickyLock', 'Press a key twice to lock it'], ['stickyTwo', 'Turn it off if two keys are pressed at once'], ['stickySound', 'Make a sound when a key is pressed'], ['stickyTray', 'Show the keys beside the clock']];
register({
  id: 'access', name: 'Accessibility Options', icon: 'access', category: null, width: 430, height: 505, minWidth: 300, minHeight: 340, resizable: false, sheet: true, single: true, keywords: 'stickykeys filterkeys mousekeys togglekeys larger text motion animation caps lock flash easier see hear',
  open(win, args, os) {
    const t = sheet(win, ['stickyKeys', ...STICKY.map((x) => x[0]), 'filterKeys', 'filterHotkey', 'filterWait', 'mouseKeys', ...MOUSE.map((x) => x[0]), 'toggleKeys', 'soundSentry', 'fontSize', 'calm', 'pointerScheme', 'theme'], (s) => {
      const choose = (k, label, options) => { const el = h('select', { class: 'field', id: `${k}-${win.id}` }, options.map(([v, text]) => h('option', { value: v, selected: v === s.draft[k] }, text))); el.addEventListener('change', () => s.set(k, el.value)); return [h('label', { for: el.id }, label), el]; };
      const contrast = () => { const before = s.draft.theme === 'contrast' ? 'harbor' : s.draft.theme, c = h('input', { type: 'checkbox', checked: s.draft.theme === 'contrast' }); c.addEventListener('change', () => s.set('theme', c.checked ? 'contrast' : before)); return h('label', { class: 'check-row' }, c, ' Use High Contrast'); };
      /** The Settings box of a group: its choices reach the sheet on OK. */
      const more = (name, fields) => { const b = btn('Settings', async () => {
        const next = {}, rows = fields.map(([k, label, options]) => { if (!options) { const c = h('input', { type: 'checkbox', checked: s.draft[k], onchange: () => { next[k] = c.checked; } }); return h('label', { class: 'check-row' }, c, ` ${label}`); } const el = h('select', { class: 'field', id: `${k}-${win.id}`, onchange: () => { next[k] = Number(el.value); } }, options.map(([v, text]) => h('option', { value: v, selected: v === s.draft[k] }, text))); return h('div', { class: 'saver-row' }, h('label', { for: el.id }, label), el); });
        if (await os.dialogs.confirm({ title: `Settings for ${name}`, owner: win, icon: 'access', text: `Choose how ${name} works.`, content: h('div', { class: 'tray-rules' }, rows), buttons: [{ label: 'OK', value: true }, { label: 'Cancel', value: false }] })) for (const [k, v] of Object.entries(next)) s.set(k, v);
      }); b.setAttribute('aria-label', `Settings for ${name}`); return b; };
      const line = (box, button) => h('div', { class: 'access-row' }, box, button);
      return [
        { id: 'keyboard', label: 'Keyboard', build: () => h('div', { class: 'display-tab' },
          group('StickyKeys', h('p', null, 'Press Shift, Ctrl or Alt first and the other key after it, instead of both at once.'), line(s.check('stickyKeys', 'Use StickyKeys'), more('StickyKeys', STICKY))),
          group('FilterKeys', h('p', null, 'Pass over keys that are pressed twice by accident or held down too long.'), line(s.check('filterKeys', 'Use FilterKeys'), more('FilterKeys', [['filterHotkey', 'Offer it when the right Shift key is held for 8 seconds'], ['filterWait', 'Pass over the same key within:', [300, 500, 700, 1000, 1500, 2000].map((n) => [n, `${n / 1000} seconds`])]]))),
          group('ToggleKeys', h('p', null, 'Hear a tone when you press Caps Lock, Num Lock or Scroll Lock.'), s.check('toggleKeys', 'Use ToggleKeys')), group('On-Screen Keyboard', h('p', null, 'Type by pointing at keys on the screen.'), btn('Open the keyboard', () => launch('osk')))) },
        { id: 'sound', label: 'Sound', build: () => h('div', { class: 'display-tab' }, group('SoundSentry', h('p', null, 'Flash the title bar of the open window when Windows plays a sound, even if the volume is off.'), s.check('soundSentry', 'Use SoundSentry')), group('Narrator', h('p', null, 'Hear the part of the screen you are using read aloud.'), btn('Open Narrator', () => launch('narrator')))) },
        { id: 'display', label: 'Display', build: () => h('div', { class: 'display-tab' }, group('Text', choose('fontSize', 'Font size:', FONT_SIZES)), group('High Contrast', h('p', null, 'White text on black, with yellow links.'), contrast()), group('Movement', h('p', null, 'Windows also does this when your own computer asks for less movement.'), s.check('calm', 'Turn off animations')), group('Magnifier', h('p', null, 'Show the part of the screen you are using, enlarged.'), btn('Open Magnifier', () => launch('magnifier')))) },
        { id: 'mouse', label: 'Mouse', build: () => h('div', { class: 'display-tab' }, group('MouseKeys', h('p', null, 'Move the pointer with the number pad: 5 clicks, + double-clicks, 0 holds the button down and the point key lets it go. The - and / keys choose the right or left button.'), line(s.check('mouseKeys', 'Use MouseKeys'), more('MouseKeys', MOUSE))), group('Pointer', choose('pointerScheme', 'Scheme:', SCHEMES))) },
      ];
    });
    if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});

// ---- Folder Options ----
/** Every kind of file, and the program that opens it. */
function fileTypes(os, win, s) {
  const all = knownTypes(); let at = all.includes('txt') ? 'txt' : all[0];
  const list = h('div', { class: 'ft-list scroll', role: 'listbox', 'aria-label': 'Registered file types', tabIndex: 0 }), name = h('legend'), pic = h('span'), opens = h('b');
  const kind = (ext) => kindOf({ type: 'file', name: `x.${ext}` }), app = () => appForFile(`x.${at}`, s.draft.fileTypes);
  const change = btn('Change...', async () => { const got = await chooseProgram(os, { type: 'file', name: `x.${at}`, content: null }, { owner: win, kind: true, now: app()?.id }); if (got && !win.closed) { s.set('fileTypes', associate(s.draft.fileTypes, at, got.id)); draw(); } });
  const restore = btn('Restore', () => { s.set('fileTypes', associate(s.draft.fileTypes, at, null)); draw(); (restore.disabled ? change : restore).focus(); });
  const draw = () => {
    const top = list.scrollTop; list.replaceChildren(...all.map((e) => h('div', { class: 'pick', role: 'option', id: `ft${win.id}-${e}`, 'aria-selected': String(e === at), onclick: () => { at = e; draw(); } }, icon(iconFor({ type: 'file', name: `x.${e}` }), 16), h('span', null, e.toUpperCase()), h('span', null, kind(e))))); list.scrollTop = top;
    list.setAttribute('aria-activedescendant', `ft${win.id}-${at}`); const a = app(); name.textContent = `Details for "${at.toUpperCase()}" files`; pic.replaceChildren(icon(a?.icon || 'file', 16)); opens.textContent = a?.name || 'No program'; restore.disabled = !Object.hasOwn(s.draft.fileTypes, at); change.disabled = openers(`x.${at}`).length < 2;
  };
  listKeys(list, () => all, () => at, (e) => { at = e; draw(); list.querySelector('[aria-selected="true"]').scrollIntoView({ block: 'nearest' }); });
  draw(); win.scope.timeout(() => list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }), 0);
  return h('div', { class: 'display-tab' }, h('div', { class: 'ft-head', 'aria-hidden': 'true' }, h('span', null, 'Extensions'), h('span', null, 'File Types')), list, h('fieldset', null, name, h('p', { class: 'ft-opens' }, 'Opens with:', pic, opens), h('div', { class: 'button-row' }, change, restore)));
}
register({
  id: 'folderopts', name: 'Folder Options', icon: 'folder-open', category: null, width: 440, height: 500, minWidth: 300, minHeight: 340, resizable: false, sheet: true, single: true, keywords: 'extension hidden files single click tasks view',
  open(win, args, os) {
    const choice = (s, k, options) => options.map(([v, t]) => { const r = h('input', { type: 'radio', name: `${k}-${win.id}`, checked: s.draft[k] === v }); r.addEventListener('change', () => s.set(k, v)); return h('label', { class: 'check-row' }, r, ` ${t}`); });
    const GENERAL = ['explorerPane', 'newWindow', 'singleClick', 'linkLines'], VIEW = ['rememberViews', 'pathInAddress', 'pathInTitle', 'showHidden', 'hideExt', 'restoreFolders', 'infoTips'];
    const t = sheet(win, [...GENERAL, ...VIEW, 'fileTypes'], (s) => {
      const defaults = (keys) => h('div', { class: 'button-row' }, btn('Restore Defaults', () => { for (const k of keys) s.set(k, settings.default(k)); t.renew(); }));
      const folderViews = () => {
        const from = args.view, sure = async (text, fn) => { if (await os.dialogs.confirm({ title: 'Folder Views', owner: win, icon: 'question', text })) fn(); };
        const apply = btn('Apply to All Folders', () => sure('Every folder will have the view of the folder you came from. Do you want to continue?', () => { settings.set('explorerView', from); settings.set('picturesView', from); settings.set('folderViews', {}); }), { disabled: !from || from === 'filmstrip' });
        const reset = btn('Reset All Folders', () => sure('Every folder will go back to the view it came with. Do you want to continue?', () => { for (const k of ['explorerView', 'picturesView', 'folderViews']) settings.set(k, settings.default(k)); }));
        return group('Folder views', h('p', null, from ? 'You can give every folder the view of the one you came from, such as Details or Tiles.' : 'To give every folder the same view, open Folder Options from a folder.'), h('div', { class: 'button-row' }, apply, reset));
      };
      const pic = (name, ...kids) => h('div', { class: 'opt-row' }, icon(name, 32), h('div', null, ...kids));
      return [
      { id: 'general', label: 'General', build: () => {
        const lines = h('div', { class: 'sub-options', role: 'group', 'aria-label': 'Underline icon titles' }, choice(s, 'linkLines', [['always', 'Underline icon titles all the time'], ['hover', 'Underline icon titles only when I point at them']])), one = choice(s, 'singleClick', [[true, 'Single-click to open an item (point to select)'], [false, 'Double-click to open an item (single-click to select)']]);
        const sync = () => { for (const r of lines.querySelectorAll('input')) r.disabled = !s.draft.singleClick; }; for (const o of one) o.addEventListener('change', sync); sync();
        return h('div', { class: 'display-tab' }, group('Tasks', pic('folder-open', ...choice(s, 'explorerPane', [[true, 'Show common tasks in folders'], [false, 'Use Windows classic folders']]))), group('Browse folders', pic('folder', ...choice(s, 'newWindow', [[false, 'Open each folder in the same window'], [true, 'Open each folder in its own window']]))), group('Click items as follows', pic('mouse', one[0], lines, one[1])), defaults(GENERAL));
      } },
      { id: 'view', label: 'View', build: () => h('div', { class: 'display-tab' }, folderViews(), h('p', null, 'Advanced settings:'), h('div', { class: 'effect-list scroll view-list', role: 'group', 'aria-label': 'Advanced settings' }, h('p', null, icon('folder', 16), ' Files and Folders'), s.check('pathInAddress', 'Display the full path in the address bar'), s.check('pathInTitle', 'Display the full path in the title bar'), h('p', null, icon('folder', 16), ' Hidden files and folders'), h('div', { class: 'sub-options' }, choice(s, 'showHidden', [[false, 'Do not show hidden files and folders'], [true, 'Show hidden files and folders']])), s.check('hideExt', 'Hide extensions for known file types'), s.check('restoreFolders', 'Restore previous folder windows at logon'), s.check('rememberViews', 'Remember each folder\'s view settings'), s.check('infoTips', 'Show pop-up description for folder and desktop items')), defaults(VIEW), h('p', null, 'You can hide a file or folder in its Properties.')) },
      { id: 'types', label: 'File Types', build: () => fileTypes(os, win, s) },
      ];
    });
    if (args.tab) t.show(args.tab); win.on('args', (a) => { if (a.view !== args.view) { args = { ...args, view: a.view }; t.renew(); } if (a.tab) t.show(a.tab); });
  },
});

// ---- Taskbar and Start Menu ----
register({
  id: 'taskbar', name: 'Taskbar and Start Menu', icon: 'taskbar', category: null, width: 410, height: 470, minWidth: 300, minHeight: 340, resizable: false, sheet: true, single: true, keywords: 'clock quick launch group buttons tray icons',
  open(win, args, os) {
    win.setTitle('Taskbar and Start Menu Properties');
    async function customize(draft, set) {
      const rules = { ...draft.trayRules }, rows = TRAY.map((t) => { const sel = h('select', { class: 'field', 'aria-label': t.name }, [['', 'Hide when inactive'], ['hide', 'Always hide'], ['show', 'Always show']].map(([v, l]) => h('option', { value: v, selected: v === (rules[t.id] || '') }, l))); sel.addEventListener('change', () => { if (sel.value) rules[t.id] = sel.value; else delete rules[t.id]; }); return h('div', { class: 'saver-row' }, icon(t.icon, 16), h('span', null, t.name), sel); });
      if (await os.dialogs.confirm({ title: 'Customize Notifications', owner: win, icon: 'taskbar', text: 'Choose which icons stay beside the clock.', content: h('div', { class: 'tray-rules' }, rows), buttons: [{ label: 'OK', value: true }, { label: 'Cancel', value: false }] })) set('trayRules', rules);
    }
    async function customizeStart(draft, set) {
      const next = Object.fromEntries(['startLarge', 'startCount', 'startHover', 'startDocs'].map((k) => [k, draft[k]])), tick = (k, label) => { const c = h('input', { type: 'checkbox', checked: next[k] }); c.addEventListener('change', () => { next[k] = c.checked; }); return h('label', { class: 'check-row' }, c, ` ${label}`); };
      const size = [[true, 'Large icons'], [false, 'Small icons']].map(([v, t]) => { const r = h('input', { type: 'radio', name: `start-size-${win.id}`, checked: next.startLarge === v }); r.addEventListener('change', () => { next.startLarge = v; }); return h('label', { class: 'check-row' }, r, ` ${t}`); });
      const count = h('input', { type: 'number', class: 'field', min: 0, max: 9, value: next.startCount }); count.addEventListener('change', () => { count.value = next.startCount = Math.max(0, Math.min(9, Math.round(+count.value) || 0)); });
      const clear = (k) => { const b = btn('Clear List', () => { settings.set(k, []); b.disabled = true; }, { disabled: !settings.get(k).length }); return b; };
      if (await os.dialogs.confirm({ title: 'Customize Start Menu', owner: win, icon: 'taskbar', text: 'Choose what the Start menu shows.', content: h('div', { class: 'display-tab start-custom' }, group('Select an icon size for programs', ...size), group('Programs', h('p', null, 'The Start menu keeps shortcuts to the programs you use. Clearing the list does not delete the programs.'), h('label', { class: 'check-row' }, 'Number of programs on Start menu: ', count), clear('recentApps')), group('Start menu settings', tick('startHover', 'Open submenus when I pause on them with my mouse'), tick('startDocs', 'List my most recently opened documents'), clear('recentDocs'))), buttons: [{ label: 'OK', value: true }, { label: 'Cancel', value: false }] })) for (const [k, v] of Object.entries(next)) set(k, v);
    }
    const t = sheet(win, ['startStyle', 'startLarge', 'startCount', 'startHover', 'startDocs', 'lockTaskbar', 'groupTaskbar', 'quickLaunch', 'autoHide', 'showClock', 'trayHide', 'trayRules'], ({ check, draft, set }) => [
      { id: 'taskbar', label: 'Taskbar', build: () => h('div', { class: 'display-tab' }, group('Taskbar appearance', check('lockTaskbar', 'Lock the taskbar'), check('autoHide', 'Auto-hide the taskbar'), check('groupTaskbar', 'Group similar taskbar buttons'), check('quickLaunch', 'Show Quick Launch')), group('Notification area', check('showClock', 'Show the clock'), check('trayHide', 'Hide inactive icons'), btn('Customize...', () => customize(draft, set)))) },
      { id: 'start', label: 'Start Menu', build: () => {
        const pic = h('div', { class: 'start-pic', 'aria-hidden': 'true' }, h('b'), h('i'), h('i'), h('u')), more = btn('Customize...', () => customizeStart(draft, set)), show = () => { pic.classList.toggle('one', draft.startStyle === 'classic'); };
        const choice = (v, label, note) => { const r = h('input', { type: 'radio', name: `start-${win.id}`, checked: draft.startStyle === v }); r.addEventListener('change', () => { set('startStyle', v); show(); }); return [h('label', { class: 'check-row' }, r, ` ${label}`), h('p', { class: 'start-note' }, note)]; };
        show(); return h('div', { class: 'display-tab' }, pic, ...choice('xp', 'Start menu', 'Two columns: your programs on the left, your folders and settings on the right.'), ...choice('classic', 'Classic Start menu', 'One column, as in earlier versions of Windows.'), h('div', { class: 'button-row' }, more));
      } },
    ]);
    if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});

// ---- System ----
function browserName() {
  const u = navigator.userAgent, brands = navigator.userAgentData?.brands?.find((b) => !/not.?a.?brand|chromium/i.test(b.brand));
  if (brands) return `${brands.brand} ${brands.version}`;
  const m = u.match(/(Firefox|Edg|OPR|Chrome)\/([\d]+)/) || (/Safari/.test(u) && u.match(/(Version)\/([\d.]+)/)); return m ? `${{ Edg: 'Edge', OPR: 'Opera', Version: 'Safari' }[m[1]] || m[1]} ${m[2]}` : 'Unknown browser';
}
register({
  id: 'system', name: 'System', icon: 'system', category: null, width: 470, height: 490, minWidth: 300, minHeight: 360, resizable: false, sheet: true, single: true, keywords: 'my computer properties about version memory',
  open(win, args, os) {
    win.setTitle('System Properties');
    const rows = (list) => h('dl', { class: 'perf-nums' }, list.filter(([, v]) => v).map(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
    const t = sheet(win, ['restoreOff', 'restoreMax', 'autoUpdate'], ({ draft, set, check }) => [
      { id: 'general', label: 'General', build: () => h('div', { class: 'sys-general' }, h('div', { class: 'mini-monitor', 'aria-hidden': 'true' }, h('div', { class: 'mini-screen sys-screen' }, icon('logo', 64))), h('dl', null, h('dt', null, 'System:'), h('dd', null, 'Microsoft Windows XP'), h('dd', null, 'Hammad Shahid edition'), h('dt', null, 'Registered to:'), h('dd', null, person.name), h('dt', null, 'Computer:'), h('dd', null, browserName()), navigator.hardwareConcurrency ? h('dd', null, `${navigator.hardwareConcurrency} processor cores`) : null, navigator.deviceMemory ? h('dd', null, `${navigator.deviceMemory} GB of RAM or more`) : null)) },
      { id: 'name', label: 'Computer Name', build: () => {
        const shown = h('dd', null, settings.get('computerName')), change = async () => {
          const v = await os.dialogs.prompt({ title: 'Computer Name Changes', owner: win, icon: 'computer', text: 'Computer name:', value: settings.get('computerName'), validate: (x) => (/^(?!\d+$)[a-z0-9-]{1,15}$/i.test(x.trim()) ? null : 'Use up to 15 letters, numbers and hyphens, and not only numbers.') });
          if (v && !win.closed) { settings.set('computerName', v.trim().toUpperCase()); shown.textContent = settings.get('computerName'); }
        };
        return h('div', { class: 'display-tab' }, h('p', null, 'Windows uses the following information to identify your computer.'), h('dl', { class: 'perf-nums' }, h('dt', null, 'Full computer name:'), shown, h('dt', null, 'Workgroup:'), h('dd', null, 'WORKGROUP')), h('p', null, 'Programs you open from now on see a new name at once.'), h('div', { class: 'button-row' }, btn('Change...', change, { 'aria-label': 'Change computer name' })));
      } },
      { id: 'hardware', label: 'Hardware', build: () => h('div', { class: 'display-tab' }, group('Display', rows([['Screen', `${screen.width} by ${screen.height} pixels`], ['Windows area', `${innerWidth} by ${innerHeight} pixels`], ['Pixel density', `${Math.round(devicePixelRatio * 100) / 100}x`], ['Color depth', `${screen.colorDepth} bit`]])), group('Input and network', rows([['Pointing device', matchMedia('(any-pointer: fine)').matches ? 'Mouse or trackpad' : 'Touch screen'], ['Touch points', navigator.maxTouchPoints ? String(navigator.maxTouchPoints) : ''], ['Network', navigator.onLine === false ? 'Not connected' : 'Connected']])), btn('Device Manager', () => launch('devmgr')), h('p', null, 'Your browser reports these details to this page. They are not sent anywhere.')) },
      { id: 'restore', label: 'System Restore', build: () => {
        const off = check('restoreOff', 'Turn off System Restore'), box = off.querySelector('input'), keep = h('input', { type: 'range', min: 1, max: 6, step: 1, value: draft.restoreMax, 'aria-label': 'Restore points to keep' }), many = h('output'), list = points(), used = os.vfs.size('root') + os.vfs.size('trash');
        const say = () => { many.textContent = `${draft.restoreMax} restore point${draft.restoreMax === 1 ? '' : 's'}`; keep.setAttribute('aria-valuetext', many.textContent); keep.disabled = box.checked; };
        keep.addEventListener('input', () => { set('restoreMax', +keep.value); say(); });
        box.addEventListener('change', async () => { say(); if (!box.checked || !points().length) return; if (!(await os.dialogs.confirm({ title: 'System Restore', owner: win, icon: 'question', text: 'If you turn off System Restore, all restore points are deleted when you click OK, and you can no longer undo changes to your computer.\n\nDo you want to turn off System Restore?' })) && !win.closed) { box.checked = false; set('restoreOff', false); say(); } }); say();
        return h('div', { class: 'display-tab' }, h('p', null, 'System Restore can track and undo harmful changes to your computer.'), off, group('Restore points', h('p', null, 'Move the slider to change how many are kept. The oldest make room for new ones.'), h('div', { class: 'speed-row' }, h('span', null, 'Fewer'), keep, h('span', null, 'More')), many), group('Status', rows([['Kept now', String(list.length)], ['Latest', list[0] ? formatDate(list[0].at) : 'None'], ['Files on Local Disk (C:)', formatBytes(used)], ['Saved in this browser', storage.available ? 'Yes' : 'No, until the page closes']])));
      } },
      { id: 'updates', label: 'Automatic Updates', build: () => {
        const pick = (v, label) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name: `au-${win.id}`, checked: draft.autoUpdate === v, onchange: () => set('autoUpdate', v) }), h('span', null, label)), t0 = settings.get('updateChecked');
        return h('div', { class: 'display-tab' }, h('p', null, 'Windows can check whether a newer copy of this site exists. Only this site is asked, and nothing about you is sent.'), group('Settings', pick('ask', 'Check after I log on, and tell me before anything is installed'), pick('off', 'Turn off Automatic Updates')), group('Status', rows([['Last checked', t0 ? formatDate(t0) : 'Never']])), h('div', { class: 'button-row' }, btn('Windows Update', () => launch('wupdate'))));
      } },
      { id: 'advanced', label: 'Advanced', build: () => {
        const part = (title, text, label, fn, name) => group(title, h('p', null, text), h('div', { class: 'button-row' }, btn(label, fn, name ? { 'aria-label': name } : {})));
        return h('div', { class: 'display-tab' }, part('Performance', 'Visual effects of windows, menus and the desktop', 'Settings', () => performanceOptions(os, win), 'Performance settings'), part('User Profiles', 'Desktop settings related to your logon', 'Settings', () => launch('users'), 'User profile settings'), part('Startup and Recovery', 'How Windows starts, and what starts with it', 'Settings', () => launch('msconfig', { tab: 'boot' }), 'Startup settings'), h('div', { class: 'button-row' }, btn('Environment Variables', () => environmentVariables(os, win))));
      } },
    ]);
    if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});
