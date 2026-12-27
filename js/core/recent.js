// Files opened lately: on the Start menu, in Open, and at the end of a program's File menu.
import { settings } from './settings.js';
import { extOf } from './vfs.js';

export function noteRecent(node) { if (node?.type === 'file' && !node.app) settings.set('recentDocs', [node.id, ...settings.get('recentDocs').filter((x) => x !== node.id)].slice(0, 15)); }
/** Up to four menu lines for the files a program can open, newest first, or one line that says there are none. */
export function recentItems(vfs, exts, open) {
  const all = settings.get('recentDocs').map((id) => vfs.get(id)).filter((n) => n && exts.includes(extOf(n.name)) && !vfs.isInside(n.id, 'trash')).slice(0, 4);
  return all.length ? all.map((n, i) => ({ label: `&${i + 1} ${n.name.replace(/&/g, '&&')}`, action: () => open(n) })) : [{ label: 'Recent File', disabled: true, action() {} }];
}
