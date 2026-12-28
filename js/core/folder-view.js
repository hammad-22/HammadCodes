// How a folder window sorts, groups and lists its files. No page needed.
const DAY = 86400000;

/** Columns of the Details view after Name: [setting id, heading, width, right-aligned]. */
export const COLUMNS = [['size', 'Size', 76, true], ['kind', 'Type', 120], ['modified', 'Date Modified', 140], ['created', 'Date Created', 140], ['attrs', 'Attributes', 74], ['title', 'Title', 130], ['author', 'Author', 100], ['subject', 'Subject', 110], ['category', 'Category', 90], ['keywords', 'Keywords', 110], ['comments', 'Comments', 160], ['dims', 'Dimensions', 90]];
/** The columns that come from a file's Summary, or from the picture itself. */
export const TOLD = ['title', 'author', 'subject', 'category', 'keywords', 'comments', 'dims'];
/** A briefcase has these before the others. */
export const BRIEFCASE_COLUMNS = [['home', 'Sync Copy In', 150], ['sync', 'Status', 100]];
export const attrsOf = (n) => `${n.readOnly ? 'R' : ''}${n.hidden ? 'H' : ''}${n.type === 'folder' ? 'D' : 'A'}`;

const SIZES = [[0, 'Zero'], [10 * 1024, 'Tiny'], [100 * 1024, 'Small'], [1024 * 1024, 'Medium'], [Infinity, 'Large']];
const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);

/** The heading a time falls under, such as Yesterday. */
export function ageGroup(time, now = Date.now()) {
  const days = Math.round((midnight(now) - midnight(time)) / DAY), today = new Date(now), then = new Date(time);
  if (days < 0) return 'In the future';
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days <= today.getDay()) return 'Earlier this week';
  if (days <= today.getDay() + 7) return 'Last week';
  if (then.getFullYear() === today.getFullYear()) return then.getMonth() === today.getMonth() ? 'Earlier this month' : 'Earlier this year';
  return 'A long time ago';
}
/** The heading for a file when a folder is shown in groups, by what it is sorted by. */
export function groupOf(n, key, { size, kind, told }, now) {
  if (key === 'size') return n.type === 'folder' ? 'Folders' : SIZES.find(([most]) => size(n) <= most)[1];
  if (key === 'kind') return kind(n);
  if (key === 'modified' || key === 'created') return ageGroup(n[key], now);
  if (key === 'attrs') return attrsOf(n);
  if (TOLD.includes(key)) return told?.(n, key) || 'Unspecified';
  const first = [...n.name.trim()][0]?.toUpperCase() ?? '';
  return /\p{L}/u.test(first) ? first.normalize('NFD')[0] : /\p{N}/u.test(first) ? '0 - 9' : 'Other';
}
