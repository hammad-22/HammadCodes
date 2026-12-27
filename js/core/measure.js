// WordPad's measurement units. Everything is kept in inches; people see and type their own unit. No DOM.
export const UNITS = { in: ['Inches', 1, '"'], cm: ['Centimeters', 2.54, ' cm'], pt: ['Points', 72, ' pt'], pi: ['Picas', 6, ' pi'] };
const round = (n) => Math.round(n * 100) / 100;
export const fromInches = (n, unit) => round(n * UNITS[unit][1]);
export const toInches = (n, unit) => n / UNITS[unit][1];
export const showLength = (n, unit) => `${fromInches(n, unit)}${UNITS[unit][2]}`;
/** What was typed, in inches. A number alone is in `unit`; 2 cm, 1", 36 pt and 3 pi are what they say. Undefined when it is no length. */
export function readLength(text, unit) {
  const m = /^\s*(\d*\.?\d+)\s*("|in|inch|inches|cm|pt|pi)?\s*$/i.exec(text); if (!m) return undefined;
  const u = (m[2] || unit).toLowerCase(); return toInches(parseFloat(m[1]), u in UNITS ? u : 'in');
}
/** The marks of the ruler over `inches`: [place in inches, height 0 to 2, number or '']. */
export function rulerMarks(unit, inches) {
  const [big, parts, num] = { in: [1, 8, 1], cm: [1 / 2.54, 4, 1], pt: [0.5, 6, 36], pi: [1, 6, 6] }[unit], out = [];
  for (let i = 1; i * big / parts <= inches; i++) out.push([i * big / parts, i % parts ? (i % (parts / 2) ? 0 : 1) : 2, i % parts ? '' : (i / parts) * num]);
  return out;
}
