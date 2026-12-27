// Builds the desktop and everything on it. main.js asks for this file only once
// the boot screen is up, so that nothing in here delays the sign-in screen.
import { startTasks } from '../apps/index.js';
import { hooks } from '../core/registry.js';
import { whatsThis } from '../core/whatsthis.js';
import { createFileOps } from './fileops.js';
import { createTaskbar } from './taskbar.js';
import { createStartMenu } from './startmenu.js';
import { createDesktop } from './desktop.js';
import { createDesks } from './desks.js';
import { createScreensaver } from './screensaver.js';
import { installTweaks } from './tweaks.js';
import { installToolbars } from './toolbars.js';
import { autoUpdate } from '../apps/wupdate.js';
import { installEasyKeys } from './easykeys.js';
import { installMouseKeys } from './mousekeys.js';
import { installMouseWork } from './mousework.js';
import { installShortcuts } from './shortcuts.js';
import { installPrinting } from './printing.js';
import { installPointer } from './pointer.js';
import { installTooltips } from './tooltips.js';

export function buildDesk(os) {
  const $ = (id) => document.getElementById(id);
  hooks.sheet = whatsThis;
  os.files = createFileOps(os);
  os.saver = createScreensaver(os);
  os.taskbar = createTaskbar(os, $('taskbar'));
  os.startMenu = createStartMenu(os);
  os.desktop = createDesktop(os, $('icons'));
  os.desks = createDesks(os);
  installTweaks(os); installToolbars(os); setTimeout(autoUpdate, 45_000, os);
  installMouseKeys(os);
  installMouseWork(os);
  installEasyKeys(os);
  installShortcuts(os);
  installPrinting(os);
  startTasks(os);
  installPointer();
  installTooltips();
}
