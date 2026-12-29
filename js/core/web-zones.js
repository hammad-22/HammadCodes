// Internet Explorer's security zones. A site is in one zone, and the level of
// that zone decides what its pages may do inside this desktop. No DOM.
export const ZONES = [['internet', 'Internet', 'browser.zone', 'Every site you have not put in another zone.'], ['trusted', 'Trusted sites', 'success', 'Sites you trust not to harm your computer.'], ['restricted', 'Restricted sites', 'error', 'Sites that may do as little as possible.']];
export const LEVELS = { high: ['High', 'Pages are only shown. Scripts, forms and new windows do not work.'], medium: ['Medium', 'Scripts and forms work. New windows open unless the Pop-up Blocker is on.'], low: ['Low', 'Scripts, forms and new windows all work.'] };
export const USUAL = { internet: 'medium', trusted: 'low', restricted: 'high' };
export const MAX_SITES = 40;

const isHost = (v) => typeof v === 'string' && v.length <= 200 && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v);
export const isSites = (v) => !!v && typeof v === 'object' && ['trusted', 'restricted'].every((k) => Array.isArray(v[k]) && v[k].length <= MAX_SITES && v[k].every(isHost));
export const isLevels = (v) => !!v && typeof v === 'object' && ZONES.every(([k]) => Object.hasOwn(LEVELS, v[k]));

/** The host of something typed as a site, such as https://www.example.com/a, or null. */
export function hostOf(text) {
  const t = String(text || '').trim(); if (!t || /\s/.test(t)) return null;
  try { const { hostname, protocol } = new URL(/^[a-z]+:\/\//i.test(t) ? t : `https://${t}`); return /^https?:$/.test(protocol) && isHost(hostname) ? hostname : null; } catch { return null; }
}
/** The zone of a host. A site brings the names under it along, and the closest match wins. */
export function zoneOf(host, sites) {
  let best = ['internet', 0];
  for (const zone of ['trusted', 'restricted']) for (const s of sites[zone]) if ((host === s || host.endsWith(`.${s}`)) && s.length >= best[1]) best = [zone, s.length];
  return best[0];
}
/** What the frame of a page may do. */
export function permits(level, blockPopups) {
  if (level === 'high') return '';
  return `allow-scripts allow-same-origin allow-forms${level === 'low' || !blockPopups ? ' allow-popups allow-popups-to-escape-sandbox' : ''}`;
}

/** Addresses that begin with what was typed, with or without www, and then those that hold it. */
export function complete(typed, known, max = 8) {
  const t = typed.trim().toLowerCase(); if (!t) return [];
  const bare = (u) => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, ''), q = bare(t), seen = new Set(), first = [], rest = [];
  for (const { url, name = '' } of known) {
    if (seen.has(url)) continue; seen.add(url);
    if (bare(url).startsWith(q) || url.toLowerCase().startsWith(t)) first.push({ url, name }); else if (q.length > 1 && (bare(url).includes(q) || name.toLowerCase().includes(q))) rest.push({ url, name });
  }
  return [...first, ...rest].slice(0, max);
}
