// When a scheduled task is due. No DOM.
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const isTask = (t) => !!t && typeof t === 'object' && ['id', 'name', 'app'].every((k) => typeof t[k] === 'string' && !!t[k] && t[k].length <= 60) && ['daily', 'weekly', 'logon'].includes(t.when) && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time) && Number.isInteger(t.day) && t.day >= 0 && t.day < 7 && typeof t.on === 'boolean' && Number.isFinite(t.last);
/** The next time a task runs after `from`, or null when it waits for a sign-in or is off. */
export function nextRun(t, from = Date.now()) {
  if (!t.on || t.when === 'logon') return null;
  const [hour, minute] = t.time.split(':').map(Number), d = new Date(from); d.setHours(hour, minute, 0, 0);
  for (let i = 0; i < 9; i++) { if (d.getTime() > from && (t.when === 'daily' || d.getDay() === t.day)) return d.getTime(); d.setDate(d.getDate() + 1); d.setHours(hour, minute, 0, 0); }
  return null;
}
/** True when the task's moment falls in (from, to]. A gap over five minutes means the computer slept, and missed tasks are skipped. */
export const isDue = (t, from, to) => { if (to - from > 300_000) return false; const n = nextRun(t, from); return n !== null && n <= to; };
