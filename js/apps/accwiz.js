// The Accessibility Wizard: a few questions, and every answer shows at once.
// Cancel puts everything back. The answers can be kept in an .acw file, which
// sets the same options again when it is opened.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { launch } from '../core/registry.js';
import { radio, wizard } from '../core/wizard.js';
import { BAR_SIZES, CONTRAST, FONT_SIZES, isContrast } from '../shell/access.js';
import { SCHEMES } from '../shell/pointer.js';
import { KEYS, changes, parse, write } from '../core/access-file.js';

const NAME = 'Accessibility Wizard', FILTERS = [{ label: 'Accessibility Wizard settings (*.acw)', exts: ['acw'] }];

export const app = {
  open(win, args, os) {
    const before = Object.fromEntries(KEYS.map((k) => [k, settings.get(k)])), needs = { see: false, hear: false, move: false, admin: false }; let done = false;
    const get = (k) => settings.get(k), set = (k, v) => settings.set(k, v), made = () => changes(before, Object.fromEntries(KEYS.map((k) => [k, get(k)])));
    // The look before High Contrast is noted by itself, so it goes back last.
    win.scope.add(() => { if (!done) for (const k of [...KEYS, 'plainTheme', 'contrastScheme']) { const v = k === 'plainTheme' ? plain : k === 'contrastScheme' ? scheme : before[k]; if (JSON.stringify(get(k)) !== JSON.stringify(v)) set(k, v); } });
    const plain = settings.get('plainTheme'), scheme = settings.get('contrastScheme');
    const box = (label, on, fn, note) => { const c = h('input', { type: 'checkbox', checked: on, onchange: () => fn(c.checked) }); return h('label', { class: 'check-row' }, c, h('span', null, ` ${label}`, note ? h('small', null, note) : null)); };
    const tool = (id, on) => set('autoTools', [...get('autoTools').filter((x) => x !== id), ...(on ? [id] : [])]);
    /** Yes or No to one helper. */
    const ask = (title, text, k, yes, no) => () => [h('h2', null, title), h('p', null, text), radio(`aw-${win.id}`, 'yes', yes || 'Yes', get(k), () => set(k, true)), radio(`aw-${win.id}`, 'no', no || 'No', !get(k), () => set(k, false))];
    /** A row of pictures to choose from. */
    const cards = (title, text, k, options, draw, now = get(k), pick = (v) => set(k, v)) => () => [h('h2', null, title), h('p', null, text), h('div', { class: 'aw-cards', role: 'radiogroup', 'aria-label': title }, options.map(([v, label]) => h('label', { class: 'aw-card' }, h('input', { type: 'radio', name: `aw-${win.id}`, value: v, checked: v === (typeof now === 'function' ? now() : now), onchange: () => pick(v) }), draw(v, label), h('span', null, label))))];
    const sizes = { normal: 12, large: 15, xlarge: 19 }, bars = { normal: 9, large: 14, xlarge: 19 };

    const SEE = [
      cards('Scroll Bar and Window Border Size', 'Choose the size that is easiest for you to see and to take hold of.', 'barSize', BAR_SIZES, (v) => h('i', { class: 'aw-bars', 'aria-hidden': 'true', style: { borderWidth: `${{ normal: 2, large: 4, xlarge: 6 }[v]}px` } }, h('b', { style: { width: `${bars[v]}px` } })), () => get('barSize')),
      cards('Display Color Settings', 'Strong colors can make text and pictures easier to tell apart. Choose the colors you can read best.', 'theme', [['', 'My own colors'], ...CONTRAST], (v) => h('i', { class: `aw-colors ${v || 'own'}`, 'aria-hidden': 'true' }, 'Aa'), () => (isContrast(get('theme')) ? get('theme') : ''), (v) => { if (v) set('contrastScheme', v); set('theme', v || (isContrast(before.theme) ? get('plainTheme') : before.theme)); }),
      cards('Mouse Cursor', 'Choose the pointer that is easiest for you to see.', 'pointerScheme', SCHEMES, (v) => { const i = h('i', { class: `aw-pointer ${v}`, 'aria-hidden': 'true' }); i.innerHTML = '<svg viewBox="0 0 12 19"><path d="M.5.8v15.400l3.600-3.500 2.300 5.500 2.200-.9-2.300-5.400h5z"/></svg>'; return i; }, () => get('pointerScheme')),
      () => [h('h2', null, 'Narrator'), h('p', null, 'Narrator reads aloud the part of the screen you are using, with a voice on your own computer.'), box('Start Narrator when Windows starts', get('autoTools').includes('narrator'), (on) => tool('narrator', on)), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => launch('narrator') }, 'Try Narrator'))],
    ];
    const HEAR = [ask('SoundSentry', 'Windows can flash the title bar of the open window whenever it plays a sound. Do you want to see these warnings?', 'soundSentry', 'Yes, show a flash when a sound plays')];
    const MOVE = [
      ask('StickyKeys', 'Pressing two keys at once can be difficult. With StickyKeys you press SHIFT, CTRL or ALT first and the other key after it. Do you want to use it?', 'stickyKeys'),
      ask('FilterKeys', 'Windows can pass over a key that is pressed twice by accident or held down too long. Do you want it to?', 'filterKeys'),
      ask('ToggleKeys', 'Windows can play a tone when you press CAPS LOCK, NUM LOCK or SCROLL LOCK. Do you want to hear it?', 'toggleKeys'),
      ask('MouseKeys', 'You can move the pointer with the number pad instead of a mouse. Do you want to?', 'mouseKeys'),
      ask('Mouse Button Settings', 'Which hand do you use the mouse with?', 'swapButtons', 'Left-handed: the right button selects', 'Right-handed: the left button selects'),
      ask('Mouse Trails', 'A trail behind the pointer makes it easier to follow. Do you want to see one?', 'pointerTrails'),
    ];
    const ADMIN = [() => { const wait = h('select', { class: 'field', 'aria-label': 'Minutes idle before the reset', disabled: !get('accessReset'), onchange: () => set('accessResetAfter', Number(wait.value)) }, [5, 10, 15, 20, 25, 30].map((n) => h('option', { value: n, selected: n === get('accessResetAfter') }, `${n} minutes`)));
      return [h('h2', null, 'Set Automatic Timeouts'), h('p', null, 'When several people use this computer, Windows can turn StickyKeys, FilterKeys, ToggleKeys, MouseKeys and High Contrast off after a while.'), radio(`aw-${win.id}`, 'yes', 'Turn them off when the computer is idle for:', get('accessReset'), () => { set('accessReset', true); wait.disabled = false; }), wait, radio(`aw-${win.id}`, 'no', 'Leave them on', !get('accessReset'), () => { set('accessReset', false); wait.disabled = true; })]; }];

    const save = async (note) => {
      const r = await os.dialogs.file({ mode: 'save', owner: win, name: 'MySettings', filters: FILTERS, defaultExt: 'acw' }); if (!r || win.closed) return;
      try { note.textContent = `Saved as ${os.vfs.write(r.parent, r.name, write(Object.fromEntries(KEYS.map((k) => [k, get(k)])))).name}.`; } catch (err) { os.dialogs.error(err.message, NAME, win); }
    };
    const LAST = [
      () => { const note = h('p', { class: 'hint', role: 'status' }); return [h('h2', null, 'Save Settings to File'), h('p', null, 'You can keep these settings in a file. Open the file later, and Windows uses them again.'), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => save(note) }, 'Save Settings...')), note]; },
      () => { const list = made(); return { ok: () => { done = true; return true; }, body: [h('h2', null, 'Completing the Accessibility Wizard'), h('p', null, list.length ? 'You made these changes:' : 'You did not change anything.'), list.length ? h('ul', { class: 'aw-list' }, list.map((x) => h('li', null, x))) : null, h('p', null, list.length ? 'To keep them, click Finish. To put everything back, click Cancel.' : 'To close the wizard, click Finish.')].filter(Boolean) }; },
    ];
    const steps = [
      () => [h('h2', null, 'Welcome to the Accessibility Wizard'), h('p', null, 'This wizard helps you set up Windows for your vision, hearing and mobility needs.'), h('p', null, 'Each choice shows at once. Cancel puts everything back as it was.'), h('p', null, 'To continue, click Next.')],
      cards('Text Size', 'Choose the smallest text that you can read.', 'fontSize', FONT_SIZES.map(([v]) => [v, { normal: 'Usual text size for Windows', large: 'Large text', xlarge: 'Extra large text' }[v]]), (v) => h('b', { class: 'aw-text', 'aria-hidden': 'true', style: { fontSize: `${sizes[v]}px` } }, 'Aa'), () => get('fontSize')),
      () => [h('h2', null, 'Display Settings'), h('p', null, 'Choose what would help you see the screen.'), box('Use Magnifier', get('autoTools').includes('magnifier'), (on) => { tool('magnifier', on); if (on) { launch('magnifier'); setTimeout(() => !win.closed && win.focus(), 150); } }, 'It shows the part of the screen you are using, enlarged, and starts with Windows.'), box('Turn off animations', get('calm'), (on) => set('calm', on), 'Windows and menus open at once, without movement.')],
      () => ({ body: [h('h2', null, 'Set Wizard Options'), h('p', null, 'Select the statements that apply to you:'), [['see', 'I am blind or have difficulty seeing things on screen'], ['hear', 'I am deaf or have difficulty hearing sounds from the computer'], ['move', 'I have difficulty using the keyboard or mouse'], ['admin', 'I want to set administrative options']].map(([k, t]) => box(t, needs[k], (on) => { needs[k] = on; })), h('p', { class: 'hint' }, 'The next pages depend on what you select here.')].flat(),
        ok: () => { steps.splice(4, steps.length, ...(needs.see ? SEE : []), ...(needs.hear ? HEAR : []), ...(needs.move ? MOVE : []), ...(needs.admin ? ADMIN : []), ...LAST); return true; } }),
      ...LAST,
    ];

    /** A settings file was opened: say what it would change, and use it when told to. */
    async function load(id) {
      const n = os.vfs.get(id), found = n && parse(n.content, (k, v) => settings.accepts(k, v)); if (!found) { await os.dialogs.error(`"${n?.name}" does not hold settings of the Accessibility Wizard.`, NAME, win); return; }
      const list = changes(before, { ...before, ...found }); if (!list.length) { await os.dialogs.alert({ title: NAME, owner: win, icon: 'info', text: `Windows already uses the settings in "${n.name}".` }); win.close(); return; }
      const yes = await os.dialogs.confirm({ title: NAME, owner: win, icon: 'access', text: `Do you want to use the settings in "${n.name}"?`, content: h('ul', { class: 'aw-list' }, list.map((x) => h('li', null, x))), buttons: [{ label: 'Yes', value: true }, { label: 'No', value: false }] });
      if (yes && !win.closed) { for (const [k, v] of Object.entries(found)) set(k, v); done = true; } win.close();
    }
    wizard(win, steps, () => {});
    if (args.file) load(args.file); win.on('args', (a) => { if (a.file) load(a.file); });
  },
};
