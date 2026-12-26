// Choosing when a scheduled task runs. The wizard and the Properties of a task
// share these fields.
import { h } from '../core/util.js';
import { DAYS, MONTHS, isoDay } from '../core/schedule.js';

export const today = () => isoDay(new Date());
let made = 0;
/** Fields for one kind of schedule. `t` is changed in place, and never holds anything a task cannot. */
export function scheduleFields(t, changed = () => {}) {
  const uid = `ts${++made}`, set = (part) => { Object.assign(t, part); changed(); };
  const label = (text, el) => [h('label', { for: el.id }, text), el];
  const field = (id, props) => h('input', { class: 'field', id: `${uid}-${id}`, ...props });
  /** A number that goes back to what it was when it makes no sense. */
  const number = (id, name, key, min, max, usual) => { const el = field(id, { type: 'number', min, max, value: t[key] ?? usual, 'aria-label': name }); el.addEventListener('change', () => { const v = Math.round(+el.value); if (el.value && v >= min && v <= max) set({ [key]: v }); el.value = t[key] ?? usual; }); return el; };
  const date = (id, key, name) => { const el = field(id, { type: 'date', value: t[key] || today(), ...(name ? { 'aria-label': name } : {}) }); el.addEventListener('change', () => { if (el.value) set({ [key]: el.value }); else el.value = t[key]; }); return el; };
  const pick = (id, name, options, value, fn) => { const el = h('select', { class: 'field', id: `${uid}-${id}`, 'aria-label': name }, options.map(([v, l]) => h('option', { value: v, selected: v === value }, l))); el.addEventListener('change', () => fn(+el.value)); return el; };
  /** Boxes of which at least one stays ticked. */
  const boxes = (name, all, now, key) => h('div', { class: `task-boxes ${key}`, role: 'group', 'aria-label': name }, all.map((text, i) => { const c = h('input', { type: 'checkbox', checked: now().includes(i), 'aria-label': text }); c.addEventListener('change', () => { const next = c.checked ? [...now(), i] : now().filter((x) => x !== i); if (next.length) set({ [key]: next.sort((a, b) => a - b) }); else c.checked = true; }); return h('label', { class: 'check-row' }, c, ` ${text.slice(0, 3)}`); }));
  const time = field('time', { type: 'time', value: t.time }); time.addEventListener('change', () => { if (time.value) set({ time: time.value.slice(0, 5) }); else time.value = t.time; });
  const row = (...kids) => h('div', { class: 'when-row' }, kids);
  if (t.when === 'logon') return [h('p', null, 'The program opens each time you log on to Windows.')];
  if (t.when === 'idle') return [row('When the computer has been idle for', number('idle', 'Minutes idle', 'idle', 1, 999, 10), 'minute(s)')];
  const start = row(...label('Start time:', time)); t.start ||= today(); // every second day needs a first one
  if (t.when === 'once') { t.once ||= today(); return [start, row(...label('Run on:', date('once', 'once')))]; }
  if (t.when === 'daily') return [start, row('Every', number('each', 'Days between runs', 'each', 1, 365, 1), 'day(s)')];
  if (t.when === 'weekly') { t.days ||= [t.day]; if ((t.each || 1) > 52) t.each = 1; return [start, row('Every', number('each', 'Weeks between runs', 'each', 1, 52, 1), 'week(s) on:'), boxes('Days of the week', DAYS, () => t.days, 'days')]; }
  t.months ||= MONTHS.map((_, i) => i); t.date ||= 1; t.nth ||= 0;
  const kind = (nth, text) => { const r = h('input', { type: 'radio', name: `${uid}-nth`, checked: !!t.nth === nth, 'aria-label': text }); r.addEventListener('change', () => { set({ nth: nth ? 1 : 0 }); sync(); }); return r; };
  const onDate = number('date', 'Day of the month', 'date', 1, 31, 1), nth = pick('nth', 'Which week', ['first', 'second', 'third', 'fourth', 'last'].map((w, i) => [i + 1, w]), t.nth || 1, (v) => set({ nth: v })), day = pick('day', 'Day of the week', DAYS.map((d, i) => [i, d]), t.day, (v) => set({ day: v }));
  const sync = () => { onDate.disabled = !!t.nth; nth.disabled = day.disabled = !t.nth; if (t.nth) nth.value = t.nth; }; sync();
  return [start, row(kind(false, 'On a day of the month'), 'Day', onDate), row(kind(true, 'On a day of the week'), 'The', nth, day), boxes('Months', MONTHS, () => t.months, 'months')];
}
