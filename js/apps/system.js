// Run, Search, Help, Task Manager and Display Properties.
import { barred } from '../core/policy.js';
import { register, launch, allApps, getApp } from '../core/registry.js';
import { h, pickFiles, readAsDataURL } from '../core/util.js';
import { icon } from '../core/icons.js';
import { tabs } from '../core/tabs.js';
import { settings } from '../core/settings.js';
import { ROOT } from '../core/vfs.js';
import { WALLPAPERS } from '../shell/wallpaper.js';
import { THEMES, THEME_KEYS, matching } from '../core/themes.js';
import { FONT_SIZES, CLASSIC, paintTheme } from '../shell/access.js';
import { SAVERS, runSaver } from '../shell/screensaver.js';
import { OPTIONS, setupSaver } from '../shell/saver-options.js';

const ALIASES = { sigverif: 'sigverif', 'sigverif.exe': 'sigverif', iexpress: 'iexpress', 'iexpress.exe': 'iexpress', shrpubw: 'shrpubw', 'shrpubw.exe': 'shrpubw', netsetup: 'netsetup', 'netsetup.cpl': 'netsetup', workgroup: 'workgroup', works: 'works', msworks: 'works', 'msworks.exe': 'works', wksss: 'works', 'wksss.exe': 'works', excel: 'works', 'excel.exe': 'works', 'joy.cpl': 'joy', joy: 'joy', 'hdwwiz.cpl': 'hdwwiz', hdwwiz: 'hdwwiz', 'hdwwiz.exe': 'hdwwiz', fpxpress: 'frontpage', 'fpxpress.exe': 'frontpage', frontpage: 'frontpage', drwtsn32: 'drwatson', 'drwtsn32.exe': 'drwatson', drwatson: 'drwatson', edit: 'edit', 'edit.com': 'edit', syncapp: 'briefcase', 'syncapp.exe': 'briefcase', whiteboard: 'whiteboard', wb32: 'whiteboard', analog: 'analog', mstsc: 'remote', 'mstsc.exe': 'remote', wiaacmgr: 'camera', 'wiaacmgr.exe': 'camera', accwiz: 'accwiz', 'accwiz.exe': 'accwiz', gpedit: 'gpedit', 'gpedit.msc': 'gpedit', alarm: 'alarm', cdlabel: 'cdlabel', dancer: 'dancer', wpchanger: 'wpchanger', 'journal.exe': 'journal', stikynot: 'stickynotes', 'stikynot.exe': 'stickynotes', 'powercalc.exe': 'powercalc', tweakui: 'tweakui', 'tweakui.exe': 'tweakui', msvdm: 'deskman', 'msvdm.exe': 'deskman', 'msconfig.exe': 'msconfig', 'explorer.exe': 'explorer', 'services.msc': 'services', perfmon: 'perfmon', 'perfmon.exe': 'perfmon', 'perfmon.msc': 'perfmon', 'eventvwr.exe': 'eventvwr', 'eventvwr.msc': 'eventvwr', 'devmgmt.msc': 'devmgr', 'compmgmt.msc': 'compmgmt', 'mmc.exe': 'compmgmt', mmc: 'compmgmt', 'regedit.exe': 'regedit', regedt32: 'regedit', 'regedt32.exe': 'regedit', hypertrm: 'hyperterm', 'hypertrm.exe': 'hyperterm', 'ncpa.cpl': 'netconn', ncpa: 'netconn', wuauclt: 'wupdate', wupdmgr: 'wupdate', 'wupdmgr.exe': 'wupdate', 'eudcedit.exe': 'eudcedit', 'clipbrd.exe': 'clipbrd', ntbackup: 'backup', 'ntbackup.exe': 'backup', migwiz: 'transfer', 'migwiz.exe': 'transfer', 'wscui.cpl': 'security', 'notepad.exe': 'notepad', 'cmd.exe': 'cmd', command: 'cmd', prompt: 'cmd', calc: 'calculator', 'calc.exe': 'calculator', winmine: 'mines', minesweeper: 'mines', sol: 'solitaire', 'write.exe': 'wordpad', write: 'wordpad', 'wordpad.exe': 'wordpad', 'charmap.exe': 'charmap', 'appwiz.cpl': 'programs', 'rstrui.exe': 'restore', rstrui: 'restore', sndvol32: 'volume', 'sndvol32.exe': 'volume', defrag: 'defrag', 'dfrg.msc': 'defrag', cleanmgr: 'cleanup', 'cleanmgr.exe': 'cleanup', msinfo32: 'msinfo', 'dxdiag.exe': 'dxdiag', 'msinfo32.exe': 'msinfo', 'winver.exe': 'winver', 'sndrec32.exe': 'recorder', sndrec32: 'recorder', 'mshearts.exe': 'hearts', mshearts: 'hearts', 'osk.exe': 'osk', 'narrator.exe': 'narrator', 'utilman.exe': 'utilman', 'inetcpl.cpl': 'inetopt', 'iexplore.exe': 'browser', magnify: 'magnifier', 'magnify.exe': 'magnifier', 'freecell.exe': 'freecell', 'spider.exe': 'spider', mspaint: 'paint', taskmgr: 'taskmgr', 'desk.cpl': 'display', 'control.exe': 'control', 'mmsys.cpl': 'sounds', 'sapi.cpl': 'speech', 'main.cpl': 'mouse', 'nusrmgr.cpl': 'users', 'timedate.cpl': 'datetime', 'sysdm.cpl': 'system', explorer: 'explorer', iexplore: 'browser', wmplayer: 'media', cv: 'resume' };

/** Works out what a typed command means: { app }, { url }, { node }, or null. */
export function findTarget(os, raw) {
  const text = raw.trim().replace(/^"(.*)"$/, '$1');
  if (!text) return null;
  const key = text.toLowerCase(); if (/^(\\\\|\/\/)[^\\/]/.test(text)) return { app: getApp('netshare'), args: { unc: text } };
  const pane = { 'diskmgmt.msc': 'disks', 'lusrmgr.msc': 'users', 'fsmgmt.msc': 'shares' }[key]; if (pane) return { app: getApp('compmgmt'), args: { show: pane } };
  const app = getApp(ALIASES[key]) || getApp(key) || allApps().find((a) => a.name.toLowerCase() === key || a.name.toLowerCase().replace(/\s/g, '') === key.replace(/\s|\.exe$/g, ''));
  if (app) return { app };
  if (/^(https?:\/\/|www\.)\S+$/i.test(text) || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|nyc|build|codes|dev|io)(\/\S*)?$/i.test(text)) return { url: text };
  const node = os.vfs.resolve(text, ROOT) || os.vfs.resolve(text, 'documents') || os.vfs.resolve(text, 'desktop');
  return node ? { node } : null;
}
export function runCommand(os, raw) {
  const t = findTarget(os, raw);
  if (!t) return false;
  if (t.app) launch(t.app.id, t.args || {}); else if (t.url) launch('browser', { url: t.url }); else os.files.open(t.node);
  return true;
}

register({
  id: 'run', name: 'Run', icon: 'run', category: null, width: 380, height: 0, resizable: false, single: true,
  open(win, args, os) {
    const past = () => settings.get('runHistory'), input = h('input', { class: 'field', type: 'text', id: `run-${win.id}`, autocomplete: 'off', spellcheck: false, maxLength: 300, 'data-autofocus': '', value: past()[0] || '' });
    const ok = h('button', { type: 'submit', class: 'btn', disabled: !input.value }, 'OK');
    const put = (v) => { input.value = v; ok.disabled = !v.trim(); input.focus(); input.select(); };
    const drop = h('button', { type: 'button', class: 'addr-drop', tabIndex: -1, 'aria-label': 'Commands you used', 'aria-haspopup': 'menu', onclick: () => os.menu(past().length ? past().map((v) => ({ label: v.replace(/&/g, '&&'), action: () => put(v) })) : [{ label: '(Empty)', disabled: true, action() {} }], { anchor: input, side: 'below' }, { label: 'Commands you used' }) });
    input.addEventListener('focus', () => input.select(), { once: true });
    input.addEventListener('keydown', (e) => { // the arrows go through the list, as in any box with a list
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); if (e.altKey) { drop.click(); return; }
      const l = past(), to = l[l.indexOf(input.value) + (e.key === 'ArrowDown' ? 1 : -1)]; if (to) put(to);
    });
    input.addEventListener('input', () => { ok.disabled = !input.value.trim(); });
    const submit = (e) => {
      e.preventDefault();
      const v = input.value;
      if (!v.trim()) return;
      if (runCommand(os, v)) { const t = v.trim(); settings.set('runHistory', [t, ...past().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 26)); win.close(); }
      else os.dialogs.error(`Windows cannot find "${v.trim()}". Make sure you typed the name correctly, and then try again.`, v.trim().slice(0, 40), win).then(() => input.select());
    };
    win.body.append(h('form', { class: 'run-form', onsubmit: submit }, h('div', { class: 'run-main' }, icon('run', 32), h('p', null, 'Type the name of a program, folder, document or project site, and Windows will open it.')),
      h('div', { class: 'run-row' }, h('label', { for: input.id }, 'Open:'), h('div', { class: 'addr-box' }, input, drop)),
      h('div', { class: 'button-row' }, ok, h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'Cancel'), h('button', { type: 'button', class: 'btn', onclick: async () => { const r = await os.dialogs.file({ mode: 'open', title: 'Browse', owner: win }); if (r) put(os.vfs.path(r.node.id)); } }, 'Browse...'))));
    win.keys({ Escape: () => { win.close(); } });
    // it opens just above the Start button, once it has its size
    queueMicrotask(() => { if (!win.closed && !os.wm.compact) win.setRect({ x: 8, y: Math.max(0, os.wm.area().h - win.rect.h - 8) }); });
  },
});

const COLORS = [['harbor', 'Default (blue)'], ['meadow', 'Olive Green'], ['graphite', 'Silver']];
// Windows and buttons: each style, and its color schemes. The first scheme is the one a style starts with.
const STYLES = [['xp', 'Windows XP style', COLORS], ['royale', 'Media Center style', [['royale', 'Energy Blue'], ['noir', 'Noir']]], ['zune', 'Zune style', [['zune', 'Zune']]], ['classic', 'Windows Classic style', CLASSIC]];
register({
  id: 'display', name: 'Display Properties', icon: 'display', category: 'System', width: 440, height: 520, minWidth: 320, minHeight: 440, resizable: false, sheet: true, single: true, keywords: 'wallpaper theme colors screensaver background settings reset',
  open(win, args, os) {
    const KEYS = [...THEME_KEYS, 'fontSize', 'deskComputer', 'deskDocuments', 'deskNetwork', 'menuEffect', 'menuShadow', 'dragFull', 'hideUnderlines', 'screensaverWait', 'screensaverLock', 'colorQuality'];
    const draft = Object.fromEntries(KEYS.map((k) => [k, settings.get(k)]));
    let picture = os.wallpaper.customData();
    let newPicture = false;
    const apply = h('button', { type: 'button', class: 'btn', disabled: true, onclick: () => commit() }, 'Apply');
    const changed = () => { apply.disabled = !newPicture && KEYS.every((k) => draft[k] === settings.get(k)); };
    const set = (k, v) => { draft[k] = v; changed(); };
    function commit() {
      if (barred('noWallpaper')) { newPicture = false; draft.wallpaper = settings.get('wallpaper'); draft.wallpaperFit = settings.get('wallpaperFit'); draft.desktopColor = settings.get('desktopColor'); }
      if (newPicture && picture) { os.wallpaper.commitCustom(picture); newPicture = false; }
      for (const k of KEYS) if (draft[k] !== settings.get(k)) settings.set(k, draft[k]);
      changed();
    }
    const select = (id, options, k, label, num) => { const el = h('select', { class: 'field', id }, options.map(([v, t]) => h('option', { value: v, selected: v === draft[k] }, t))); el.addEventListener('change', () => { set(k, num ? Number(el.value) : el.value); }); return [h('label', { for: id }, label), el]; };
    const screen = () => { const inner = h('div', { class: 'mini-screen' }); return [h('div', { class: 'mini-monitor', 'aria-hidden': 'true' }, inner), inner]; };

    /** Two windows in the colors of the draft. The colors are read from the page while it wears them for a moment. */
    const lookSample = () => h('div', { class: 'look-sample', 'aria-hidden': 'true' }, ...['Inactive Window', 'Active Window'].map((t, i) => h('div', { class: `window look-win${i ? ' active' : ''}` }, h('div', { class: 'window-frame' }, h('div', { class: 'titlebar' }, h('span', { class: 'title-text' }, t), h('span', { class: 'title-btn title-close' }, h('span', { class: 'glyph glyph-close' }))), h('div', { class: 'window-body' }, i ? 'Window text' : '')))));
    const dress = (sample) => { paintTheme(sample, draft.theme); const root = document.documentElement; paintTheme(root, draft.theme); const cs = getComputedStyle(root); const vars = ['--t1', '--t2', '--t3', '--t4', '--t5', '--t-idle1', '--t-idle2', '--t-idle3', '--frame', '--frame-idle', '--panel', '--title-bg', '--title-idle-bg', '--radius-window', '--shadow-window', '--up', '--hc-bg', '--hc-fg', '--hc-link', '--hc-act', '--hc-actink', '--hc-idle', '--hc-idleink', '--hc-sel', '--hc-selink'].map((v) => [v, cs.getPropertyValue(v)]); paintTheme(root, settings.get('theme')); for (const [k, v] of vars) sample.style.setProperty(k, v); };
    const backdrop = (el) => { const src = draft.wallpaper === 'custom' ? (picture ? { thumb: `url("${picture}")` } : null) : os.wallpaper.source(draft.wallpaper); Object.assign(el.style, { backgroundColor: draft.desktopColor, backgroundImage: src ? src.thumb : 'none', backgroundSize: { fill: 'cover', fit: 'contain', center: '60%', tile: '34%' }[draft.wallpaperFit], backgroundRepeat: draft.wallpaperFit === 'tile' ? 'repeat' : 'no-repeat', backgroundPosition: 'center' }); };

    /** A box of choices over this window. They join the others, so Apply and Cancel still decide. */
    async function choices(title, text, rows, more = []) {
      const next = {}, tick = ([k, label]) => { const c = h('input', { type: 'checkbox', checked: draft[k], onchange: () => { next[k] = c.checked; } }); return h('label', { class: 'check-row' }, c, ` ${label}`); };
      const ok = await os.dialogs.confirm({ title, owner: win, icon: 'display', text, content: h('div', { class: 'tray-rules' }, rows(next).map((r) => (Array.isArray(r) ? tick(r) : r)), more), buttons: [{ label: 'OK', value: true }, { label: 'Cancel', value: false }] });
      if (ok && !win.closed) for (const [k, v] of Object.entries(next)) set(k, v);
    }
    const effects = () => choices('Effects', 'Choose how menus and windows behave.', (next) => {
      const fx = h('select', { class: 'field', id: `fx-${win.id}`, onchange: () => { next.menuEffect = fx.value; } }, [['fade', 'Fade effect'], ['scroll', 'Scroll effect'], ['none', 'None']].map(([v, t]) => h('option', { value: v, selected: v === draft.menuEffect }, t)));
      return [h('div', { class: 'saver-row' }, h('label', { for: fx.id }, 'Transition effect for menus:'), fx), ['menuShadow', 'Show shadows under menus'], ['dragFull', 'Show window contents while dragging'], ['hideUnderlines', 'Hide underlined letters for keyboard navigation until I press the Alt key']];
    });
    const customize = () => choices('Desktop Items', 'Choose the icons to show on the desktop.', () => [['deskDocuments', 'My Documents'], ['deskComputer', 'My Computer'], ['deskNetwork', 'My Network Places']],
      h('fieldset', null, h('legend', null, 'Desktop cleanup'), h('p', null, 'Move shortcuts you do not use into a folder.'), h('button', { type: 'button', class: 'btn', onclick: () => launch('unused') }, 'Clean Desktop Now')));

    let themeShown = null;
    function themesTab() {
      const all = () => [...THEMES, ...settings.get('savedThemes').map((t) => ({ ...t, saved: true }))], sample = lookSample(), bin = h('span', { class: 'theme-bin' }, icon('recycle', 32)); sample.classList.add('theme-sample'); sample.append(bin);
      const sel = h('select', { class: 'field', id: `tm-${win.id}` }), drop = h('button', { type: 'button', class: 'btn', onclick: () => { const at = matching(draft, all()); settings.set('savedThemes', settings.get('savedThemes').filter((t) => t.name !== at.name)); show(); } }, 'Delete');
      const show = () => { const now = matching(draft, all()); sel.replaceChildren(...(now ? [] : [h('option', { value: '' }, 'My Current Theme')]), ...all().map((t) => h('option', { value: t.name }, t.name))); sel.value = now?.name || ''; drop.disabled = !now?.saved; backdrop(sample); dress(sample); };
      sel.addEventListener('change', () => { const to = all().find((x) => x.name === sel.value); if (!to) return; Object.assign(draft, to.values, to.values.wallpaper === 'custom' && !picture ? { wallpaper: 'none' } : {}); t.forget(); changed(); show(); });
      const saveAs = async () => {
        const name = await os.dialogs.prompt({ title: 'Save Theme As', text: 'Theme name:', value: 'My Favorite Theme', owner: win, ok: 'Save', validate: (v) => (!v.trim() ? 'Type a name first.' : v.trim().length > 40 ? 'Use 40 characters or fewer.' : THEMES.some((t) => t.name.toLowerCase() === v.trim().toLowerCase()) || v.trim() === 'My Current Theme' ? 'Windows has a theme with that name. Choose another.' : settings.get('savedThemes').length > 11 && !settings.get('savedThemes').some((t) => t.name === v.trim()) ? 'Delete a saved theme first. There is room for 12.' : '') });
        if (!name || win.closed) return; settings.set('savedThemes', [...settings.get('savedThemes').filter((t) => t.name !== name.trim()), { name: name.trim(), values: Object.fromEntries(THEME_KEYS.map((k) => [k, draft[k]])) }]); show();
      };
      themeShown = show; show();
      return h('div', { class: 'display-tab' }, h('p', null, 'A theme is a background plus a color scheme, a screen saver and pointers that go together.'), h('label', { for: sel.id }, 'Theme:'), h('div', { class: 'theme-row' }, sel, h('button', { type: 'button', class: 'btn', onclick: saveAs }, 'Save As...'), drop), h('span', null, 'Sample:'), sample);
    }
    function desktopTab() {
      const [mon, inner] = screen();
      const paint = () => { backdrop(inner); };
      const list = h('div', { class: 'pick-list', role: 'listbox', 'aria-label': 'Background', tabIndex: 0 });
      const options = () => [...WALLPAPERS, ...(picture ? [{ id: 'custom', name: 'My picture' }] : [])];
      const draw = () => { list.replaceChildren(...options().map((w) => h('div', { role: 'option', class: 'pick', 'aria-selected': String(w.id === draft.wallpaper), onclick: () => pick(w.id) }, icon(w.id === 'none' ? 'file' : 'image', 16), w.name))); paint(); };
      const pick = (id) => { set('wallpaper', id); draw(); };
      list.addEventListener('keydown', (e) => { const o = options(), i = o.findIndex((w) => w.id === draft.wallpaper), d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); pick(o[Math.max(0, Math.min(o.length - 1, i + d))].id); } });
      const browse = async () => {
        const [file] = await pickFiles('image/*');
        if (!file || win.closed) return;
        try { picture = await os.wallpaper.prepare(await readAsDataURL(file)); newPicture = true; set('wallpaper', 'custom'); draw(); } catch { os.dialogs.error(`"${file.name}" is not a picture Windows can use. Try a JPEG or PNG file.`, 'Display Properties', win); }
      };
      const color = h('input', { type: 'color', id: `dc-${win.id}`, value: draft.desktopColor });
      color.addEventListener('input', () => { set('desktopColor', color.value); paint(); });
      const fit = select(`df-${win.id}`, [['fill', 'Fill'], ['fit', 'Fit'], ['center', 'Center'], ['tile', 'Tile']], 'wallpaperFit', 'Position:');
      fit[1].addEventListener('change', paint);
      draw(); const kept = barred('noWallpaper'), browser = h('button', { type: 'button', class: 'btn', disabled: kept, onclick: browse }, 'Browse...'); if (kept) { for (const el of [color, fit[1]]) el.disabled = true; list.inert = true; list.style.opacity = '.6'; }
      return h('div', { class: 'display-tab' }, mon, kept ? h('p', { class: 'hint' }, 'Your administrator does not allow the background to be changed.') : null, h('div', { class: 'display-cols' }, h('div', null, h('span', null, 'Background:'), list), h('div', { class: 'display-side' }, browser, ...fit, h('label', { for: color.id }, 'Color:'), color)), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: customize }, 'Customize Desktop...')));
    }
    let stopPreview = null;
    function saverTab() {
      const [mon, inner] = screen();
      const start = () => { stopPreview?.(); inner.replaceChildren(); if (draft.screensaver === 'none') { inner.style.background = '#3a6ea8'; return; } const c = h('canvas'); inner.append(c); const sc = win.scope.child('preview'); stopPreview = () => sc.dispose(); requestAnimationFrame(() => { if (!sc.disposed) runSaver(draft.screensaver, c, sc, os.vfs); }); };
      const sel = select(`ss-${win.id}`, SAVERS.map((x) => [x.id, x.name]), 'screensaver', 'Screen saver:');
      const preview = h('button', { type: 'button', class: 'btn', disabled: draft.screensaver === 'none', onclick: () => os.saver.start(draft.screensaver) }, 'Preview');
      const setup = h('button', { type: 'button', class: 'btn', disabled: !OPTIONS[draft.screensaver], onclick: async () => { const id = draft.screensaver; if (await setupSaver(os, win, id, SAVERS.find((x) => x.id === id).name)) start(); } }, 'Settings');
      sel[1].addEventListener('change', () => { preview.disabled = draft.screensaver === 'none'; setup.disabled = !OPTIONS[draft.screensaver]; start(); });
      const wait = h('input', { type: 'number', class: 'field saver-wait', id: `sw-${win.id}`, min: 1, max: 60, value: draft.screensaverWait });
      wait.addEventListener('input', () => { const n = Math.round(Number(wait.value)); if (n >= 1 && n <= 60) set('screensaverWait', n); });
      wait.addEventListener('blur', () => { wait.value = draft.screensaverWait; });
      const lock = h('input', { type: 'checkbox', checked: draft.screensaverLock }); lock.addEventListener('change', () => set('screensaverLock', lock.checked));
      queueMicrotask(start);
      const node = h('div', { class: 'display-tab' }, mon, h('fieldset', null, h('legend', null, 'Screen saver'), h('div', { class: 'saver-top' }, sel[0], h('div', { class: 'saver-row' }, sel[1], setup, preview)), h('div', { class: 'saver-row' }, h('label', { for: wait.id }, 'Wait:'), wait, h('span', null, 'minutes'), h('label', { class: 'check-row' }, lock, ' On resume, display Welcome screen'))), h('fieldset', null, h('legend', null, 'Monitor power'), h('div', { class: 'saver-row' }, h('span', { class: 'power-line' }, 'Choose when the monitor turns off.'), h('button', { type: 'button', class: 'btn', onclick: () => launch('power') }, 'Power...'))));
      node._start = start;
      return node;
    }
    function lookTab() {
      const sample = lookSample(), show = () => dress(sample);
      const sel = select(`th-${win.id}`, COLORS, 'theme', 'Color scheme:');
      const style = h('select', { class: 'field', id: `st-${win.id}` }, STYLES.map(([v, t]) => h('option', { value: v }, t)));
      const fill = () => { const [id, , schemes] = STYLES.find(([, , l]) => l.some(([v]) => v === draft.theme)) || STYLES[0]; style.value = id; sel[1].replaceChildren(...schemes.map(([v, t]) => h('option', { value: v }, t))); sel[1].value = draft.theme; show(); };
      style.addEventListener('change', () => { set('theme', STYLES.find(([v]) => v === style.value)[2][0][0]); fill(); });
      sel[1].addEventListener('change', show);
      fill();
      return h('div', { class: 'display-tab' }, sample, h('div', { class: 'look-names' }, h('label', { for: style.id }, 'Windows and buttons:'), style, ...sel, ...select(`fs-${win.id}`, FONT_SIZES, 'fontSize', 'Font size:')), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: effects }, 'Effects...')));
    }
    function settingsTab() {
      const check = (k, label) => { const c = h('input', { type: 'checkbox', checked: settings.get(k) }); c.addEventListener('change', () => settings.set(k, c.checked)); win.scope.on(settings, k, (v) => { c.checked = v; }); return h('label', { class: 'check-row' }, c, ` ${label}`); };
      const [mon, inner] = screen(), size = h('output'), slider = h('input', { type: 'range', min: 0, max: 100, disabled: true, 'aria-label': 'Screen resolution' }); inner.append(h('b', { class: 'monitor-number' }, '1'));
      const measure = () => { size.textContent = `${Math.round(innerWidth * devicePixelRatio)} by ${Math.round(innerHeight * devicePixelRatio)} pixels`; slider.value = Math.min(100, innerWidth * devicePixelRatio / 38.4); }; measure(); win.scope.on(window, 'resize', measure);
      const more = () => os.dialogs.modal({ title: 'Advanced Display Settings', owner: win, width: 400, build(w, done) { w.body.append(h('div', { class: 'tool-pad' }, advanced(check)), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, 'Close'))); } });
      const node = h('div', { class: 'display-tab' }, mon, h('span', null, 'Display:'), h('p', { class: 'display-name' }, `1. ${touch() ? 'Touch screen' : 'Default Monitor'}`), h('div', { class: 'display-pair' }, h('fieldset', null, h('legend', null, 'Screen resolution'), h('div', { class: 'res-row' }, h('span', { 'aria-hidden': 'true' }, 'Less'), slider, h('span', { 'aria-hidden': 'true' }, 'More')), h('p', { class: 'res-size' }, size)),
        h('fieldset', null, h('legend', null, 'Color quality'), ...select(`cq-${win.id}`, [['32', 'Highest (32 bit)'], ['16', 'Medium (16 bit)'], ['8', '256 Colors']], 'colorQuality', 'Colors on this screen:'), h('div', { class: 'color-strip', 'aria-hidden': 'true' }))),
      h('p', { class: 'hint' }, 'The resolution is the size of this browser window.'), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => launch('help', { topic: 'look' }) }, 'Troubleshoot...'), h('button', { type: 'button', class: 'btn', onclick: more }, 'Advanced')));
      moreSettings = more; return node;
    }
    let moreSettings = null; const touch = () => matchMedia('(pointer: coarse)').matches;
    function advanced(check) {
      return h('div', { class: 'display-tab' }, h('fieldset', null, h('legend', null, 'Desktop icons'), check('autoArrange', 'Arrange icons automatically'), check('alignToGrid', 'Align icons to a grid')), h('fieldset', null, h('legend', null, 'Taskbar'), check('groupTaskbar', 'Group similar buttons when the taskbar is full')),
        h('fieldset', null, h('legend', null, 'Reset'), h('p', null, 'Puts back the original files, icon positions, background, volume and high scores. Files you made will be lost.'), h('button', { type: 'button', class: 'btn', onclick: reset }, 'Reset Windows...')));
    }
    const reset = async () => { if (await os.dialogs.confirm({ title: 'Reset Windows', owner: win, icon: 'warning', text: 'This deletes every file and setting you have saved here in this browser.\n\nDo you want to continue?', buttons: [{ label: '&Reset', value: true }, { label: 'Cancel', value: false }] })) os.reset(); };
    const t = tabs([{ id: 'themes', label: 'Themes', build: themesTab }, { id: 'desktop', label: 'Desktop', build: desktopTab }, { id: 'saver', label: 'Screen Saver', build: saverTab }, { id: 'look', label: 'Appearance', build: lookTab }, { id: 'settings', label: 'Settings', build: settingsTab }], { label: 'Display Properties', onShow: (id) => { if (id === 'themes') themeShown?.(); if (id !== 'saver') { stopPreview?.(); stopPreview = null; } else t?.panel.querySelector('.display-tab')?._start?.(); } });
    const go = (a) => { if (a.tab) t.show(a.tab); if (a.advanced) moreSettings?.(); }; win.on('args', go); go(args);
    for (const k of KEYS) win.scope.on(settings, k, changed);
    win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { commit(); win.close(); } }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'Cancel'), apply));
    win.keys({ Escape: () => { win.close(); } });
  },
});
