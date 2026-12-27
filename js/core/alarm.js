// Alarms: what one is, when it rings next, and the tunes it can ring with. No DOM.
import { DAYS, isoDay, nextRun } from './schedule.js';

export const MAX_ALARMS = 20, SNOOZES = [5, 9, 15, 30];
/** Built-in rings: [frequency, when, how long] in seconds, and how long before it starts again. */
export const RINGS = {
  beep: { name: 'Beeper', every: 1.4, type: 'square', notes: [0, 0.16, 0.32, 0.48].map((t) => [1960, t, 0.09]) },
  bell: { name: 'Bell', every: 1.1, bell: true, notes: Array.from({ length: 9 }, (_, i) => [i % 2 ? 1480 : 1320, i * 0.09, 0.35]) },
  chimes: { name: 'Chimes', every: 4, bell: true, notes: [[659, 0, 2], [523, 0.5, 2], [587, 1, 2], [392, 1.5, 2.6]] },
  morning: { name: 'Slow morning', every: 5, bell: true, notes: [[392, 0, 2.4], [494, 0.6, 2.4], [587, 1.2, 2.4], [784, 1.8, 3]] },
};
export const SONGS = [['golden-hour', 'Golden Hour'], ['contact-sheet', 'Contact Sheet'], ['night-exposure', 'Night Exposure']];
const flag = (v) => typeof v === 'boolean';
/** `days` empty means once, on the day in `once`. */
export const isAlarm = (a) => !!a && typeof a === 'object' && typeof a.id === 'string' && a.id.length > 0 && a.id.length < 40 && typeof a.name === 'string' && a.name.length <= 60 && /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time) && Array.isArray(a.days) && a.days.length <= 7 && a.days.every((d) => Number.isInteger(d) && d >= 0 && d < 7) && (a.days.length > 0 || /^\d{4}-\d\d-\d\d$/.test(a.once)) && (Object.hasOwn(RINGS, a.ring) || SONGS.some(([id]) => id === a.ring)) && SNOOZES.includes(a.snooze) && flag(a.soft) && flag(a.on);
const taskOf = (a) => ({ id: a.id, name: a.name || 'Alarm', app: 'alarm', time: a.time, day: 0, on: a.on, ...(a.days.length ? { when: 'weekly', days: a.days } : { when: 'once', once: a.once }) });
export const nextRing = (a, from) => nextRun(taskOf(a), from);
/** Today, or tomorrow when that time has passed. */
export function soon(time, now = new Date()) { const [hour, minute] = time.split(':').map(Number), d = new Date(now); d.setHours(hour, minute, 0, 0); if (d <= now) d.setDate(d.getDate() + 1); return isoDay(d); }
export function daysText(days) {
  const s = [...new Set(days)].sort().join(''); if (!s) return 'Once'; if (s === '0123456') return 'Every day'; if (s === '12345') return 'Weekdays'; if (s === '06') return 'Weekends';
  return [...new Set(days)].sort().map((d) => DAYS[d].slice(0, 3)).join(', ');
}
/** Seconds as h:mm:ss, or m:ss under an hour. */
export function clockText(seconds) { const n = Math.max(0, Math.ceil(seconds)), h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, s = String(n % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`; }
