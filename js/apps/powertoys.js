// PowerToys for Windows XP: Tweak UI, the settings of Virtual Desktop Manager,
// and Image Resizer. What the settings do is in js/shell/tweaks.js and desks.js.
import { register, getApp } from '../core/registry.js';
import { h, loadImage } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { pictureSrc } from '../core/pictures.js';
import { extOf } from '../core/vfs.js';
import { WALLPAPERS } from '../shell/wallpaper.js';
import { DESKS } from '../shell/desks.js';
import { picturesIn } from '../shell/slideshow.js';
import { APPLETS, sheet } from './control.js';

const group = (legend, ...kids) => h('fieldset', null, h('legend', null, legend), ...kids);
const page = (...kids) => h('div', { class: 'display-tab' }, ...kids);

/** The controls the sheets below share, tied to the draft of a property sheet. */
const kit = (win, { draft, set }) => ({
  range: (k, label, min, max, step, says) => {
    const out = h('output', null, says(draft[k])), i = h('input', { type: 'range', min, max, step, value: draft[k], 'aria-label': label });
    i.addEventListener('input', () => { set(k, Number(i.value)); out.textContent = says(draft[k]); });
    return h('label', { class: 'tweak-range' }, h('span', null, label), i, out);
  },
  pick: (k, list) => list.map(([v, label]) => { const r = h('input', { type: 'radio', name: `${k}-${win.id}`, checked: draft[k] === v }); r.addEventListener('change', () => set(k, v)); return h('label', { class: 'check-row' }, r, ` ${label}`); }),
});

// ---- Tweak UI ----
register({
  id: 'tweakui', name: 'Tweak UI', icon: 'tweakui', category: 'PowerToys', width: 520, height: 440, minWidth: 300, minHeight: 380, resizable: false, sheet: true, single: true, keywords: 'powertoys tweakui balloon tips version x-mouse thumbnails shortcut arrow',
  open(win, args) {
    win.body.classList.add('tweakui');
    const ms = (v) => (v ? `${v / 1000} second${v === 1000 ? '' : 's'}` : 'No wait');
    const t = sheet(win, ['winMotion', 'showVersion', 'balloonTips', 'menuDelay', 'hoverFocus', 'hoverRaise', 'hoverDelay', 'shortcutPrefix', 'shortcutMark', 'thumbSize', 'groupAt', 'altTabPreview', 'hiddenApplets'], (s) => {
      const { draft, set, check } = s, k = kit(win, s);
      return [
        { id: 'about', label: 'About', build: () => page(h('div', { class: 'tweak-head' }, icon('tweakui', 48), h('div', null, h('h2', null, 'Tweak UI'), h('p', null, 'For Windows XP'))), h('p', null, 'Tweak UI changes small things about Windows that have no place in Control Panel.'), h('p', null, 'Pick a page on the left. Nothing changes until you press OK or Apply. To read about a setting, press the ? button and then the setting.')) },
        { id: 'general', label: 'General', build: () => page(group('Settings', check('winMotion', 'Enable window animation'), check('showVersion', 'Show Windows version on desktop'), check('balloonTips', 'Enable balloon tips'))) },
        { id: 'mouse', label: 'Mouse', build: () => page(group('Menus', k.range('menuDelay', 'Menu speed', 0, 1000, 20, ms)), group('X-Mouse', check('hoverFocus', 'Activation follows mouse'), check('hoverRaise', 'Autoraise when activating'), k.range('hoverDelay', 'Activation delay', 0, 2000, 100, ms))) },
        { id: 'explorer', label: 'Explorer', build: () => page(group('Shortcut overlay', ...k.pick('shortcutMark', [['arrow', 'Arrow'], ['light', 'Light arrow'], ['none', 'None']])), group('New shortcuts', check('shortcutPrefix', 'Prefix "Shortcut to" on new shortcuts')), group('Thumbnails', k.range('thumbSize', 'Thumbnail size', 48, 200, 8, (v) => `${v} pixels`))) },
        { id: 'taskbar', label: 'Taskbar', build: () => page(group('Taskbar grouping', ...k.pick('groupAt', [[0, 'Group windows when the taskbar is full'], [2, 'Group any program with at least 2 windows'], [3, 'Group any program with at least 3 windows']])), group('Alt+Tab', check('altTabPreview', 'Show a picture of the window'))) },
        { id: 'control', label: 'Control Panel', build: () => page(h('p', null, 'Only the icons with a check mark are shown in Control Panel. The others still open from Run.'), h('div', { class: 'tweak-list', role: 'group', 'aria-label': 'Control Panel icons' }, APPLETS.map((id) => {
          const a = getApp(id), c = h('input', { type: 'checkbox', checked: !draft.hiddenApplets.includes(id), 'data-note': 'applet' });
          c.addEventListener('change', () => set('hiddenApplets', APPLETS.filter((x) => (x === id ? !c.checked : draft.hiddenApplets.includes(x)))));
          return h('label', { class: 'check-row' }, c, icon(a.icon, 16), a.name);
        }))) },
      ];
    });
    t.strip.setAttribute('aria-orientation', 'vertical');
    if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});

// ---- Virtual Desktop Manager ----
register({
  id: 'deskman', name: 'Virtual Desktop Manager', icon: 'desks', category: 'PowerToys', width: 440, height: 450, minWidth: 300, minHeight: 380, resizable: false, sheet: true, single: true, keywords: 'powertoys msvdm desktops virtual switch background',
  open(win, args, os) {
    sheet(win, ['deskTools', 'deskShared', 'deskMotion', 'deskPapers'], ({ draft, set, check }) => [
      { id: 'general', label: 'General', build: () => page(
        h('p', null, 'Desktop Manager gives you four desktops. Each one has its own windows, so you can keep the resume on one and a game on another.'),
        group('Desktop Manager', check('deskTools', 'Show Desktop Manager on the taskbar'), check('deskShared', 'Show the windows of every desktop on the taskbar'), check('deskMotion', 'Use animations')),
        group('Shortcut keys', h('p', null, 'Ctrl+Alt+1 to Ctrl+Alt+4 go to a desktop. Ctrl+Alt+0 shows all four.')),
        os.wm.compact ? h('p', { class: 'warn' }, 'This screen is too small for the toolbar. It appears on a wider one.') : null) },
      { id: 'papers', label: 'Backgrounds', build: () => page(h('p', null, 'Give a desktop a background of its own.'), h('div', { class: 'desk-papers' }, Array.from({ length: DESKS }, (_, i) => {
        const pic = h('span', { class: 'desk-paper', 'aria-hidden': 'true' }), sel = h('select', { class: 'field', 'aria-label': `Desktop ${i + 1}` }, h('option', { value: 'same' }, 'Same as Display'), WALLPAPERS.map((p) => h('option', { value: p.id }, p.name)));
        const show = () => { const src = os.wallpaper.source(draft.deskPapers[i] === 'same' ? settings.get('wallpaper') : draft.deskPapers[i]); pic.style.backgroundColor = settings.get('desktopColor'); pic.style.backgroundImage = src ? src.thumb : 'none'; };
        sel.value = draft.deskPapers[i]; sel.addEventListener('change', () => { set('deskPapers', draft.deskPapers.map((p, j) => (j === i ? sel.value : p))); show(); }); show();
        return h('div', null, pic, h('span', null, `Desktop ${i + 1}`), sel);
      }))) },
    ]);
  },
});

// ---- Wallpaper Changer ----
const EVERY = [[1, '1 minute'], [5, '5 minutes'], [10, '10 minutes'], [30, '30 minutes'], [60, '1 hour'], [240, '4 hours'], [1440, '1 day']];
register({
  id: 'wpchanger', name: 'Wallpaper Changer', icon: 'papers', category: 'PowerToys', width: 420, height: 545, minWidth: 300, minHeight: 400, resizable: false, sheet: true, single: true, keywords: 'powertoys background slide show desktop picture change',
  open(win, args, os) {
    sheet(win, ['slideShow'], ({ draft, set }) => [{ id: 'show', label: 'Slide Show', build: () => {
      const part = (p) => { set('slideShow', { ...draft.slideShow, ...p }); draw(); }, inner = h('div', { class: 'mini-screen' }), count = h('p', { role: 'status' }); let at = 0;
      const tick = (k, label) => { const c = h('input', { type: 'checkbox', checked: draft.slideShow[k], onchange: () => part({ [k]: c.checked }) }); return h('label', { class: 'check-row' }, c, ` ${label}`); };
      const folders = []; const walk = (id, deep) => { folders.push([id, `${'\u00a0\u00a0'.repeat(deep)}${os.vfs.get(id).name}`]); for (const n of os.vfs.children(id)) if (n.type === 'folder' && folders.length < 40) walk(n.id, deep + 1); }; for (const id of ['pictures', 'shared-pictures', 'documents']) if (os.vfs.has(id)) walk(id, 0);
      const pickFrom = (label, list, k, num) => { const el = h('select', { class: 'field', 'aria-label': label, onchange: () => { at = 0; part({ [k]: num ? +el.value : el.value }); } }, list.map(([v, t]) => h('option', { value: v }, t))); el.value = draft.slideShow[k]; return h('label', { class: 'saver-row wp-row' }, h('span', null, label), el); };
      const turn = h('button', { type: 'button', class: 'btn', onclick: () => { at++; draw(); } }, 'Next Picture');
      function draw() { const all = picturesIn(os.vfs, draft.slideShow.folder), n = all[at % (all.length || 1)]; inner.style.backgroundColor = settings.get('desktopColor'); inner.style.backgroundImage = n ? `url("${pictureSrc(n.content)}")` : 'none'; count.textContent = n ? `${all.length} ${all.length === 1 ? 'picture' : 'pictures'} in this folder. ${n.name}` : 'There are no pictures in this folder.'; turn.disabled = all.length < 2; }
      draw();
      return page(h('div', { class: 'mini-monitor', 'aria-hidden': 'true' }, inner), count, group('Slide show', tick('on', 'Change the desktop picture by itself'), pickFrom('Pictures from:', folders, 'folder'), pickFrom('Change every:', EVERY, 'every', true), tick('mix', 'Mix up the order')), h('p', { class: 'hint' }, 'Choosing a background in Display Properties turns this off.'), h('div', { class: 'button-row' }, turn));
    } }]);
  },
});

// ---- Image Resizer ----
const SIZES = [['small', 'Small', 640, 480], ['medium', 'Medium', 800, 600], ['large', 'Large', 1024, 768], ['handheld', 'Handheld PC', 240, 320]];
/** The size a picture gets inside a box, keeping its shape. `smaller` never makes one larger. */
export function fitInside(w, hh, box, smaller) { const k = Math.min(box.w / w, box.h / hh, smaller ? 1 : Infinity); return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(hh * k)) }; }
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

register({
  id: 'resizer', name: 'Resize Pictures', icon: 'resize', category: null, width: 380, height: 0, resizable: false, keywords: 'powertoys image resizer smaller photo',
  open(win, args, os) {
    const { vfs, dialogs } = os, files = (args.files || []).filter((id) => pictureSrc(vfs.get(id)?.content)), now = settings.get('resizePictures');
    win.resume = () => ({ files }); let stopped = false; win.scope.add(() => { stopped = true; });
    const name = `resize-${win.id}`, radio = (v, label, extra) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name, value: v, checked: now.size === v, 'data-autofocus': now.size === v ? '' : null }), ` ${label}`, extra);
    const num = (k, label) => h('input', { type: 'text', inputMode: 'numeric', class: 'field resize-num', 'aria-label': label, value: now[k] }), w = num('w', 'Width in pixels'), hh = num('h', 'Height in pixels');
    const check = (k, label) => { const c = h('input', { type: 'checkbox', checked: now[k] }); return [c, h('label', { class: 'check-row' }, c, ` ${label}`)]; };
    const [smaller, smallerRow] = check('smaller', 'Make pictures smaller but not larger'), [replace, replaceRow] = check('replace', 'Resize the original pictures (don\'t create copies)');
    const custom = h('div', { class: 'resize-custom' }, radio('custom', 'Custom (fits a '), w, ' by ', hh, ' screen)');
    const more = h('div', { hidden: now.size !== 'custom' && now.smaller && !now.replace }, custom, smallerRow, replaceRow), note = h('p', { class: 'resize-note', role: 'status' });
    for (const f of [w, hh]) f.addEventListener('focus', () => { custom.querySelector('input').checked = true; });
    const adv = h('button', { type: 'button', class: 'btn', 'aria-expanded': String(!more.hidden), onclick: () => { more.hidden = !more.hidden; label(); win.refit(); const room = Math.max(0, os.wm.area().h - win.el.offsetHeight); if (win.rect.y > room) win.setRect({ y: room }); } }), label = () => { adv.textContent = more.hidden ? 'Advanced >>' : '<< Basic'; adv.setAttribute('aria-expanded', String(!more.hidden)); };
    const ok = h('button', { type: 'submit', class: 'btn', disabled: !files.length }, 'OK'); label();

    async function work(e) {
      e.preventDefault(); if (ok.disabled) return;
      const size = form.querySelector(`input[name="${name}"]:checked`).value, given = [w, hh].map((f) => Number(f.value.trim()));
      if (size === 'custom' && !given.every((n) => Number.isInteger(n) && n >= 1 && n <= 4000)) { await dialogs.error('Type a width and a height between 1 and 4000.', 'Resize Pictures', win); w.focus(); return; }
      const keep = { size, w: size === 'custom' ? given[0] : now.w, h: size === 'custom' ? given[1] : now.h, smaller: smaller.checked, replace: replace.checked };
      const found = SIZES.find((x) => x[0] === size), box = found ? { w: found[2], h: found[3] } : { w: keep.w, h: keep.h }, tag = found ? found[1] : 'Custom';
      settings.set('resizePictures', keep); ok.disabled = true; const made = []; let failed = '';
      for (const [i, id] of files.entries()) {
        const n = vfs.get(id); if (!n) continue;
        note.textContent = `Resizing ${i + 1} of ${files.length}: ${n.name}`;
        try {
          const img = await loadImage(pictureSrc(n.content)); if (stopped) return;
          const to = fitInside(img.naturalWidth || 640, img.naturalHeight || 480, box, keep.smaller), c = h('canvas', { width: to.w, height: to.h }), x = c.getContext('2d'), type = TYPES[extOf(n.name)] || 'image/png';
          if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, to.w, to.h); }
          x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, to.w, to.h);
          const content = c.toDataURL(type, 0.9), dot = n.name.lastIndexOf('.'), stem = dot > 0 ? n.name.slice(0, dot) : n.name, ext = type === 'image/png' ? '.png' : n.name.slice(dot); // a canvas cannot write the other kinds
          if (keep.replace && (type !== 'image/png' || ext === n.name.slice(dot).toLowerCase())) made.push(vfs.update(id, content)); else made.push(vfs.create(n.parent, { name: `${stem.slice(0, 180)} (${tag})${ext}`, content }, { unique: true }));
        } catch (err) { failed = err.name === 'VfsError' ? err.message : `"${n.name}" could not be read as a picture.`; break; }
      }
      note.textContent = '';
      if (made.length) os.announce(`${made.length} picture${made.length === 1 ? '' : 's'} resized.`);
      if (failed) { await dialogs.error(failed, 'Resize Pictures', win); if (!win.closed) ok.disabled = false; } else win.close();
    }
    const form = h('form', { class: 'resize-form', onsubmit: work },
      h('p', null, files.length ? `Select a size for ${files.length === 1 ? `"${vfs.get(files[0]).name}"` : `${files.length} pictures`}. The original stays as it is unless you say otherwise.` : 'To use this, right-click a picture in a folder and choose Resize Pictures.'),
      h('fieldset', null, h('legend', null, 'Select a size'), ...SIZES.map(([v, t, a, b]) => radio(v, `${t} (fits a ${a} x ${b} screen)`)), more), note,
      h('div', { class: 'button-row' }, ok, h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'Cancel'), adv));
    win.body.append(form); win.keys({ Escape: () => { win.close(); } });
  },
});
