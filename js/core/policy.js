// Group Policy: what gpedit.msc can turn on, and who has to ask. A policy that
// was never set does nothing, and Safe Mode passes over all of them, so nobody
// can lock themselves out for good.
import { settings } from './settings.js';
import { hooks } from './registry.js';
import { isAdmin } from './account.js';

const set = (id) => settings.get('policies')[id] || {}, safe = () => document.documentElement.classList.contains('safe-mode');
/** Whether a policy is Enabled and counts now. */
export const barred = (id) => set(id).state === 'on' && !safe();
/** The words or names a policy was given, or '' when it does not count. */
export const wording = (id) => (barred(id) ? set(id).value || '' : '');

/** File names of programs that differ from their id, for Task Manager and the list of programs that may not run. */
const EXE = { works: 'wksss.exe', frontpage: 'fpxpress.exe', drwatson: 'drwtsn32.exe', explorer: 'explorer.exe', taskmgr: 'taskmgr.exe', calculator: 'calc.exe', mines: 'winmine.exe', solitaire: 'sol.exe', hearts: 'mshearts.exe', paint: 'mspaint.exe', media: 'wmplayer.exe', recorder: 'sndrec32.exe', volume: 'sndvol32.exe', browser: 'iexplore.exe', mail: 'msimn.exe', mailread: 'msimn.exe', compose: 'msimn.exe', messenger: 'msmsgs.exe', moviemaker: 'moviemk.exe', help: 'helpctr.exe', eventvwr: 'mmc.exe', compmgmt: 'mmc.exe', services: 'mmc.exe', devmgr: 'mmc.exe', perfmon: 'mmc.exe', defrag: 'mmc.exe', gpedit: 'mmc.exe', cleanup: 'cleanmgr.exe', hyperterm: 'hypertrm.exe', backup: 'ntbackup.exe', restore: 'rstrui.exe', remote: 'mstsc.exe', control: 'rundll32.exe', display: 'rundll32.exe', viewer: 'rundll32.exe', addresses: 'wab.exe', search: 'explorer.exe', run: 'explorer.exe', '': 'dialog.exe' };
export const exeOf = (id = '') => EXE[id] ?? `${id}.exe`;

/** The windows of Control Panel. js/apps/control.js fills it in. */
export const panel = new Set(['control']);
/** What a limited account may not open. */
const ADMIN = ['gpedit', 'msconfig', 'restore', 'programs', 'components', 'hdwwiz', 'addprinter', 'netsetup', 'shrpubw'];
const ONE = { run: 'noRun', display: 'noDisplay', cmd: 'noCmd', regedit: 'noRegedit', taskmgr: 'noTaskMgr' };
const SAID = { cmd: 'The command prompt has been disabled by your administrator.', regedit: 'Registry editing has been disabled by your administrator.', taskmgr: 'Task Manager has been disabled by your administrator.', display: 'Your system administrator disabled the launching of the Display Control Panel.' };
export const REFUSED = 'This operation has been cancelled due to restrictions in effect on this computer. Please contact your system administrator.';
/** Why a program may not open, or ''. Group Policy itself always opens. */
export function refusal(id) {
  if (!isAdmin && ADMIN.includes(id)) return 'You must have a computer administrator account to do this. Ask somebody who has one, or switch to that account.'; if (id === 'gpedit') return ''; if (ONE[id] && barred(ONE[id])) return SAID[id] || REFUSED;
  if (panel.has(id) && barred('noControl')) return REFUSED;
  return wording('noPrograms').toLowerCase().split(/[\s,;]+/).includes(exeOf(id)) && id !== 'explorer' ? REFUSED : '';
}
hooks.refusal = refusal;
