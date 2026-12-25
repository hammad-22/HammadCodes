// Regional and Language Options, Power Options, and the Recycle Bin's properties.
import { register } from '../core/registry.js';
import { formatBytes, h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { REGIONS, writer } from '../core/region.js';
import { POWER_SCHEMES, WAITS, batteryText, schemeFor, waitName } from '../core/power.js';
import { sheet } from './control.js';

const group = (legend, ...kids) => h('fieldset', null, h('legend', null, legend), ...kids);
const picker = (win, s, k, label, options, after = () => {}) => { const el = h('select', { class: 'field', id: `${k}-${win.id}` }, options.map(([v, t]) => h('option', { value: v, selected: v === s.draft[k] }, t))); el.addEventListener('change', () => { s.set(k, typeof s.draft[k] === 'number' ? +el.value : el.value); after(); }); return { el, row: [h('label', { for: el.id }, label), el] }; };

register({
  id: 'region', name: 'Regional and Language Options', icon: 'link', category: null, width: 420, height: 510, minWidth: 300, minHeight: 380, resizable: false, sheet: true, single: true, keywords: 'date time number currency format language 24 hour clock international',
  open(win) {
    sheet(win, ['region', 'clock', 'weekStart'], (s) => {
      const box = h('dl', { class: 'region-samples' });
      const draw = () => { const w = writer(s.draft), now = Date.now(); box.replaceChildren(...[['Number', w.number(123456789, { minimumFractionDigits: 2 })], ['Currency', w.money(123456789)], ['Time', w.time(now)], ['Short date', w.date(now)], ['Long date', w.date(now, { dateStyle: 'full' })]].flatMap(([k, v]) => [h('dt', null, `${k}:`), h('dd', null, h('bdi', null, v))])); };
      const own = navigator.language || 'en-US', region = picker(win, s, 'region', 'Region:', [['', `Same as this browser (${own})`], ...REGIONS.map(([v, t]) => [v, t])], draw), clock = picker(win, s, 'clock', 'Clock:', [['', 'As the region writes it'], ['12', '12-hour (7:30 PM)'], ['24', '24-hour (19:30)']], draw), week = picker(win, s, 'weekStart', 'First day of week:', [['', 'As the region has it'], ['0', 'Sunday'], ['1', 'Monday'], ['6', 'Saturday']]);
      win.scope.interval(draw, 1000); draw();
      return [{ id: 'region', label: 'Regional Options', build: () => h('div', { class: 'display-tab' }, group('Standards and formats', h('p', null, 'This changes how Windows writes numbers, currencies, dates and time.'), h('div', { class: 'region-grid' }, region.row), h('p', null, 'Samples'), box), group('Customize', h('div', { class: 'region-grid' }, clock.row, week.row)), h('p', { class: 'hint' }, 'Menus and programs stay in English.')) }];
    });
  },
});

register({
  id: 'power', name: 'Power Options', icon: 'battery', category: null, width: 410, height: 430, minWidth: 300, minHeight: 360, resizable: false, sheet: true, single: true, keywords: 'battery monitor standby sleep energy scheme',
  open(win, args, os) {
    win.setTitle('Power Options Properties');
    const t = sheet(win, ['powerScheme', 'powerMonitor', 'powerStandby', 'powerTray', 'hibernation'], (s) => {
      const waits = WAITS.map((m) => [m, waitName(m)]), fit = () => { const id = schemeFor(s.draft.powerMonitor, s.draft.powerStandby, s.draft.powerScheme); s.set('powerScheme', id); scheme.value = id; };
      const monitor = picker(win, s, 'powerMonitor', 'Turn off monitor:', waits, fit), standby = picker(win, s, 'powerStandby', 'System standby:', waits, fit), custom = h('option', { value: 'custom', disabled: true, selected: s.draft.powerScheme === 'custom' }, 'Custom');
      const scheme = h('select', { class: 'field', id: `pw-${win.id}` }, POWER_SCHEMES.map((p) => h('option', { value: p.id, selected: p.id === s.draft.powerScheme }, p.name)), custom);
      scheme.addEventListener('change', () => { const p = POWER_SCHEMES.find((x) => x.id === scheme.value); s.set('powerScheme', p.id); s.set('powerMonitor', p.monitor); s.set('powerStandby', p.standby); monitor.el.value = p.monitor; standby.el.value = p.standby; });
      const meter = h('div', { class: 'power-meter' }), draw = () => { const b = os.battery?.now; meter.replaceChildren(...(b ? [icon(b.charging ? 'battery-ac' : 'battery', 48), h('div', null, h('p', null, `Current power source: ${b.charging ? 'AC power' : 'Batteries'}`), h('div', { class: 'power-bar', role: 'progressbar', 'aria-label': 'Battery', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(b.level * 100) }, h('i', { style: { width: `${Math.round(b.level * 100)}%` } })), h('p', null, batteryText(b)))] : [icon('battery-ac', 48), h('p', null, 'This browser does not tell Windows about a battery.')])); };
      if (os.battery) win.scope.on(os.battery, 'change', draw); draw();
      return [
        { id: 'schemes', label: 'Power Schemes', build: () => h('div', { class: 'display-tab' }, group('Power schemes', h('label', { class: 'visually-hidden', for: scheme.id }, 'Power schemes'), scheme), group('Settings for this scheme', h('div', { class: 'region-grid' }, monitor.row, standby.row)), h('p', null, 'These act on the Windows desktop on this page, never on your real monitor or computer. Games, movies and slide shows keep it awake.')) },
        { id: 'meter', label: 'Power Meter', build: () => h('div', { class: 'display-tab' }, group('Power status', meter)) },
        { id: 'advanced', label: 'Advanced', build: () => h('div', { class: 'display-tab' }, group('Options', s.check('powerTray', 'Always show icon on the taskbar'), h('p', null, 'Otherwise the icon shows only while the computer runs on its battery.'))) },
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
