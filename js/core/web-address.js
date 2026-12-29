// Which addresses Internet Explorer may open.
export const HOME = 'hammad://home', BLANK = 'about:blank';

/** Sites that let other pages show them. A page cannot find out for the rest, so they open in a tab of their own. */
const HERE = /(^|\.)(wikipedia\.org|wikimedia\.org|wiktionary\.org|web\.archive\.org|example\.(com|org|net)|rentback\.nyc|foreman\.build|localhost)$/i;
export const showsHere = (host) => HERE.test(host);
/** Years to look at the web in, with the Internet Archive's copies. */
export const YEARS = [1999, 2001, 2003, 2005, 2007];
/** The copy nearest to the middle of a year, without the archive's own bar on top. */
export const inYear = (url, year) => `https://web.archive.org/web/${year}0615000000if_/${url}`;
export const searchFor = (words) => `https://duckduckgo.com/?q=${encodeURIComponent(words)}`;
/** Words rather than an address: nothing with a scheme, a path or a dot in the middle of a word. */
export const isWords = (raw) => { const t = String(raw || '').trim(); return !!t && !/^[a-z][a-z0-9+.-]*:/i.test(t) && !/[\\/]/.test(t) && !/\S\.\S/.test(t); };

/** Returns a safe address, or null. Only http, https and our own pages load. */
export function normalizeUrl(raw) {
  let t = String(raw || '').trim();
  if (!t) return null;
  if (/^(hammad:\/\/)?home$/i.test(t) || t.toLowerCase() === HOME) return HOME;
  if (t.toLowerCase() === BLANK) return BLANK;
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^https?:/i.test(t) && !/^[\w.-]+:\d+/.test(t)) return null; // javascript:, data:, file: and friends
  if (!/^https?:\/\//i.test(t)) t = `https://${t}`;
  try { const u = new URL(t); return (u.hostname.includes('.') || u.hostname === 'localhost') && !/\s/.test(u.hostname) ? u.href : null; } catch { return null; }
}
