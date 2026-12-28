// How dates, times and numbers are written, from Regional and Language Options.
// Empty means the way this browser writes them. No DOM, no settings: main.js
// hands the choices over, so tests and the pure modules can use this too.
export const REGIONS = [['ar-EG', 'Arabic (Egypt)', 'EGP'], ['zh-CN', 'Chinese (PRC)', 'CNY'], ['nl-NL', 'Dutch (Netherlands)', 'EUR'], ['en-AU', 'English (Australia)', 'AUD'], ['en-CA', 'English (Canada)', 'CAD'], ['en-IN', 'English (India)', 'INR'], ['en-GB', 'English (United Kingdom)', 'GBP'], ['en-US', 'English (United States)', 'USD'], ['fr-CA', 'French (Canada)', 'CAD'], ['fr-FR', 'French (France)', 'EUR'], ['de-DE', 'German (Germany)', 'EUR'], ['hi-IN', 'Hindi (India)', 'INR'], ['it-IT', 'Italian (Italy)', 'EUR'], ['ja-JP', 'Japanese (Japan)', 'JPY'], ['ko-KR', 'Korean (Korea)', 'KRW'], ['pl-PL', 'Polish (Poland)', 'PLN'], ['pt-BR', 'Portuguese (Brazil)', 'BRL'], ['ru-RU', 'Russian (Russia)', 'RUB'], ['es-MX', 'Spanish (Mexico)', 'MXN'], ['es-ES', 'Spanish (Spain)', 'EUR'], ['sv-SE', 'Swedish (Sweden)', 'SEK'], ['tr-TR', 'Turkish (Turkey)', 'TRY'], ['ur-PK', 'Urdu (Pakistan)', 'PKR']];
export const isRegion = (v) => v === '' || REGIONS.some((r) => r[0] === v);

// XP's Customize window: patterns of the person's own, or empty for the region's.
export const TIME_FORMATS = ['h:mm:ss tt', 'hh:mm:ss tt', 'H:mm:ss', 'HH:mm:ss'], SHORT_DATES = ['M/d/yyyy', 'M/d/yy', 'MM/dd/yy', 'MM/dd/yyyy', 'yy/MM/dd', 'yyyy-MM-dd', 'dd-MMM-yy'], LONG_DATES = ['dddd, MMMM dd, yyyy', 'MMMM dd, yyyy', 'dddd, dd MMMM, yyyy', 'dd MMMM, yyyy'], GROUPS = ['3', '32', '0'];
const mark = (v) => typeof v === 'string' && v.length <= 4 && !/\d/.test(v), word = (v) => typeof v === 'string' && v.length <= 12, one = (list) => (v) => v === '' || list.includes(v);
const INTL = { dec: mark, sep: mark, group: one(GROUPS), time: one(TIME_FORMATS), am: word, pm: word, short: one(SHORT_DATES), long: one(LONG_DATES), slash: mark };
export const isIntl = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([k, x]) => Object.hasOwn(INTL, k) && INTL[k](x));
/** Writes a moment by a pattern, in the time zone asked for, with the region's own names for days and months. */
function byPattern(ms, pattern, at, timeZone, { am, pm, slash }) {
  const get = (o, loc = 'en-US') => Object.fromEntries(new Intl.DateTimeFormat(loc, { timeZone, ...o }).formatToParts(new Date(ms)).map((p) => [p.type, p.value])), two = (v) => String(v).padStart(2, '0');
  const n = get({ year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }), H = +n.hour % 24, h = H % 12 || 12;
  const month = (o) => get({ month: o, day: 'numeric' }, at).month;
  return pattern.replace(/yyyy|yy|M{1,4}|dddd|dd?|HH?|hh?|mm|ss|tt|[/-]/g, (c) => {
    switch (c) {
      case 'yyyy': return n.year; case 'yy': return n.year.slice(-2); case 'MMMM': return month('long'); case 'MMM': return month('short'); case 'MM': return two(n.month); case 'M': return n.month;
      case 'dddd': return get({ weekday: 'long' }, at).weekday; case 'dd': return two(n.day); case 'd': return n.day; case 'HH': return two(H); case 'H': return H; case 'hh': return two(h); case 'h': return h;
      case 'mm': return two(n.minute); case 'ss': return two(n.second); case 'tt': return H < 12 ? am || 'AM' : pm || 'PM'; default: return slash || c;
    }
  });
}
const isShort = (o) => !o || o.dateStyle === 'short' || (!o.dateStyle && !o.weekday && !!o.year && !!o.day && ['numeric', '2-digit'].includes(o.month)) || Object.keys(o).every((k) => k === 'timeZone');
const isLong = (o) => o?.dateStyle === 'full' || o?.dateStyle === 'long' || (o?.weekday === 'long' && o.month === 'long' && !!o.year && !!o.day);

/** The writers for one set of choices, so a sample can be shown before Apply. */
export function writer({ region = '', clock = '', weekStart = '', intl = {} } = {}) {
  const at = region || [], hours = clock ? { hour12: clock === '12' } : {};
  const own = () => region || globalThis.navigator?.language || 'en-US';
  const timed = intl.time || intl.am || intl.pm, plain = { date: (ms, o) => new Date(ms).toLocaleDateString(at, o), time: (ms, o) => new Date(ms).toLocaleTimeString(at, { ...o, ...hours }) };
  const date = (ms, o) => {
    const p = isShort(o) ? intl.short || (intl.slash && 'M/d/yyyy') : isLong(o) ? intl.long : ''; if (!p) return plain.date(ms, o);
    return byPattern(ms, o?.dateStyle === 'long' ? p.replace('dddd, ', '') : p, at, o?.timeZone, intl);
  };
  const time = (ms, o) => { if (!timed) return plain.time(ms, o); const p = intl.time || (clock === '24' ? 'H:mm:ss' : 'h:mm:ss tt'); return byPattern(ms, (o?.hour && !o.second) || o?.timeStyle === 'short' ? p.replace(':ss', '') : p, at, o?.timeZone, intl); };
  return {
    date, time,
    both: (ms, o) => { const { hour, minute, second, timeStyle, ...d } = o || {}, day = o && !isShort(d) && !isLong(d) ? null : o && Object.keys(d).length ? d : undefined; if (day === null || !(timed || intl.short || intl.slash || intl.long)) return new Date(ms).toLocaleString(at, { ...o, ...hours }); return `${date(ms, day)}, ${time(ms, o && (hour || timeStyle) ? { ...(hour ? { hour, minute, second } : { timeStyle }), timeZone: o.timeZone } : undefined)}`; },
    number(n, o) {
      const { dec, sep, group } = intl; if (!dec && !sep && !group) return n.toLocaleString(at, o);
      return new Intl.NumberFormat(at, { ...o, ...(group === '0' ? { useGrouping: false } : {}) }).formatToParts(n).map((p, i, all) => (p.type === 'decimal' ? dec || p.value : p.type === 'group' ? (group ? '' : sep || p.value) : p.type === 'integer' && group && group !== '0' ? (all.findIndex((q) => q.type === 'integer') === i ? all.filter((q) => q.type === 'integer').map((q) => q.value).join('').replace(group === '3' ? /\B(?=(\d{3})+$)/g : /\B(?=(\d\d)*\d{3}$)/g, sep || all.find((q) => q.type === 'group')?.value || ',') : '') : p.value)).join('');
    },
    money: (n) => n.toLocaleString(at, { style: 'currency', currency: (REGIONS.find((r) => r[0] === own()) || ['', '', 'USD'])[2] }),
    /** 0 is Sunday. */
    firstDay() { if (weekStart) return +weekStart; try { const l = new Intl.Locale(own()); return (l.getWeekInfo?.() ?? l.weekInfo).firstDay % 7 || 0; } catch { return 0; } },
  };
}
let now = writer();
export const useRegion = (choices) => { now = writer(choices); };
export const dateText = (ms, o) => now.date(ms, o);
export const timeText = (ms, o) => now.time(ms, o);
export const dateTimeText = (ms, o) => now.both(ms, o);
export const numberText = (n, o) => now.number(n, o);
export const firstDay = () => now.firstDay();
