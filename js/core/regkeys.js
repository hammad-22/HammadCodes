// The registry as Registry Editor shows it: every setting of this Windows,
// filed under the key where XP kept that kind of thing.

const USER = 'HKEY_CURRENT_USER', CV = `${USER}\\Software\\Microsoft\\Windows\\CurrentVersion`;
const PLACES = {
  [`${USER}\\Control Panel\\Accessibility`]: ['barSize', 'contrastScheme', 'plainTheme', 'accessReset', 'accessResetAfter', 'calm', 'toggleKeys', 'soundSentry', 'stickyKeys', 'stickyHotkey', 'stickyLock', 'stickyTwo', 'stickySound', 'stickyTray', 'filterKeys', 'filterHotkey', 'filterWait', 'mouseKeys', 'mouseKeysHotkey', 'mouseKeysNum', 'mouseKeysCtrl', 'mouseKeysTray', 'mouseKeysSpeed', 'mouseKeysAccel'],
  [`${CV}\\Policies`]: ['policies'],
  [`HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\PCHealth\\ErrorReporting`]: ['errorReporting'],
  [`${USER}\\Software\\Microsoft\\MS-DOS Editor`]: ['dosEdit'],
  [`${USER}\\Control Panel\\Appearance`]: ['theme', 'fontSize', 'savedThemes'],
  [`${USER}\\Control Panel\\Desktop`]: ['wallpaper', 'wallpaperFit', 'slideShow', 'colorQuality', 'desktopColor', 'screensaver', 'screensaverWait', 'screensaverLock', 'saverOptions', 'marqueeText', 'text3d', 'text3dClock'],
  [`${USER}\\Control Panel\\International`]: ['timeZone', 'daylight', 'region', 'clock', 'weekStart', 'intl'],
  [`${CV}\\Explorer\\BitBucket`]: ['confirmDelete', 'binBypass'],
  [`${USER}\\Control Panel\\PowerCfg`]: ['powerScheme', 'powerMonitor', 'powerStandby', 'powerTray', 'powerAlarms', 'standbyWelcome'],
  [`${USER}\\Control Panel\\Mouse`]: ['pointerScheme', 'pointerCustom', 'pointerSchemes', 'pointerShadow', 'pointerTrails', 'trailLength', 'hideTyping', 'findPointer', 'swapButtons', 'doubleClick', 'clickLock', 'clickLockTime', 'wheelLines', 'wheelScreen', 'hoverFocus', 'hoverRaise', 'hoverDelay', 'menuDelay'],
  [`${USER}\\Control Panel\\Sound`]: ['volume', 'muted', 'mixer', 'mixerHidden', 'mixerAdvanced', 'tone', 'balance', 'silentSounds', 'soundMap', 'soundSchemes', 'trayVolume'],
  [`${USER}\\Software\\Microsoft\\Calc`]: ['calcView', 'calcGroup'],
  [`${USER}\\Software\\Microsoft\\CharMap`]: ['charmapAdvanced'],
  [`${USER}\\EUDC`]: ['eudc'],
  [`${USER}\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers`]: ['compat'],
  [`${USER}\\Software\\Microsoft\\Multimedia\\Sound Mapper`]: ['speakerId', 'micId'],
  [`${USER}\\Software\\Microsoft\\Narrator`]: ['narratorVoice', 'narratorRate', 'narratorPitch', 'narratorVolume', 'narratorEvents', 'narratorKeys'],
  [`${USER}\\Software\\Microsoft\\Utility Manager`]: ['autoTools'],
  [`${USER}\\Software\\Microsoft\\Magnify`]: ['magLevel', 'magHeight', 'magMouse', 'magFocus', 'magText', 'magInvert'],
  [`${USER}\\Software\\Microsoft\\Internet Explorer\\Main`]: ['webHome', 'webHistory', 'webFavorites', 'webDays', 'webBar', 'webTools', 'webButtons', 'webAddress', 'webLinks', 'webStatus', 'webNote', 'webGo', 'webClick', 'webComplete', 'webEditor', 'webText', 'webLook'],
  [`${CV}\\Internet Settings\\Zones`]: ['webLevels', 'webSites', 'webPopups'],
  [`${USER}\\Software\\Microsoft\\MessengerService`]: ['msgName', 'msgStatus'],
  [`${USER}\\Software\\Microsoft\\PowerToys\\MSVDM`]: ['deskTools', 'deskShared', 'deskMotion', 'deskPapers'],
  [`${USER}\\Software\\Microsoft\\PowerToys\\Image Resizer`]: ['resizePictures'],
  [`${USER}\\Software\\Microsoft\\PowerToys\\PowerCalc`]: ['powerCalc'],
  [`${USER}\\Software\\Microsoft\\PowerToys\\Tweak UI`]: ['winMotion', 'hiddenApplets'],
  [`${CV}\\TaskManager`]: ['taskView', 'taskHide'],
  [`${USER}\\Software\\Microsoft\\Paint`]: ['paintView', 'customColors'],
  [`${USER}\\Software\\Microsoft\\TabletPC`]: ['journal', 'sticky'],
  [`${USER}\\Software\\Microsoft\\Wordpad`]: ['wordUnit', 'wordText', 'wordRich'],
  [`${USER}\\Software\\Microsoft\\Notepad`]: ['notepadWrap', 'notepadFont'],
  [`${USER}\\Printers`]: ['printers', 'pageSetup'],
  [`${CV}\\Explorer\\Advanced`]: ['rememberViews', 'folderViews', 'explorerView', 'picturesView', 'showHidden', 'singleClick', 'linkLines', 'newWindow', 'pathInTitle', 'pathInAddress', 'hideExt', 'infoTips', 'summaryAdvanced', 'fontsView', 'restoreFolders', 'fileTypes', 'explorerPane', 'explorerFolders', 'explorerBar', 'explorerGroups', 'explorerColumns', 'explorerToolbar', 'explorerButtons', 'explorerAddress', 'explorerStatus', 'controlView', 'searchFriend'],
  [`${CV}\\Explorer\\Desktop`]: ['iconShadow', 'desktopIcons', 'deskComputer', 'deskDocuments', 'deskNetwork', 'menuEffect', 'menuShadow', 'dragFull', 'hideUnderlines', 'iconPositions', 'autoArrange', 'alignToGrid', 'showVersion', 'shortcutPrefix', 'shortcutMark', 'thumbSize'],
  [`${CV}\\Explorer\\StartMenu`]: ['startStyle', 'startLarge', 'startCount', 'startHover', 'startDocs', 'startPins', 'recentDocs', 'fileDialogView', 'recentApps', 'appUse', 'runHistory', 'hiddenApps', 'removedApps'],
  [`${CV}\\Explorer\\Taskbar`]: ['lockTaskbar', 'autoHide', 'barOnTop', 'groupTaskbar', 'groupAt', 'addressBar', 'toolbars', 'magBand', 'magBandLevel', 'altTabPreview', 'balloonTips', 'taskbarRows', 'quickLaunch', 'quickItems', 'showClock', 'trayHide', 'trayRules'],
  [`${USER}\\Software\\Games\\Backgammon`]: ['backgammonLevel', 'backgammonHints'],
  [`${USER}\\Software\\Games\\Cards`]: ['solitaireDraw', 'solitaireOptions', 'solitaireBank', 'cardBack', 'freecellOptions', 'spiderSuits', 'spiderOptions', 'spiderSaved', 'heartsOptions', 'cardStats'],
  [`${USER}\\Software\\Games\\Checkers`]: ['checkersLevel', 'checkersHints'],
  [`${USER}\\Software\\Microsoft\\Dancer`]: ['dancer'],
  [`${USER}\\Software\\Microsoft\\Alarm Clock`]: ['alarms', 'timerRing'],
  [`${USER}\\Software\\Microsoft\\Terminal Server Client`]: ['remote'],
  [`${USER}\\Software\\Games\\Slide Stack`]: ['slidesLayout', 'slidesBest', 'slidesMark', 'slidesSound'],
  [`${USER}\\Control Panel\\Joystick`]: ['padOn', 'padKeys', 'padDead'],
  [`${USER}\\Software\\Games\\Skimmer`]: ['skimBest', 'skimSound'],
  [`${USER}\\Software\\Games\\Cheese Vault`]: ['vaultBest', 'vaultSound'],
  [`${USER}\\Software\\Games\\Type Case`]: ['caseLayout', 'caseBest', 'caseDim', 'caseSound'],
  [`${USER}\\Software\\Games\\Print Wash`]: ['washBest', 'washSound'],
  [`${USER}\\Software\\Games\\Crop Marks`]: ['cropBest', 'cropSound'],
  [`${USER}\\Software\\Games\\Swatchbook`]: ['swatchMode', 'swatchBest', 'swatchSound'],
  [`${USER}\\Software\\Regedit`]: ['regFavorites'],
  [`${USER}\\Software\\Games\\Powder Run`]: ['skiMode', 'skiBest', 'skiSound'],
  [`${USER}\\Software\\Games\\Tilt Tray`]: ['tiltBoard', 'tiltBest', 'tiltPath', 'tiltSound'],
  [`${USER}\\Software\\Games\\Canister Lanes`]: ['bowlMode', 'bowlBest', 'bowlSound'],
  [`${USER}\\Software\\Games\\Light Leak`]: ['leakRoom', 'leakBest', 'leakSound'],
  [`${USER}\\Software\\Games\\Inkwell`]: ['inkBoard', 'inkBest', 'inkSound'],
  [`${USER}\\Environment`]: ['envVars'],
  [`HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update`]: ['autoUpdate', 'updateChecked'],
  [`HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\i8042prt\\Parameters`]: ['crashKeys'],
  [`HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\SystemRestore`]: ['restoreOff', 'restoreMax'],
  [`${USER}\\Software\\Microsoft\\HelpCtr`]: ['helpFavorites', 'helpHistory'],
  [`${USER}\\Software\\Microsoft\\Outlook Express`]: ['mailRead', 'mailInbox', 'mailPreview', 'mailFolders', 'mailContacts', 'contactTree', 'mailBoxes', 'mailFlag', 'mailBeside', 'mailHead', 'mailTools', 'mailStatus', 'mailReadOn', 'mailReadAfter', 'mailQuote', 'mailSpell', 'mailSigOn', 'mailSigReplies', 'mailSig'],
  [`${USER}\\Software\\Games\\Minesweeper`]: ['minesLevel', 'minesCustom', 'minesMarks', 'minesColor', 'minesSound', 'minesBest'],
  [`${USER}\\Software\\Games\\Pinball`]: ['pinballKeys', 'pinballSound', 'pinballScores', 'orbitScores'],
  [`${USER}\\Software\\Games\\Reversi`]: ['reversiLevel', 'reversiHints'],
};
const REST = `${USER}\\Software\\Microsoft\\Windows XP`;

/** Map from key path to the setting names in it. Settings with no place of their own go under REST. */
export function filed(names) {
  const map = new Map(Object.entries(PLACES).map(([path, list]) => [path, list.filter((n) => names.includes(n))])), known = new Set(Object.values(PLACES).flat());
  map.set(REST, names.filter((n) => !known.has(n)));
  return map;
}
const lines = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
export const typeOf = (v) => (typeof v === 'boolean' || Number.isInteger(v) ? 'REG_DWORD' : lines(v) ? 'REG_MULTI_SZ' : 'REG_SZ');
/** How a value reads in the list. */
export function show(v) {
  if (typeof v === 'boolean') return show(+v);
  if (Number.isInteger(v) && v >= 0) return `0x${v.toString(16).padStart(8, '0')} (${v})`;
  return lines(v) ? v.join(' ') : typeof v === 'object' ? JSON.stringify(v) : String(v);
}
/** The text a person edits, and back. parse throws when the text cannot be a value of the same kind. */
export const edit = (v) => (typeof v === 'boolean' ? String(+v) : lines(v) ? v.join(' ') : typeof v === 'object' ? JSON.stringify(v) : String(v));
export function parse(text, like) {
  const t = text.trim();
  if (typeof like === 'boolean') { if (!/^[01]$/.test(t)) throw new Error('Type 1 for on or 0 for off.'); return t === '1'; }
  if (typeof like === 'number') { const n = t === '' ? NaN : Number(t); if (!Number.isFinite(n)) throw new Error('Type a number.'); return n; }
  if (lines(like)) return t ? t.split(/\s+/) : [];
  if (typeof like === 'object') { try { return JSON.parse(t); } catch { throw new Error('The brackets or quotation marks do not match up.'); } }
  return text;
}
const q = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
/** One key and what is below it, in the format of a .reg file. */
export function regFile(entries) {
  return `Windows Registry Editor Version 5.00\r\n${entries.map(([path, values]) => `\r\n[${path}]\r\n${values.map(([n, v]) => `${q(n)}=${typeOf(v) === 'REG_DWORD' && +v >= 0 ? `dword:${(+v).toString(16).padStart(8, '0')}` : q(edit(v))}\r\n`).join('')}`).join('')}`;
}
const unq = (s) => s.replace(/\\(["\\])/g, '$1');
/** Reads a .reg file: a list of { path, name, text }, where text is null for a value to delete. Null when it is not one. */
export function readReg(file) {
  const [head, ...rows] = file.replace(/^\ufeff/, '').split(/\r?\n/); if (!/^(Windows Registry Editor Version 5\.00|REGEDIT4)\s*$/.test(head)) return null;
  const out = []; let path = '';
  for (const row of rows) {
    const key = /^\[([^-].*)\]\s*$/.exec(row), m = /^"((?:[^"\\]|\\.)*)"\s*=\s*(?:dword:([0-9a-f]{1,8})|"((?:[^"\\]|\\.)*)"|(-))\s*$/i.exec(row);
    if (key) path = key[1]; else if (m && path) out.push({ path, name: unq(m[1]), text: m[4] ? null : m[2] ? String(parseInt(m[2], 16)) : unq(m[3]) });
  }
  return out;
}
/** What of it this Windows can take: [name, value] pairs, and how many lines it cannot. `keys` is what filed() gave. */
export function sortReg(items, keys, settings) {
  const good = []; let left = 0; const at = new Map([...keys].map(([p, names]) => [p.toLowerCase(), names]));
  for (const { path, name, text } of items) {
    if (!at.get(path.toLowerCase())?.includes(name)) { left++; continue; }
    try { const v = text === null ? settings.default(name) : parse(text, settings.get(name)); if (settings.accepts(name, v)) good.push([name, v]); else left++; } catch { left++; }
  }
  return { good, left };
}
