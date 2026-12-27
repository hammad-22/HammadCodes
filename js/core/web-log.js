// The places visited in Internet Explorer and the ones kept as favorites.
// Both are stored only in this browser. No page needed.
import { ageGroup } from './folder-view.js';

export const MAX_VISITS = 200, MAX_FAVORITES = 60;
const text = (v, most) => typeof v === 'string' && v.length > 0 && v.length <= most;
const web = (v) => text(v, 2000) && /^https?:\/\//i.test(v);
/** A folder or page on this computer, as in C:\My Documents. */
export const isPlace = (v) => text(v, 2000) && /^[a-z]:\\/i.test(v);
export const isVisit = (v) => !!v && typeof v === 'object' && web(v.url) && text(v.title, 200) && Number.isFinite(v.at);
export const isFavorite = (v) => !!v && typeof v === 'object' && text(v.name, 80) && (web(v.url) || isPlace(v.url));

/** Drops what is older than `days` whole days. 0 keeps today only. */
export function prune(list, days, now = Date.now()) { const first = new Date(now); first.setHours(0, 0, 0, 0); first.setDate(first.getDate() - days); return list.filter((v) => v.at >= first.getTime()); }
/** Newest first. A page opened again on the same day moves up instead of appearing twice. */
export function visit(list, url, title, days, now = Date.now()) {
  const day = new Date(now).toDateString();
  return prune([{ url, title: title.slice(0, 200), at: now }, ...list.filter((v) => v.url !== url || new Date(v.at).toDateString() !== day)], days, now).slice(0, MAX_VISITS);
}
export const siteOf = (url) => new URL(url).hostname.replace(/^www\./, '');
/** [[heading, [[site, visits]]]], the way the History bar shows them. */
export function byDay(list, now = Date.now()) {
  const days = new Map();
  for (const v of list) {
    const day = ageGroup(v.at, now);
    if (!days.has(day)) days.set(day, new Map());
    const sites = days.get(day), site = siteOf(v.url);
    if (!sites.has(site)) sites.set(site, []);
    sites.get(site).push(v);
  }
  return [...days].map(([day, sites]) => [day, [...sites].sort(([a], [b]) => a.localeCompare(b))]);
}
/** The last different addresses, for the arrow in the address box. */
export const recentAddresses = (list, most = 10) => [...new Set(list.map((v) => v.url))].slice(0, most);
