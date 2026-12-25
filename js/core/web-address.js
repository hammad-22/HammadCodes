// Which addresses Internet Explorer may open.
export const HOME = 'hammad://home', BLANK = 'about:blank';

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
