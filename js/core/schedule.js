// When a scheduled task is due. No DOM.
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const KINDS = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['once', 'Once'], ['logon', 'At Logon'], ['idle', 'When idle']];
const TIMED = ['daily', 'weekly', 'monthly', 'once'];

const whole = (min, max) => (v) => Number.isInteger(v) && v >= min && v <= max;
const some = (min, max) => (v) => Array.isArray(v) && v.length > 0 && v.length <= max - min + 1 && v.every(whole(min, max));
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
const flag = (v) => typeof v === 'boolean';
// What a task may carry besides its name, program, kind, time and day.
const MORE = { each: whole(1, 365), days: some(0, 6), date: whole(1, 31), nth: whole(0, 5), months: some(0, 11), once: isDate, start: isDate, end: (v) => v === '' || isDate(v), idle: whole(1, 999), note: (v) => typeof v === 'string' && v.length <= 200, stopAfter: whole(0, 5999), remove: flag, job: flag, onlyIdle: whole(0, 999), noBattery: flag };
export const isTask = (t) => !!t && typeof t === 'object' && ['id', 'name', 'app'].every((k) => typeof t[k] === 'string' && !!t[k] && t[k].length <= 60) && KINDS.some(([k]) => k === t.when) && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time) && Number.isInteger(t.day) && t.day >= 0 && t.day < 7 && typeof t.on === 'boolean' && Number.isFinite(t.last)
  && Object.entries(MORE).every(([k, ok]) => t[k] === undefined || ok(t[k]));

/** Days since 1970 by the calendar, so a day is a day even when the clocks change. */
const dayNumber = (y, m, d) => Math.round(Date.UTC(y, m, d) / 864e5);
const numberOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return dayNumber(y, m - 1, d); };
export const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** True when the task runs on the day of `d`. */
function fits(t, d) {
  const n = dayNumber(d.getFullYear(), d.getMonth(), d.getDate()), each = t.each || 1;
  if (t.when === 'once') return !!t.once && numberOf(t.once) === n;
  const start = t.start ? numberOf(t.start) : null, since = start === null ? 0 : n - start;
  if (since < 0 || (t.end && n > numberOf(t.end))) return false;
  if (t.when === 'daily') return since % each === 0;
  if (t.when === 'weekly') { const first = start === null ? 0 : (start + 4) % 7; return (t.days || [t.day]).includes(d.getDay()) && Math.floor((since + first) / 7) % each === 0; } // 1970 began on a Thursday
  if (t.months && !t.months.includes(d.getMonth())) return false;
  if (!t.nth) return d.getDate() === (t.date || 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return d.getDay() === t.day && (t.nth === 5 ? d.getDate() + 7 > last : Math.ceil(d.getDate() / 7) === t.nth);
}
/** The next time a task runs after `from`, or null when it waits for something else, is over, or is off. */
export function nextRun(t, from = Date.now()) {
  if (!t.on || !TIMED.includes(t.when)) return null;
  const [hour, minute] = t.time.split(':').map(Number), d = new Date(from), ahead = t.when === 'once' ? t.once : t.start;
  if (ahead && numberOf(ahead) > dayNumber(d.getFullYear(), d.getMonth(), d.getDate())) { const [y, m, day] = ahead.split('-').map(Number); d.setFullYear(y, m - 1, day); }
  d.setHours(hour, minute, 0, 0);
  for (let i = 0; i < 1500; i++) { if (d.getTime() > from && fits(t, d)) return d.getTime(); if (t.when === 'once' && i) return null; d.setDate(d.getDate() + 1); d.setHours(hour, minute, 0, 0); }
  return null;
}
/** True when the task's moment falls in (from, to]. A gap over five minutes means the computer slept, and missed tasks are skipped. */
export const isDue = (t, from, to) => { if (to - from > 300_000) return false; const n = nextRun(t, from); return n !== null && n <= to; };
/** Tasks whose moment passed while nobody was here to run them. */
export const missed = (tasks, seen, now) => (seen ? tasks.filter((t) => { const n = nextRun(t, seen); return n !== null && n <= now; }) : []);

const listed = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
/** The schedule in words. `clock` and `day` write a time and a date the way the visitor reads them. */
export function inWords(t, { clock, day }) {
  if (!t.on) return 'Disabled';
  if (t.when === 'logon') return 'When I log on';
  if (t.when === 'idle') return `When idle for ${t.idle || 10} minute${(t.idle || 10) === 1 ? '' : 's'}`;
  const at = `At ${clock(t.time)}`, each = t.each || 1;
  if (t.when === 'once') return `${at} on ${day(t.once)}`;
  if (t.when === 'daily') return each === 1 ? `${at} every day` : `${at} every ${each} days`;
  if (t.when === 'weekly') { const days = [...(t.days || [t.day])].sort(); return `${at} every ${days.length === 7 ? 'day of the week' : listed(days.map((d) => DAYS[d]))}${each === 1 ? '' : `, every ${each} weeks`}`; }
  const months = [...(t.months || [])].sort((a, b) => a - b), which = months.length && months.length < 12 ? listed(months.map((m) => MONTHS[m])) : 'every month';
  return `${at} on ${t.nth ? `the ${['', 'first', 'second', 'third', 'fourth', 'last'][t.nth]} ${DAYS[t.day]}` : `day ${t.date || 1}`} of ${which}`;
}
