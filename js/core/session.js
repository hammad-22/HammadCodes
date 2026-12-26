// Remembers which programs are open, for Hibernate and for "Restore previous
// folder windows at logon". Only what can be opened again is kept.
import { getApp, isInstalled, launch } from './registry.js';

const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => Number.isFinite(v);
/** What was read from storage, less anything that is not a window we wrote. */
export function readSession(list) {
  return (Array.isArray(list) ? list : []).filter((e) => plain(e) && typeof e.app === 'string' && plain(e.args) && plain(e.rect) && ['x', 'y', 'w', 'h'].every((k) => num(e.rect[k]))).slice(0, 40);
}
/**
 * Notes the open programs, back to front. Call the result after they have closed,
 * so that a document saved on the way out is known by its file.
 */
export function noteSession(wm, only = () => true) {
  const open = [...wm.stack()].reverse().filter((w) => w.appId && !w.owner && only(w)).map((w) => ({ w, rect: { ...w.rect }, max: w.maximized, min: w.minimized, desk: w.desk }));
  return () => open.map(({ w, rect, max, min, desk }) => ({ app: w.appId, args: w.resume?.() ?? w.launchArgs ?? {}, rect, max, min, ...(desk ? { desk } : {}) })).filter((e) => { try { JSON.stringify(e); return true; } catch { return false; } });
}
/** Opens them again. A program or document that is gone is passed over. */
export function openSession(list, { vfs, wm, desks }) {
  const several = !!desks?.on();
  let n = 0;
  for (const e of list) {
    if (!getApp(e.app) || !isInstalled(e.app)) continue;
    if (e.args.file && !vfs.has(e.args.file)) continue;
    const win = launch(e.app, e.args, { force: true }); if (!win) continue;
    n++; if (!wm.compact) win.setRect(win.resizable && !win.auto ? e.rect : { x: e.rect.x, y: e.rect.y });
    if (e.max) win.setMaximized(true);
    if (e.min) win.minimize({ quiet: true });
    if (several && [1, 2, 3].includes(e.desk)) wm.sendToDesk(win, e.desk);
  }
  if (n) { const top = wm.stack().find((w) => !w.owner && !w.minimized && wm.here(w)); if (top) top.focus(); else wm.activate(null); }
  return n;
}
