// Regional and Language Options, Power Options, and the Recycle Bin's properties.
import { register } from '../core/registry.js';
import { formatBytes, h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { LONG_DATES, REGIONS, SHORT_DATES, TIME_FORMATS, writer } from '../core/region.js';
import { POWER_SCHEMES, WAITS, batteryText, schemeFor, waitName } from '../core/power.js';
import { btn, sheet } from './control.js';
import { tabs } from '../core/tabs.js';

const group = (legend, ...kids) => h('fieldset', null, h('legend', null, legend), ...kids);
const picker = (win, s, k, label, options, after = () => {}) => { const el = h('select', { class: 'field', id: `${k}-${win.id}` }, options.map(([v, t]) => h('option', { value: v, selected: v === s.draft[k] }, t))); el.addEventListener('change', () => { s.set(k, typeof s.draft[k] === 'number' ? +el.value : el.value); after(); }); return { el, row: [h('label', { for: el.id }, label), el] }; };

/** XP's Customize Regional Options. Resolves to the choices, or null for Cancel. An empty one follows the region. */
const customizeRegion = (os, owner, draft) => os.dialogs.modal({ title: 'Customize Regional Options', owner, width: 410, height: 360, build(w, done) {
  let v = { ...draft.intl }; const now = new Date(2026, 3, 9, 15, 5, 7), samples = [], own = writer({ region: draft.region, clock: draft.clock }), like = () => writer({ ...draft, intl: v });
  const paint = () => samples.forEach((f) => f()), keep = (k, x) => { v = { ...v, [k]: x }; if (!x) delete v[k]; paint(); };
  const sample = (label, write) => { const out = h('output', { class: 'field', 'aria-label': `${label} sample` }), f = () => { out.textContent = write(like()); }; samples.push(f); return [h('span', { 'aria-hidden': 'true' }, `${label} sample:`), out]; };
  const choose = (k, label, options) => { const el = h('select', { class: 'field', id: `ci-${k}-${w.id}` }, [['', 'As the region has it'], ...options].map(([x, t]) => h('option', { value: x, selected: x === (v[k] || '') }, t))); el.addEventListener('change', () => keep(k, el.value)); return [h('label', { for: el.id }, label), el]; };
  const type = (k, label, usual, max = 4) => { const el = h('input', { class: 'field', type: 'text', id: `ci-${k}-${w.id}`, maxLength: max, value: v[k] || '', placeholder: usual, autocomplete: 'off' }); el.addEventListener('input', () => { if (max === 4) el.value = el.value.replace(/\d/g, ''); keep(k, el.value); }); return [h('label', { for: el.id }, label), el]; };
  const part = (n, t) => n.formatToParts?.(12345.5).find((p) => p.type === t)?.value || '', num = new Intl.NumberFormat(draft.region || []), page = (...rows) => h('div', { class: 'display-tab' }, h('div', { class: 'region-grid' }, rows.flat()));
  const pages = { // built once, so that what is typed stays when another tab is shown
    num: page(sample('Number', (q) => q.number(1234567.89)), choose('group', 'Digit grouping:', [['3', '123,456,789'], ['32', '12,34,56,789'], ['0', '123456789']]), type('dec', 'Decimal symbol:', part(num, 'decimal')), type('sep', 'Digit grouping symbol:', part(num, 'group'))),
    time: page(sample('Time', (q) => q.time(now)), choose('time', 'Time format:', TIME_FORMATS.map((t) => [t, t])), type('am', 'AM symbol:', 'AM', 12), type('pm', 'PM symbol:', 'PM', 12), h('p', { class: 'hint wide' }, 'h = hour, m = minute, s = second, tt = AM or PM. A small h counts to 12, a large H to 24. Two letters add a leading zero.')),
    date: page(sample('Short date', (q) => q.date(now)), choose('short', 'Short date format:', SHORT_DATES.map((t) => [t, t])), type('slash', 'Date separator:', part({ formatToParts: () => new Intl.DateTimeFormat(draft.region || []).formatToParts(now).map((p) => ({ ...p, value: p.value.trim() })) }, 'literal')), sample('Long date', (q) => q.date(now, { dateStyle: 'full' })), choose('long', 'Long date format:', LONG_DATES.map((t) => [t, t])), h('p', { class: 'hint wide' }, `Without choices of your own this reads ${own.date(now)}.`)),
  };
  const t = tabs([['num', 'Numbers'], ['time', 'Time'], ['date', 'Date']].map(([id, label]) => ({ id, label, build: () => pages[id] })), { label: 'Customize Regional Options' }); paint();
  w.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, btn('OK', () => done(v)), btn('Cancel', () => done(null))));
} });

register({
  id: 'region', name: 'Regional and Language Options', icon: 'link.region', category: null, width: 420, height: 540, minWidth: 300, minHeight: 380, resizable: false, sheet: true, single: true, keywords: 'date time number currency format language 24 hour clock international',
  open(win, args, os) {
    sheet(win, ['region', 'clock', 'weekStart', 'intl'], (s) => {
      const box = h('dl', { class: 'region-samples' });
      const draw = () => { const w = writer(s.draft), now = Date.now(); box.replaceChildren(...[['Number', w.number(123456789, { minimumFractionDigits: 2 })], ['Currency', w.money(123456789)], ['Time', w.time(now)], ['Short date', w.date(now)], ['Long date', w.date(now, { dateStyle: 'full' })]].flatMap(([k, v]) => [h('dt', null, `${k}:`), h('dd', null, h('bdi', null, v))])); };
      const own = navigator.language || 'en-US', region = picker(win, s, 'region', 'Region:', [['', `Same as this browser (${own})`], ...REGIONS.map(([v, t]) => [v, t])], draw), clock = picker(win, s, 'clock', 'Clock:', [['', 'As the region writes it'], ['12', '12-hour (7:30 PM)'], ['24', '24-hour (19:30)']], () => { if (s.draft.intl.time) s.set('intl', { ...s.draft.intl, time: '' }); draw(); }), week = picker(win, s, 'weekStart', 'First day of week:', [['', 'As the region has it'], ['0', 'Sunday'], ['1', 'Monday'], ['6', 'Saturday']]);
      const customize = async () => { const got = await customizeRegion(os, win, s.draft); if (got && !win.closed) { s.set('intl', got); if (got.time) { s.set('clock', ''); clock.el.value = ''; } draw(); } };
      win.scope.interval(draw, 1000); draw();
      return [{ id: 'region', label: 'Regional Options', build: () => h('div', { class: 'display-tab' }, group('Standards and formats', h('p', null, 'This changes how Windows writes numbers, currencies, dates and time.'), h('div', { class: 'region-grid' }, region.row), h('p', null, 'Samples'), box, h('div', { class: 'button-row' }, btn('Customize...', customize, { 'aria-label': 'Customize formats' }))), group('Clock and calendar', h('div', { class: 'region-grid' }, clock.row, week.row)), h('p', { class: 'hint' }, 'Menus and programs stay in English.')) }];
    });
  },
});

register({
  id: 'power', name: 'Power Options', icon: 'battery', category: null, width: 446, height: 450, minWidth: 300, minHeight: 360, resizable: false, sheet: true, single: true, keywords: 'battery monitor standby sleep energy scheme',
  open(win, args, os) {
    win.setTitle('Power Options Properties');
    const t = sheet(win, ['powerScheme', 'powerMonitor', 'powerStandby', 'powerTray', 'powerAlarms', 'standbyWelcome', 'hibernation'], (s) => {
      const waits = WAITS.map((m) => [m, waitName(m)]), fit = () => { const id = schemeFor(s.draft.powerMonitor, s.draft.powerStandby, s.draft.powerScheme); s.set('powerScheme', id); scheme.value = id; };
      const monitor = picker(win, s, 'powerMonitor', 'Turn off monitor:', waits, fit), standby = picker(win, s, 'powerStandby', 'System standby:', waits, fit), custom = h('option', { value: 'custom', disabled: true, selected: s.draft.powerScheme === 'custom' }, 'Custom');
      const scheme = h('select', { class: 'field', id: `pw-${win.id}` }, POWER_SCHEMES.map((p) => h('option', { value: p.id, selected: p.id === s.draft.powerScheme }, p.name)), custom);
      scheme.addEventListener('change', () => { const p = POWER_SCHEMES.find((x) => x.id === scheme.value); s.set('powerScheme', p.id); s.set('powerMonitor', p.monitor); s.set('powerStandby', p.standby); monitor.el.value = p.monitor; standby.el.value = p.standby; });
      const meter = h('div', { class: 'power-meter' }), draw = () => { const b = os.battery?.now; meter.replaceChildren(...(b ? [icon(b.charging ? 'battery-ac' : 'battery', 48), h('div', null, h('p', null, `Current power source: ${b.charging ? 'AC power' : 'Batteries'}`), h('div', { class: 'power-bar', role: 'progressbar', 'aria-label': 'Battery', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(b.level * 100) }, h('i', { style: { width: `${Math.round(b.level * 100)}%` } })), h('p', null, batteryText(b)))] : [icon('battery-ac', 48), h('p', null, 'This browser does not tell Windows about a battery.')])); };
      if (os.battery) win.scope.on(os.battery, 'change', draw); draw();
      /** One alarm: how low, how it tells you, and what Windows does then. */
      const alarm = (k, title, low) => {
        const now = () => s.draft.powerAlarms[k], put = (part) => { s.set('powerAlarms', { ...s.draft.powerAlarms, [k]: { ...now(), ...part } }); paint(); }, say = h('output', { class: 'alarm-at' });
        const box = (key, label) => { const c = h('input', { type: 'checkbox', checked: now()[key], onchange: () => put({ [key]: c.checked }) }); return h('label', { class: 'check-row' }, c, ` ${label}`); };
        const level = h('input', { type: 'range', min: 1, max: low ? 50 : 20, value: now().at, 'aria-label': `${title} level`, oninput: () => put({ at: +level.value }) }), act = h('select', { class: 'field', id: `al-${k}-${win.id}`, onchange: () => put({ act: act.value }) }, [['', 'No action'], ['standby', 'Stand by'], ['hibernate', 'Hibernate']].map(([v, t]) => h('option', { value: v, selected: v === now().act }, t)));
        const rest = h('fieldset', { class: 'alarm-rest' }, h('legend', { class: 'visually-hidden' }, title), h('div', { class: 'speed-row' }, level, say), h('div', { class: 'alarm-how' }, box('sound', 'Sound alarm'), box('text', 'Display message')), h('div', { class: 'alarm-how' }, h('label', { for: act.id }, 'Then:'), act));
        const paint = () => { say.textContent = `${now().at}%`; level.setAttribute('aria-valuetext', say.textContent); rest.disabled = !now().on; }; paint();
        return group(title, box('on', `Activate ${title.toLowerCase()} when power level reaches:`), rest);
      };
      return [
        { id: 'schemes', label: 'Power Schemes', build: () => h('div', { class: 'display-tab' }, group('Power schemes', h('label', { class: 'visually-hidden', for: scheme.id }, 'Power schemes'), scheme), group('Settings for this scheme', h('div', { class: 'region-grid' }, monitor.row, standby.row)), h('p', null, 'These act on the Windows desktop on this page, never on your real monitor or computer. Games, movies and slide shows keep it awake.')) },
        ...(os.battery?.now || args.tab === 'alarms' ? [{ id: 'alarms', label: 'Alarms', build: () => h('div', { class: 'display-tab' }, alarm('low', 'Low battery alarm', true), alarm('critical', 'Critical battery alarm', false)) }] : []),
        { id: 'meter', label: 'Power Meter', build: () => h('div', { class: 'display-tab' }, group('Power status', meter)) },
        { id: 'advanced', label: 'Advanced', build: () => h('div', { class: 'display-tab' }, group('Options', s.check('powerTray', 'Always show icon on the taskbar'), h('p', null, 'Otherwise the icon shows only while the computer runs on its battery.'), s.check('standbyWelcome', 'Display Welcome screen when computer resumes from standby'))) },
        { id: 'hibernate', label: 'Hibernate', build: () => h('div', { class: 'display-tab' }, group('Hibernate', h('p', null, 'When Windows hibernates, it notes which programs are open and where, and then turns off. When you log on again, even after closing this tab, they open again with the same documents.'), h('p', null, 'You are asked about unsaved work first. A game that is under way starts over.'), s.check('hibernation', 'Enable hibernation')), h('div', null, h('button', { type: 'button', class: 'btn', onclick: () => os.shell.hibernate() }, 'Hibernate now'))) },
      ];
    });
    if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});

register({
  id: 'binprops', name: 'Recycle Bin Properties', icon: 'recycle', category: null, width: 390, height: 360, minWidth: 300, minHeight: 320, resizable: false, sheet: true, single: true,
  open(win, args, os) {
    sheet(win, ['binBypass', 'confirmDelete'], (s) => {
      const n = os.vfs.children('trash').length, size = os.vfs.size('trash');
      return [{ id: 'global', label: 'Global', build: () => h('div', { class: 'display-tab' }, group('Recycle Bin', h('p', null, n ? `Holds ${n} item${n === 1 ? '' : 's'}, ${formatBytes(size)}.` : 'The Recycle Bin is empty.'), s.check('binBypass', 'Do not move files to the Recycle Bin. Remove files immediately when deleted')), group('Confirmation', s.check('confirmDelete', 'Display delete confirmation dialog')), h('p', null, 'Files that are removed immediately cannot be brought back, so Windows always asks first.')) }];
    });
  },
});
