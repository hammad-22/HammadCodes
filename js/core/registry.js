// App registry. Apps describe themselves here; the shell and window manager
// only ever talk to this description, never to a particular app.
import { noteRecent, noteUse } from './recent.js';
import { isText } from './pictures.js';
import { settings } from './settings.js';
import { extOf, splitName } from './vfs.js';

const apps = new Map();
let host = null; // { wm, os }, supplied by main.js
const recent = new Map(); // guards against accidental double launches

/**
 * @param def {
 *   id, name, icon, category ('Portfolio' | 'Accessories' | 'Games' | 'System' | null),
 *   width, height, minWidth, minHeight, resizable, maximizable, single,
 *   sheet (a property sheet: a ? button in place of Minimize and Maximize),
 *   exts: ['txt'], keywords: '', open(win, args, os)
 * }
 */
export function register(def) {
  if (apps.has(def.id)) throw new Error(`App registered twice: ${def.id}`);
  apps.set(def.id, { width: 640, height: 460, minWidth: 260, minHeight: 160, resizable: true, single: false, exts: [], category: null, keywords: '', ...def });
}
/**
 * Registers a program whose code is fetched when it is first opened.
 * @param load () => import('./program.js'), a file that exports `app` with its open()
 */
export const later = (load, def) => register({ ...def, load });
const fetchApp = async (app) => { if (!app.open) Object.assign(app, (await app.load()).app); return app; };
/** Fetches the programs not opened yet, one after another, so that opening them later is instant. */
export async function warmUp() {
  if (navigator.connection?.saveData) return;
  for (const app of apps.values()) if (!app.open) { try { await fetchApp(app); } catch { return; } } // opening the program tries again, and says so if it fails
}
export const getApp = (id) => apps.get(id);
/** Every program that exists, removed ones included. */
export const everyApp = () => [...apps.values()];
export const isRemovable = (a) => ['Games', 'Accessories'].includes(a.category) && !a.exts.length;
export const isInstalled = (id) => { const a = apps.get(id); return !!a && !(isRemovable(a) && settings.get('removedApps').includes(id)); };
export const allApps = () => everyApp().filter((a) => isInstalled(a.id));
export const appsIn = (category) => allApps().filter((a) => a.category === category).sort((a, b) => a.name.localeCompare(b.name));
/** `sheet` adds the ? button to a property sheet. js/shell/desk.js fills it in. */
export const hooks = {};
export const connect = (h) => { host = h; };

export function launch(id, args = {}, { force = false } = {}) {
  const app = apps.get(id);
  if (!app) return null;
  const no = hooks.refusal?.(id); if (no) { host.os.dialogs.error(no, id === 'cmd' || id === 'regedit' || id === 'taskmgr' ? app.name : 'Restrictions'); return null; } // Group Policy
  if (!isInstalled(id)) {
    host.os.dialogs.confirm({ title: app.name, icon: 'question', text: `${app.name} has been removed from this computer.\n\nDo you want to add it back?`, buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] }).then((yes) => { if (yes) { settings.set('removedApps', settings.get('removedApps').filter((x) => x !== id)); launch(id, args); } });
    return null;
  }
  const doc = args.file && host.os.vfs.get(args.file);
  if (doc) noteRecent(doc);
  if (app.single) {
    const open = host.wm.windows.find((w) => w.appId === id && !w.closing);
    if (open) { open.focus(); if (open.loading) open.launchArgs = args; else open.emit('args', args); return open; }
  }
  // Four fast clicks should not mean two windows.
  const key = `${id}:${JSON.stringify(args)}`;
  const prev = recent.get(key);
  const now = performance.now();
  if (!force && prev && now - prev.at < 600 && !prev.win.closed) { prev.win.focus(); return prev.win; }

  const wider = { normal: 1, large: 1.12, xlarge: 1.25 }[settings.get('fontSize')];
  const win = host.wm.create({
    appId: id, title: app.name, icon: app.icon, width: Math.round(app.width * wider), height: Math.round(app.height * wider), minWidth: app.minWidth, minHeight: app.minHeight,
    resizable: app.resizable, maximizable: app.maximizable ?? app.resizable, group: app.name, sheet: app.sheet,
  });
  recent.set(key, { at: now, win });
  if (recent.size > 40) recent.delete(recent.keys().next().value);
  win.launchArgs = args;
  const failed = (err, why = '') => {
    console.error(`${app.name} failed to start`, err);
    win.destroy();
    if (!why && hooks.fault) { hooks.fault(app, err, args); return null; }
    host.os.bus.emit('failed', { name: app.name, error: err.message });
    host.os.dialogs.alert({ title: app.name, icon: 'error', text: `${app.name} could not start.${why}` });
    return null;
  };
  if (!app.open) { // the window shows at once, with the hourglass, and fills when the code arrives
    win.loading = true; win.el.setAttribute('aria-busy', 'true');
    fetchApp(app).then(() => {
      if (win.closed) return;
      win.loading = false; win.el.removeAttribute('aria-busy');
      const inFront = host.wm.active === win;
      try { start(app, win, win.launchArgs); } catch (err) { failed(err); return; }
      if (inFront && host.wm.active === win) win.focus();
    }, (err) => { if (!win.closed) failed(err, '\n\nIts files could not be fetched. Check your connection, and then try again.'); });
  } else try { start(app, win, args); } catch (err) { return failed(err); }
  win.focus();
  if (settings.get('hiddenApps').includes(id)) settings.set('hiddenApps', settings.get('hiddenApps').filter((x) => x !== id));
  if (app.category) settings.set('appUse', noteUse(settings.get('appUse'), id, new Date()));
  if (app.category) settings.set('recentApps', [id, ...settings.get('recentApps').filter((x) => x !== id && apps.has(x))].slice(0, 9));
  return win;
}
function start(app, win, args) {
  app.open(win, args, host.os);
  if (app.sheet) hooks.sheet?.(win); hooks.compat?.(win);
  if (win.auto) { // the content now exists, so the window can take its size, and must still fit on the desktop
    win.refit();
    const room = Math.max(0, host.wm.area().h - win.rect.h);
    if (win.rect.y > room) win.setRect({ y: room });
    const side = Math.max(0, host.wm.area().w - win.rect.w); if (win.rect.x > side) win.setRect({ x: side });
  }
}

/** Which app opens a file, by extension: the person's choice, or else the program made for it. */
export const appForFile = (name, types = settings.get('fileTypes')) => { const ext = extOf(name), all = allApps(); return (Object.hasOwn(types, ext) && all.find((a) => a.id === types[ext])) || all.find((a) => a.exts.includes(ext)) || null; };
/** Every ending some program is made for. */
export const knownTypes = () => [...new Set(allApps().flatMap((a) => a.exts))].sort();
// Programs that also open files made for another one.
const ALSO = [[(e) => ['notepad'].some((id) => apps.get(id)?.exts.includes(e)), ['wordpad']], [(e) => ['rtf', 'doc', 'bat', 'cmd', 'm3u', 'mswmm', 'url', 'eml', 'htm', 'html'].includes(e), ['notepad']], [(e) => ['htm', 'html'].includes(e), ['frontpage']], [(e) => e === 'csv', ['works']], [(e) => e === 'wks', ['notepad']], [(e) => ['txt', 'log', 'ini', 'bat', 'cmd'].includes(e), ['edit']], [(e) => apps.get('viewer')?.exts.includes(e), ['paint']], [(e) => e === 'wav', ['recorder']]];
/** The programs that can open a file, the usual one first. Without content, by its ending alone. */
export function openers(name, content = null) {
  const ext = extOf(name), usual = appForFile(name, {}), ids = new Set(usual ? [usual.id] : []), all = allApps();
  for (const [fits, more] of ALSO) if (fits(ext)) more.forEach((id) => ids.add(id));
  if (!ids.size && content !== null && isText(content)) { ids.add('notepad'); ids.add('wordpad'); }
  return [...ids].map((id) => all.find((a) => a.id === id)).filter(Boolean);
}

const KIND_ICONS = { reg: 'regedit', txt: 'text', md: 'text', log: 'text', csv: 'text', json: 'text', js: 'code', html: 'webpage', htm: 'webpage', css: 'code', doc: 'doc', rtf: 'doc', png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', bmp: 'image', webp: 'image', track: 'audio', mp3: 'audio', wav: 'audio', ogg: 'audio', m4a: 'audio', flac: 'audio', m3u: 'media', url: 'link', sys: 'sysfile', mswmm: 'moviemaker', cdl: 'cdlabel', jnt: 'journal', nmw: 'whiteboard', acw: 'access', zip: 'zip', bkf: 'backup', eml: 'mail', ht: 'hyperterm', bat: 'batch', cmd: 'batch', wks: 'wks', exe: 'exe', sed: 'iexpress' };
const KIND_NAMES = { exe: 'Application', sed: 'Self Extraction Directive File', wks: 'Works Spreadsheet', csv: 'Comma Separated Values', acw: 'Accessibility Wizard Settings', reg: 'Registration Entries', htm: 'HTML Document', html: 'HTML Document', txt: 'Text Document', md: 'Text Document', log: 'Text Document', doc: 'Document', rtf: 'Rich Text Document', png: 'PNG Image', jpg: 'JPEG Image', jpeg: 'JPEG Image', gif: 'GIF Image', bmp: 'Bitmap Image', webp: 'WebP Image', track: 'Audio Track', m3u: 'Playlist', url: 'Internet Shortcut', sys: 'System File', mswmm: 'Windows Movie Maker Project', cdl: 'CD Label', jnt: 'Journal Note', nmw: 'Whiteboard File', zip: 'Compressed (zipped) Folder', bkf: 'Windows Backup File', eml: 'Internet E-Mail Message', ht: 'HyperTerminal File', bat: 'MS-DOS Batch File', cmd: 'Windows Command Script' };
const FOLDER_ICONS = { root: 'drive', trash: 'recycle', documents: 'documents', pictures: 'pictures', music: 'music', projects: 'projects', desktop: 'desktop', network: 'network', shared: 'documents', 'shared-music': 'music', 'shared-pictures': 'pictures' };

/** Icons a person may give a folder of their own. */
export const FOLDER_PICTURES = ['documents', 'pictures', 'music', 'projects', 'star', 'image', 'audio', 'users', 'mail', 'link', 'run', 'control', 'display', 'orbit', 'solitaire', 'help'];
export const isShown = (n) => !n.hidden || settings.get('showHidden');

/** A .zip, which opens like a folder. */
export const isZip = (n) => n?.type === 'file' && !n.app && extOf(n.name) === 'zip';

export function iconFor(node) {
  if (node.icon && node.type === 'folder' && FOLDER_PICTURES.includes(node.icon)) return node.icon;
  if (node.type === 'folder') return node.briefcase ? 'briefcase' : FOLDER_ICONS[node.id] || 'folder';
  if (node.app) return apps.get(node.app.id)?.icon || 'file';
  return KIND_ICONS[extOf(node.name)] || 'file';
}
/** The name to show for a file: without its ending when Folder Options hides the known ones. An Internet shortcut never shows its own. */
export function shownName(node) {
  if (node.type !== 'file' || node.app || node.link || !(settings.get('hideExt') || /\.url$/i.test(node.name))) return node.name;
  const [base, ext] = splitName(node.name);
  return base && KIND_NAMES[ext.slice(1).toLowerCase()] ? base : node.name;
}
export function kindOf(node) {
  if (node.type === 'folder') return node.id === 'root' ? 'Local Disk' : node.briefcase ? 'Briefcase' : 'File Folder';
  if (node.link) return 'Shortcut';
  const ext = extOf(node.name);
  return KIND_NAMES[ext] || (ext ? `${ext.toUpperCase()} File` : 'File');
}
