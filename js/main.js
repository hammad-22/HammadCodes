// Wires the parts together. Order matters only here.
import { useRegion } from './core/region.js';
import { watchBattery } from './shell/battery.js';
import { Emitter } from './core/util.js';
import { storage } from './core/storage.js';
import { settings } from './core/settings.js';
import { Vfs, isValidTree } from './core/vfs.js';
import { watchAccess, paintTheme } from './shell/access.js';
import { seedTree, refreshSeeds, seedIds } from './core/vfs-seed.js';
import { WindowManager } from './core/wm.js';
import { installIconDefs } from './core/icons.js';
import { createDialogs } from './core/dialogs.js';
import { connect, launch } from './core/registry.js';
import { openMenu } from './core/menu.js';
import { live } from './core/scope.js';
import { play, soundState } from './core/sound.js';
import { userSounds } from './core/user-sounds.js';
import { createFileOps } from './shell/fileops.js';
import { createDesktop } from './shell/desktop.js';
import { createTaskbar } from './shell/taskbar.js';
import { createStartMenu } from './shell/startmenu.js';
import { createBalloons } from './shell/balloons.js';
import { createWallpaper } from './shell/wallpaper.js';
import { createScreensaver } from './shell/screensaver.js';
import { createDesks } from './shell/desks.js';
import { createShell } from './shell/shell.js';
import { checkpoint } from './core/restore.js';
import { installShortcuts } from './shell/shortcuts.js';
import { installPointer } from './shell/pointer.js';
import { services } from './core/services.js';
import { watchEvents } from './core/eventlog.js';
import { installTooltips } from './shell/tooltips.js';
import { installPrinting } from './shell/printing.js';

const $ = (id) => document.getElementById(id);
installIconDefs();

const os = { bus: new Emitter(), settings, storage, launch, menu: openMenu, play };
os.announce = (text) => { $('announcer').textContent = ''; setTimeout(() => { $('announcer').textContent = text; }, 30); };

// ---- Disk ----
const damaged = storage.has('disk') && !isValidTree(storage.read('disk', null));
let warnedFull = false;
os.vfs = new Vfs(damaged || !storage.has('disk') ? seedTree() : refreshSeeds(storage.read('disk', null), storage.read('seeds', [], Array.isArray)), (tree) => {
  const ok = storage.write('disk', tree);
  if (ok) warnedFull = false;
  else if (!warnedFull) {
    warnedFull = true;
    setTimeout(() => os.notify({ title: 'Changes are not being saved', icon: 'warning', text: storage.available ? 'This browser has run out of room for Windows. Delete some pictures or music, then empty the Recycle Bin.' : 'This browser is blocking storage. Your files will last until you close the tab.' }));
  }
  return ok;
});
storage.write('seeds', seedIds());
storage.watch('disk', () => { // another tab changed the disk
  const tree = storage.read('disk', null, isValidTree);
  os.vfs.load(tree ? refreshSeeds(tree) : seedTree());
});

const region = () => useRegion({ region: settings.get('region'), clock: settings.get('clock'), weekStart: settings.get('weekStart') });
for (const k of ['region', 'clock', 'weekStart']) settings.on(k, region);
region();
os.battery = watchBattery();

// Without the Themes service only the classic looks are left.
const plain = (t) => t === 'contrast' || t.startsWith('classic');
const theme = () => { const t = settings.get('theme'); paintTheme(document.documentElement, services.running('themes') || plain(t) ? t : 'classic'); };
settings.on('theme', () => { theme(); if (!services.running('themes') && !plain(settings.get('theme'))) os.notify({ title: 'The Themes service is stopped', icon: 'warning', text: 'This style shows once the service is started again. Click here to open Services.', action: () => launch('services') }); });
services.on('themes', theme);
theme();
watchAccess(os);

os.wm = new WindowManager($('windows'));
os.wm.on('announce', os.announce);
os.dialogs = createDialogs(os);
watchEvents(os);
os.files = createFileOps(os);
connect({ wm: os.wm, os });
const balloons = createBalloons(() => $('tray-volume') || $('taskbar'));
os.balloons = balloons;
os.notify = (o) => { if (os.shell?.state === 'desktop') balloons.show(o); };
os.wallpaper = createWallpaper($('wallpaper'), os);
os.shell = createShell(os);
os.saver = createScreensaver(os);
/** Restarts after System Restore. */
os.reload = (point) => { try { sessionStorage.setItem('xp.restored', point); } catch { /* the message is skipped */ } location.reload(); };
try { os.restored = sessionStorage.getItem('xp.restored'); sessionStorage.removeItem('xp.restored'); } catch { /* storage is blocked */ }
setTimeout(() => { if (services.running('restore')) checkpoint(os.vfs.toJSON()); }, 9000);
os.reset = async () => { storage.clear(); await userSounds.clear(); location.reload(); };

if (damaged) setTimeout(() => os.notify({ title: 'Windows repaired its disk', icon: 'warning', text: 'The saved files could not be read, so the original files were put back.' }), 5000);

// A window onto the internals for the test suite and the curious.
window.XP = { os, live, soundState, launch, version: '1.0.0' };

/**
 * The programs, and the desktop that shows them, load behind the boot and
 * sign-in screens, so those are up sooner on a slow connection. Signing in
 * waits for this.
 */
async function prepare() {
  const [{ startTasks }, { installTweaks }] = await Promise.all([import('./apps/index.js'), import('./shell/tweaks.js')]);
  os.taskbar = createTaskbar(os, $('taskbar'));
  os.startMenu = createStartMenu(os);
  os.desktop = createDesktop(os, $('icons'));
  os.desks = createDesks(os);
  installTweaks(os);
  installShortcuts(os);
  installPrinting(os);
  startTasks(os);
  installPointer();
  installTooltips();
  try { sessionStorage.removeItem('xp.recover'); } catch { /* storage blocked */ }
}
os.ready = prepare();
os.ready.catch((err) => { console.error(err); window.xpRecover?.(); });
os.shell.begin();
