// Joins the workgroup, and shows what other windows of this Windows send here.
import { neighbors } from '../core/neighbors.js';
import { services } from '../core/services.js';
import { settings } from '../core/settings.js';
import { uses } from '../core/shares.js';
import { dateText, timeText } from '../core/region.js';

export function showMessage(os, { from, to, text, at = Date.now() }) { os.dialogs.alert({ title: 'Messenger Service', icon: 'info', text: `Message from ${from} to ${to} on ${dateText(at)} ${timeText(at)}\n\n${text}` }); }
export function installWorkgroup(os) {
  const all = neighbors(); all.accept = (m) => { if (!services.running('messenger')) return false; showMessage(os, { ...m, to: all.name }); return true; };
  uses(); // others may ask for what is shared from now on
  settings.on('computerName', () => all.renamed()); addEventListener('pagehide', () => all.leave()); addEventListener('pageshow', (e) => { if (e.persisted) all.back(); });
}
