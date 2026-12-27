// Validated user settings. A bad value for one setting falls back to that
// setting's default without losing the others.
import { PAPERS, isStroke } from './ink.js';
import { USUAL, isLevels, isSites } from './web-zones.js';
import { LOOK, isLook } from './web-look.js';
import { isRegion } from './region.js';
import { POWER_SCHEMES, WAITS } from './power.js';
import { PAGE, isPage } from './paper.js';
import { HOME, normalizeUrl } from './web-address.js';
import { MAX_VISITS, MAX_FAVORITES, isVisit, isFavorite } from './web-log.js';
import { Emitter } from './util.js';
import { storage } from './storage.js';
import { isTask } from './schedule.js';
import { isAlarm, MAX_ALARMS, RINGS, SONGS } from './alarm.js';
import { isContacts } from './contacts.js';
import { isMemory } from './bbs.js';
import { isChars } from './eudc.js';
import { isTheme } from './themes.js';

const KEY = 'settings';
const num = (lo, hi) => (v) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const bool = (v) => typeof v === 'boolean';
const between = (a, b) => (v) => Number.isFinite(v) && v >= a && v <= b;
const oneOf = (...list) => (v) => list.includes(v);
const ids = (v) => Array.isArray(v) && v.length <= 60 && v.every((s) => typeof s === 'string' && s.length < 30);
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Events that play the sound of another event. */
const isMap = (v) => record(v) && Object.keys(v).length < 40 && Object.values(v).every((x) => typeof x === 'string' && x.length <= 30);
/** How WordPad shows one kind of document. */
const wordLook = (v) => record(v) && ['none', 'window', 'ruler'].includes(v.wrap) && ['tools', 'format', 'ruler', 'status'].every((k) => bool(v[k]));
/** Which buttons a toolbar has, and how they look. */
const buttons = (v) => record(v) && Array.isArray(v.items) && v.items.length <= 40 && v.items.every((x) => typeof x === 'string' && x.length <= 20) && ['all', 'selective', 'none'].includes(v.text) && ['small', 'large'].includes(v.size);
const SCHEMA = {
  volume: [0.6, num(0, 1)],
  muted: [false, bool],
  balance: [0, num(-1, 1)],
  mixerHidden: [[], (v) => Array.isArray(v) && v.length <= 3 && v.every((id) => ['events', 'music', 'games'].includes(id))],
  mixer: [{}, (v) => record(v) && Object.values(v).every((l) => record(l) && num(0, 1)(l.v) && num(-1, 1)(l.b) && bool(l.m))],
  soundMap: [{}, isMap],
  soundSchemes: [{}, (v) => record(v) && Object.keys(v).length <= 12 && Object.entries(v).every(([k, x]) => k.length <= 40 && record(x) && Array.isArray(x.silent) && x.silent.length < 40 && x.silent.every((s) => typeof s === 'string') && isMap(x.map))],
  trayVolume: [true, bool],
  silentSounds: [[], (v) => Array.isArray(v) && v.length < 40 && v.every((s) => typeof s === 'string')],
  guestAccount: [false, bool],
  envVars: [{}, (v) => record(v) && Object.keys(v).length <= 30 && Object.entries(v).every(([k, x]) => /^[^\s=%"<>|&^]{1,40}$/.test(k) && k !== '__proto__' && typeof x === 'string' && x.length <= 500)],
  restoreOff: [false, bool],
  restoreMax: [6, (v) => Number.isInteger(v) && v >= 1 && v <= 6],
  iconShadow: [true, bool],
  computerName: ['HAMMAD-XP', (v) => typeof v === 'string' && /^(?!\d+$)[A-Z0-9-]{1,15}$/.test(v)],
  userPicture: ['person', (v) => typeof v === 'string' && v.length < 20],
  searchFriend: [true, bool],
  pointerScheme: ['xp', oneOf('xp', 'large', 'black')],
  pointerTrails: [false, bool],
  doubleClick: [500, (v) => Number.isInteger(v) && v >= 200 && v <= 900],
  swapButtons: [false, bool],
  clickLock: [false, bool],
  clickLockTime: [1100, (v) => Number.isInteger(v) && v >= 200 && v <= 2200],
  wheelLines: [3, (v) => Number.isInteger(v) && v >= 1 && v <= 100],
  wheelScreen: [false, bool],
  region: ['', isRegion],
  clock: ['', oneOf('', '12', '24')],
  weekStart: ['', oneOf('', '0', '1', '6')],
  powerScheme: ['home', (v) => v === 'custom' || POWER_SCHEMES.some((s) => s.id === v)],
  powerMonitor: [20, oneOf(...WAITS)],
  powerStandby: [0, oneOf(...WAITS)],
  confirmDelete: [true, bool],
  binBypass: [false, bool],
  powerTray: [false, bool],
  daylight: [true, bool],
  timeZone: ['', (v) => { if (v === '') return true; try { return typeof v === 'string' && !!new Intl.DateTimeFormat('en', { timeZone: v }); } catch { return false; } }],
  quickLaunch: [true, bool],
  lockTaskbar: [true, bool],
  taskbarRows: [1, oneOf(1, 2, 3)],
  desktopIcons: [true, bool],
  deskComputer: [true, bool],
  deskDocuments: [false, bool],
  deskNetwork: [false, bool],
  menuEffect: ['fade', oneOf('fade', 'scroll', 'none')],
  menuShadow: [true, bool],
  dragFull: [true, bool],
  hideUnderlines: [true, bool],
  quickItems: [['browser', 'media'], ids],
  miniPlayer: [true, bool],
  mediaSkin: ['xp', oneOf('xp', 'silver', 'darkroom', 'meadow')],
  mediaView: ['', oneOf('', 'bars', 'scope', 'halation', 'ambience', 'none')],
  mediaOrder: [{ shuffle: false, repeat: false }, (v) => record(v) && bool(v.shuffle) && bool(v.repeat)],
  mediaVideo: [[100, 100, 100, 0], (v) => Array.isArray(v) && v.length === 4 && v.slice(0, 3).every(num(0, 200)) && num(-180, 180)(v[3])],
  mediaEq: [{ on: false, bands: Array(10).fill(0) }, (v) => record(v) && bool(v.on) && Array.isArray(v.bands) && v.bands.length === 10 && v.bands.every(num(-12, 12))],
  startPins: [['resume', 'projects', 'contact'], ids],
  removedApps: [[], ids],
  hiddenApps: [[], ids],
  startStyle: ['xp', oneOf('xp', 'classic')],
  startLarge: [true, bool],
  startCount: [5, (v) => Number.isInteger(v) && v >= 0 && v <= 9],
  startHover: [true, bool],
  startDocs: [true, bool],
  fileDialogView: ['list', oneOf('icons', 'list', 'details')],
  recentDocs: [[], (v) => Array.isArray(v) && v.length <= 15 && v.every((s) => typeof s === 'string')],
  savedThemes: [[], (v) => Array.isArray(v) && v.length <= 12 && v.every(isTheme)],
  calcView: ['standard', oneOf('standard', 'scientific')],
  calcGroup: [false, bool],
  marqueeText: ['Hammad Shahid', (v) => typeof v === 'string' && !!v.trim() && v.length <= 120],
  trayHide: [true, bool],
  trayRules: [{}, (v) => record(v) && Object.values(v).every((x) => ['show', 'hide'].includes(x))],
  autoHide: [false, bool],
  showClock: [true, bool],
  controlView: ['category', oneOf('category', 'classic')],
  theme: ['harbor', (v) => ['harbor', 'meadow', 'graphite', 'contrast'].includes(v) || /^classic(-[a-z]{4,9})?$/.test(v)],
  wallpaper: ['meadow', (v) => typeof v === 'string' && v.length < 40],
  slideShow: [{ on: false, every: 30, mix: false, folder: 'pictures' }, (v) => record(v) && bool(v.on) && bool(v.mix) && [1, 5, 10, 30, 60, 240, 1440].includes(v.every) && typeof v.folder === 'string' && v.folder.length < 60],
  dancer: [{ who: 'tripod', style: 'mix', size: 2, top: true }, (v) => record(v) && ['tripod', 'reel', 'timer'].includes(v.who) && ['mix', 'disco', 'robot', 'swing', 'shuffle'].includes(v.style) && [1, 2, 3].includes(v.size) && bool(v.top)],
  alarms: [[], (v) => Array.isArray(v) && v.length <= MAX_ALARMS && v.every(isAlarm)],
  timerRing: ['beep', (v) => Object.hasOwn(RINGS, v) || SONGS.some(([id]) => id === v)],
  colorQuality: ['32', oneOf('32', '16', '8')],
  wallpaperFit: ['fill', oneOf('fill', 'fit', 'center', 'tile')],
  desktopColor: ['#3a6ea8', (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)],
  screensaver: ['logo', oneOf('none', 'blank', 'logo', 'bokeh', 'stars', 'marquee', 'mystify', 'pictures', 'pipes', 'starfield', 'flowerbox', 'flying', 'text3d', 'beziers', 'bluescreen')],
  screensaverLock: [false, bool],
  saverOptions: [{}, (v) => record(v) && Object.values(v).every(record) && JSON.stringify(v).length < 3000],
  text3d: ['Windows XP', (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 20],
  text3dClock: [false, bool],
  screensaverWait: [10, num(1, 60)],
  iconPositions: [{}, (v) => record(v) && Object.values(v).every((p) => record(p) && Number.isFinite(p.x) && Number.isFinite(p.y))],
  autoArrange: [false, bool],
  alignToGrid: [true, bool],
  groupTaskbar: [true, bool],
  groupAt: [0, oneOf(0, 2, 3)],
  toolbars: [[], (v) => Array.isArray(v) && v.length <= 6 && v.every((x) => typeof x === 'string' && x.length <= 80)],
  updateChecked: [0, (v) => Number.isInteger(v) && v >= 0],
  autoUpdate: ['ask', oneOf('ask', 'off')],
  crashKeys: [false, bool],
  addressBar: [false, bool],
  deskTools: [false, bool],
  deskShared: [false, bool],
  deskMotion: [true, bool],
  deskPapers: [['same', 'same', 'same', 'same'], (v) => Array.isArray(v) && v.length === 4 && v.every((s) => typeof s === 'string' && s && s.length < 40)],
  winMotion: [true, bool],
  showVersion: [false, bool],
  balloonTips: [true, bool],
  menuDelay: [160, (v) => Number.isInteger(v) && v >= 0 && v <= 1000],
  hoverFocus: [false, bool],
  hoverRaise: [true, bool],
  hoverDelay: [300, (v) => Number.isInteger(v) && v >= 0 && v <= 2000],
  shortcutPrefix: [true, bool],
  shortcutMark: ['arrow', oneOf('arrow', 'light', 'none')],
  thumbSize: [96, (v) => Number.isInteger(v) && v >= 48 && v <= 200],
  altTabPreview: [false, bool],
  hiddenApplets: [[], ids],
  resizePictures: [{ size: 'small', w: 1200, h: 1024, smaller: true, replace: false }, (v) => record(v) && ['small', 'medium', 'large', 'handheld', 'custom'].includes(v.size) && [v.w, v.h].every((n) => Number.isInteger(n) && n >= 1 && n <= 4000) && bool(v.smaller) && bool(v.replace)],
  rememberViews: [true, bool],
  folderViews: [{}, (v) => record(v) && Object.keys(v).length <= 80 && Object.values(v).every((x) => record(x) && (x.view === undefined || ['filmstrip', 'thumbnails', 'tiles', 'icons', 'list', 'details'].includes(x.view)) && (x.sort === undefined || (['name', 'size', 'kind', 'modified', 'created', 'attrs'].includes(x.sort) && [1, -1].includes(x.dir))))],
  explorerView: ['tiles', oneOf('thumbnails', 'tiles', 'icons', 'list', 'details')],
  picturesView: ['', oneOf('', 'filmstrip', 'thumbnails', 'tiles', 'icons', 'list', 'details')],
  showHidden: [false, bool],
  services: [{}, (v) => record(v) && Object.entries(v).length <= 20 && Object.values(v).every((s) => s === 'manual' || s === 'disabled')],
  loadStartup: [true, bool],
  startupOff: [[], (v) => Array.isArray(v) && v.length <= 40 && v.every((s) => typeof s === 'string' && s.length < 80)],
  safeBoot: [false, bool],
  noGuiBoot: [false, bool],
  taskHide: [false, bool],
  taskView: [{ cols: ['pid', 'user', 'size'], look: 'details', speed: 1000, top: false, use: true, sort: '', down: false }, (v) => record(v) && Array.isArray(v.cols) && v.cols.every(oneOf('pid', 'user', 'open', 'state', 'place', 'size')) && new Set(v.cols).size === v.cols.length && oneOf('details', 'small', 'large')(v.look) && oneOf(0, 500, 1000, 4000)(v.speed) && ['top', 'use', 'down'].every((k) => bool(v[k])) && oneOf('', 'name', 'pid', 'user', 'open', 'state', 'place', 'size')(v.sort)],
  classicLogon: [false, bool],
  customColors: [Array(16).fill('#ffffff'), (v) => Array.isArray(v) && v.length === 16 && v.every((c) => /^#[0-9a-f]{6}$/.test(c))],
  paintView: [{ tools: true, colors: true, status: true }, (v) => record(v) && ['tools', 'colors', 'status'].every((k) => bool(v[k]))],
  msgName: ['', (v) => typeof v === 'string' && v.length <= 40],
  msgStatus: ['online', oneOf('online', 'busy', 'away', 'offline')],
  perfCounters: [['frames', 'pause', 'elements'], ids],
  fileTypes: [{}, (v) => record(v) && Object.entries(v).length <= 60 && Object.entries(v).every(([k, a]) => /^[a-z0-9]{1,12}$/.test(k) && typeof a === 'string')],
  restoreFolders: [false, bool],
  hibernation: [true, bool],
  singleClick: [false, bool],
  linkLines: ['hover', oneOf('hover', 'always')],
  newWindow: [false, bool],
  pathInTitle: [false, bool],
  pathInAddress: [true, bool],
  hideExt: [false, bool],
  infoTips: [true, bool],
  fontsView: ['icons', oneOf('icons', 'list', 'details', 'similar')],
  explorerPane: [true, bool],
  webHome: [HOME, (v) => normalizeUrl(v) === v],
  webHistory: [[], (v) => Array.isArray(v) && v.length <= MAX_VISITS && v.every(isVisit)],
  webFavorites: [[], (v) => Array.isArray(v) && v.length <= MAX_FAVORITES && v.every(isFavorite)],
  webDays: [20, (v) => Number.isInteger(v) && v >= 0 && v <= 99],
  webBar: ['', oneOf('', 'favorites', 'history', 'search')],
  webTools: [true, bool],
  webButtons: [{ items: ['back', 'forward', 'stop', 'refresh', 'home', '|', 'search', 'favorites', 'history', '|', 'mail', 'print'], text: 'selective', size: 'large' }, buttons],
  explorerButtons: [{ items: ['back', 'forward', 'up', '|', 'search', 'folders', '|', 'views'], text: 'selective', size: 'large' }, buttons],
  webAddress: [true, bool],
  webLinks: [false, bool],
  webStatus: [true, bool],
  webNote: [true, bool],
  webGo: [true, bool],
  webSites: [{ trusted: [], restricted: [] }, isSites],
  webLevels: [{ ...USUAL }, isLevels],
  webPopups: [false, bool],
  webComplete: [true, bool],
  wordUnit: ['in', oneOf('in', 'cm', 'pt', 'pi')],
  wordText: [{ wrap: 'window', tools: true, format: false, ruler: false, status: true }, wordLook],
  wordRich: [{ wrap: 'window', tools: true, format: true, ruler: true, status: true }, wordLook],
  webEditor: ['notepad', oneOf('notepad', 'wordpad')],
  webText: ['medium', oneOf('largest', 'larger', 'medium', 'smaller', 'smallest')],
  webLook: [{ ...LOOK }, isLook],
  webClick: [true, bool],
  explorerGroups: [false, bool],
  explorerColumns: [['size', 'kind', 'modified'], (v) => Array.isArray(v) && v.length <= 5 && new Set(v).size === v.length && v.every(oneOf('size', 'kind', 'modified', 'created', 'attrs'))],
  explorerToolbar: [true, bool],
  explorerAddress: [true, bool],
  explorerStatus: [true, bool],
  explorerFolders: [false, bool],
  explorerBar: ['', oneOf('', 'favorites', 'history')],
  notepadWrap: [true, bool],
  notepadFont: [{ family: 'Lucida Console', points: 10, bold: false, italic: false }, (v) => record(v) && typeof v.family === 'string' && v.family.length > 0 && v.family.length <= 60 && !/["\\;{}<]/.test(v.family) && Number.isFinite(v.points) && v.points >= 6 && v.points <= 72 && typeof v.bold === 'boolean' && typeof v.italic === 'boolean'],
  pageSetup: [PAGE, isPage],
  visits: [0, num(0, 1e9)],
  minesBest: [{}, record],
  minesLevel: ['beginner', oneOf('beginner', 'intermediate', 'expert', 'custom')],
  minesCustom: [{ w: 9, h: 9, mines: 10 }, (v) => record(v) && [[v.w, 9, 30], [v.h, 9, 24], [v.mines, 10, 667]].every(([n, a, b]) => Number.isInteger(n) && n >= a && n <= b) && v.mines <= (v.w - 1) * (v.h - 1)],
  minesColor: [true, bool],
  minesSound: [true, bool],
  minesMarks: [true, bool],
  reversiLevel: ['intermediate', oneOf('beginner', 'intermediate', 'expert')],
  reversiHints: [true, bool],
  powerCalc: [{ vars: {}, fns: [], degrees: false, hidden: [] }, (v) => record(v) && record(v.vars) && Object.keys(v.vars).length <= 200 && Object.values(v.vars).every(Number.isFinite) && [v.fns, v.hidden].every((a) => Array.isArray(a) && a.length <= 200 && a.every((f) => typeof f === 'string' && f.length <= 450)) && bool(v.degrees)],
  inkBoard: [0, (v) => Number.isInteger(v) && v >= 0 && v <= 11],
  journal: [{ pen: { c: '#14399a', w: 2 }, marker: { c: '#fff34d', w: 20 }, eraser: { r: 12, whole: false }, paper: 'college', zoom: 'width' }, (v) => record(v) && [v.pen, v.marker].every((k) => record(k) && /^#[0-9a-f]{6}$/.test(k.c) && k.w >= 0.5 && k.w <= 40) && record(v.eraser) && v.eraser.r >= 2 && v.eraser.r <= 40 && bool(v.eraser.whole) && Object.hasOwn(PAPERS, v.paper) && (v.zoom === 'width' || [50, 75, 100, 150, 200].includes(v.zoom))],
  sticky: [{ notes: [{ s: [], t: '', d: 0 }], at: 0, ink: '#14399a', top: false }, (v) => record(v) && Array.isArray(v.notes) && v.notes.length >= 1 && v.notes.length <= 30 && v.notes.every((n) => record(n) && Array.isArray(n.s) && n.s.length <= 200 && n.s.every(isStroke) && typeof n.t === 'string' && n.t.length <= 1000 && Number.isFinite(n.d)) && Number.isInteger(v.at) && v.at >= 0 && v.at < v.notes.length && /^#[0-9a-f]{6}$/.test(v.ink) && bool(v.top)],
  inkBest: [{}, (v) => record(v) && Object.entries(v).every(([k, n]) => /^\d{1,2}$/.test(k) && Number.isInteger(n) && n >= 0 && n < 1e6)],
  inkSound: [true, bool],
  swatchMode: ['classic', oneOf('classic', 'timed')],
  swatchBest: [{}, (v) => record(v) && Object.entries(v).every(([k, n]) => ['classic', 'timed'].includes(k) && Number.isInteger(n) && n >= 0 && n < 1e9)],
  swatchSound: [true, bool],
  remote: [{ size: 1, sound: 'here' }, (v) => record(v) && [0, 1, 2, 3].includes(v.size) && ['here', 'none'].includes(v.sound)],
  leakRoom: [0, (v) => Number.isInteger(v) && v >= 0 && v <= 9],
  leakBest: [{}, (v) => record(v) && Object.entries(v).every(([k, n]) => /^\d$/.test(k) && Number.isInteger(n) && n >= 0 && n < 1e6)],
  leakSound: [true, bool],
  helpFavorites: [[], ids],
  helpHistory: [[], ids],
  mailRead: [false, bool],
  mailInbox: [true, bool],
  mailPreview: [true, bool],
  mailFolders: [true, bool],
  mailContacts: [true, bool],
  contacts: [[], isContacts],
  contactTree: [true, bool],
  mailBoxes: [[], (v) => Array.isArray(v) && v.length <= 30 && v.every((b) => record(b) && /^f[a-z0-9]+$/.test(b.id) && typeof b.name === 'string' && !!b.name.trim() && b.name.length <= 40)],
  mailFlag: [false, bool],
  mailBeside: [false, bool],
  mailHead: [true, bool],
  mailTools: [true, bool],
  mailStatus: [true, bool],
  mailReadOn: [true, bool],
  mailReadAfter: [5, (v) => Number.isInteger(v) && v >= 0 && v <= 60],
  mailQuote: [true, bool],
  mailSpell: [true, bool],
  mailSigOn: [false, bool],
  mailSigReplies: [false, bool],
  mailSig: ['', (v) => typeof v === 'string' && v.length <= 400],
  mailItems: [[], (v) => Array.isArray(v) && v.length <= 50 && v.every((m) => record(m) && typeof m.id === 'string' && (['outbox', 'sent', 'drafts', 'trash'].includes(m.folder) || /^f[a-z0-9]+$/.test(m.folder)) && typeof m.subject === 'string' && m.subject.length <= 150 && typeof m.body === 'string' && m.body.length <= 1500 && [m.to, m.cc].every((x) => x === undefined || (typeof x === 'string' && x.length <= 1000)) && Number.isFinite(m.at))],
  printers: [{ text: '', def: 'web' }, (v) => record(v) && typeof v.text === 'string' && v.text.length <= 40 && (v.def === 'web' || (v.def === 'text' && !!v.text))],
  taskNotify: [false, bool],
  backup: [{ wizard: true, replace: 'never', last: 0, job: null }, (v) => record(v) && bool(v.wizard) && ['never', 'older', 'always'].includes(v.replace) && Number.isFinite(v.last) && (v.job === null || (record(v.job) && Array.isArray(v.job.ids) && v.job.ids.length <= 500 && v.job.ids.every((x) => typeof x === 'string') && bool(v.job.state) && ['normal', 'copy', 'incremental', 'differential', 'daily'].includes(v.job.type)))],
  bbs: [{ calls: 0, name: '', posts: [], best: null }, isMemory],
  taskSeen: [0, (v) => Number.isFinite(v) && v >= 0],
  tasks: [[], (v) => Array.isArray(v) && v.length <= 20 && v.every(isTask)],
  fontSize: ['normal', oneOf('normal', 'large', 'xlarge')],
  calm: [false, bool],
  narratorVoice: ['', (v) => typeof v === 'string' && v.length <= 200],
  narratorRate: [1, between(0.5, 2)],
  narratorPitch: [1, between(0.5, 1.5)],
  narratorVolume: [1, between(0, 1)],
  narratorEvents: [true, bool],
  narratorKeys: [true, bool],
  autoTools: [[], (v) => Array.isArray(v) && v.length <= 3 && new Set(v).size === v.length && v.every(oneOf('magnifier', 'narrator', 'osk'))],
  osk: [{ enhanced: true, block: false, mode: 'click', wait: 1000, scanKey: 'Space', click: false, top: true, size: 'normal' }, (v) => record(v) && [v.enhanced, v.block, v.click, v.top].every(bool) && ['click', 'hover', 'scan'].includes(v.mode) && num(300, 5000)(v.wait) && ['Space', 'Enter', 'F12'].includes(v.scanKey) && ['small', 'normal', 'large'].includes(v.size)],
  eudc: [{}, isChars],
  compat: [{}, (v) => record(v) && Object.values(v).every((o) => record(o) && Object.entries(o).every(([k, b]) => ['colors', 'small'].includes(k) && b === true))],
  charmapAdvanced: [true, bool],
  magLevel: [2, oneOf(1, 2, 3, 4, 5, 6, 7, 8, 9)],
  magHeight: [150, (v) => Number.isInteger(v) && v >= 60 && v <= 4000],
  magMouse: [true, bool],
  magFocus: [true, bool],
  magText: [true, bool],
  magInvert: [false, bool],
  toggleKeys: [false, bool],
  stickyKeys: [false, bool],
  stickyHotkey: [true, bool],
  stickyLock: [true, bool],
  stickyTwo: [true, bool],
  stickySound: [true, bool],
  stickyTray: [true, bool],
  filterKeys: [false, bool],
  filterHotkey: [true, bool],
  filterWait: [500, oneOf(300, 500, 700, 1000, 1500, 2000)],
  mouseKeys: [false, bool],
  mouseKeysHotkey: [true, bool],
  mouseKeysNum: [true, bool],
  mouseKeysCtrl: [true, bool],
  mouseKeysTray: [true, bool],
  mouseKeysSpeed: [5, oneOf(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)],
  mouseKeysAccel: [2, oneOf(1, 2, 3)],
  magBand: [false, bool],
  magBandLevel: [2, oneOf(2, 3, 4)],
  soundSentry: [false, bool],
  checkersLevel: ['intermediate', oneOf('beginner', 'intermediate', 'expert')],
  checkersHints: [true, bool],
  backgammonLevel: ['intermediate', oneOf('beginner', 'intermediate', 'expert')],
  backgammonHints: [true, bool],
  solitaireDraw: [1, oneOf(1, 3)],
  solitaireOptions: [{ scoring: 'standard', timed: true, status: true, outline: false, keep: false }, (v) => record(v) && oneOf('standard', 'vegas', 'none')(v.scoring) && ['timed', 'status', 'outline', 'keep'].every((k) => bool(v[k]))],
  solitaireBank: [0, (v) => Number.isSafeInteger(v)],
  cardBack: ['aperture', (v) => typeof v === 'string' && /^[a-z]{1,12}$/.test(v)],
  freecellOptions: [{ messages: true, quick: false, cell: true }, (v) => record(v) && ['messages', 'quick', 'cell'].every((k) => bool(v[k]))],
  spiderSuits: [1, oneOf(1, 2, 4)],
  spiderOptions: [{ deal: true, suit: true, autoSave: false, autoOpen: false, askSave: true, askOpen: true }, (v) => record(v) && ['deal', 'suit', 'autoSave', 'autoOpen', 'askSave', 'askOpen'].every((k) => bool(v[k]))],
  spiderSaved: ['', (v) => typeof v === 'string' && v.length <= 4000],
  heartsOptions: [{ names: ['Lens', 'Lease', 'Level'], speed: 'normal' }, (v) => record(v) && Array.isArray(v.names) && v.names.length === 3 && v.names.every((n) => typeof n === 'string' && n.trim() && n.length <= 14) && oneOf('slow', 'normal', 'fast')(v.speed)],
  cardStats: [{}, (v) => record(v) && Object.values(v).every((s) => record(s) && Number.isSafeInteger(s.played) && Number.isSafeInteger(s.won))],
  pinballKeys: [{}, (v) => record(v) && Object.values(v).every((k) => typeof k === 'string' && k.length < 32)],
  pinballScores: [[], (v) => Array.isArray(v) && v.length <= 10 && v.every((s) => record(s) && typeof s.name === 'string' && Number.isSafeInteger(s.score) && s.score >= 0)],
  orbitScores: [[], (v) => Array.isArray(v) && v.length <= 10 && v.every((s) => record(s) && typeof s.name === 'string' && Number.isSafeInteger(s.score) && s.score >= 0)],
  pinballSound: [true, bool],
  recentApps: [[], (v) => Array.isArray(v) && v.every((s) => typeof s === 'string')],
};

class Settings extends Emitter {
  #data = {};
  constructor() {
    super();
    this.#load();
    storage.watch(KEY, () => {
      const before = this.#data;
      this.#load();
      for (const k of Object.keys(SCHEMA)) if (JSON.stringify(before[k]) !== JSON.stringify(this.#data[k])) this.emit(k, this.#data[k]);
    });
  }
  #load() {
    const saved = storage.read(KEY, {}, record);
    this.#data = {};
    for (const [k, [def, ok]] of Object.entries(SCHEMA)) this.#data[k] = Object.hasOwn(saved, k) && ok(saved[k]) ? saved[k] : structuredClone(def);
  }
  get(key) {
    if (!Object.hasOwn(SCHEMA, key)) throw new Error(`Unknown setting: ${key}`);
    return structuredClone(this.#data[key]);
  }
  set(key, value) {
    if (!Object.hasOwn(SCHEMA, key)) throw new Error(`Unknown setting: ${key}`);
    if (!SCHEMA[key][1](value)) return false;
    this.#data[key] = structuredClone(value);
    storage.write(KEY, this.#data);
    this.emit(key, this.get(key));
    return true;
  }
  keys() { return Object.keys(SCHEMA); }
  /** Whether set would take the value. */
  accepts(key, value) { return Object.hasOwn(SCHEMA, key) && !!SCHEMA[key][1](value); }
  default(key) { return structuredClone(SCHEMA[key][0]); }
}

export const settings = new Settings();
