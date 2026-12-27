// How dates, times and numbers are written, from Regional and Language Options.
// Empty means the way this browser writes them. No DOM, no settings: main.js
// hands the choices over, so tests and the pure modules can use this too.
export const REGIONS = [['ar-EG', 'Arabic (Egypt)', 'EGP'], ['zh-CN', 'Chinese (PRC)', 'CNY'], ['nl-NL', 'Dutch (Netherlands)', 'EUR'], ['en-AU', 'English (Australia)', 'AUD'], ['en-CA', 'English (Canada)', 'CAD'], ['en-IN', 'English (India)', 'INR'], ['en-GB', 'English (United Kingdom)', 'GBP'], ['en-US', 'English (United States)', 'USD'], ['fr-CA', 'French (Canada)', 'CAD'], ['fr-FR', 'French (France)', 'EUR'], ['de-DE', 'German (Germany)', 'EUR'], ['hi-IN', 'Hindi (India)', 'INR'], ['it-IT', 'Italian (Italy)', 'EUR'], ['ja-JP', 'Japanese (Japan)', 'JPY'], ['ko-KR', 'Korean (Korea)', 'KRW'], ['pl-PL', 'Polish (Poland)', 'PLN'], ['pt-BR', 'Portuguese (Brazil)', 'BRL'], ['ru-RU', 'Russian (Russia)', 'RUB'], ['es-MX', 'Spanish (Mexico)', 'MXN'], ['es-ES', 'Spanish (Spain)', 'EUR'], ['sv-SE', 'Swedish (Sweden)', 'SEK'], ['tr-TR', 'Turkish (Turkey)', 'TRY'], ['ur-PK', 'Urdu (Pakistan)', 'PKR']];
export const isRegion = (v) => v === '' || REGIONS.some((r) => r[0] === v);

/** The writers for one set of choices, so a sample can be shown before Apply. */
export function writer({ region = '', clock = '', weekStart = '' } = {}) {
  const at = region || [], hours = clock ? { hour12: clock === '12' } : {};
  const own = () => region || globalThis.navigator?.language || 'en-US';
  return {
    date: (ms, o) => new Date(ms).toLocaleDateString(at, o),
    time: (ms, o) => new Date(ms).toLocaleTimeString(at, { ...o, ...hours }),
    both: (ms, o) => new Date(ms).toLocaleString(at, { ...o, ...hours }),
    number: (n, o) => n.toLocaleString(at, o),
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
