// Programs pinned to the Start menu and Quick Launch, and the menu that manages them.
import { settings } from '../core/settings.js';
import { launch, getApp, isInstalled } from '../core/registry.js';

const LIST = { start: ['startPins', 8], quick: ['quickItems', 6] };
export const pinned = (where) => settings.get(LIST[where][0]).filter(isInstalled);
export function pin(where, id, on) {
  const [key, max] = LIST[where], list = settings.get(key).filter((x) => x !== id && getApp(x));
  if (on) list.push(id);
  settings.set(key, list.slice(-max));
}
/** What a right-click on a program offers. `recent` adds "Remove from This List". */
export function programMenu(os, id, { recent = false, open = () => launch(id) } = {}) {
  const app = getApp(id), at = (w) => pinned(w).includes(id);
  return [
    { label: '&Open', bold: true, action: open }, { sep: true },
    { label: at('start') ? '&Unpin from Start menu' : '&Pin to Start menu', action: () => pin('start', id, !at('start')) },
    { label: at('quick') ? 'Remove from &Quick Launch' : 'Add to &Quick Launch', action: () => pin('quick', id, !at('quick')) },
    { label: '&Send to Desktop (create shortcut)', action: () => { os.vfs.create('desktop', { name: app.name, app: { id }, link: true }, { unique: true }); } },
    recent ? { sep: true } : null, recent ? { label: 'Remove from This &List', action: () => { settings.set('recentApps', settings.get('recentApps').filter((x) => x !== id)); settings.set('hiddenApps', [...new Set([...settings.get('hiddenApps'), id])].slice(-60)); } } : null,
  ];
}
