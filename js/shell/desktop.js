// The desktop: free-positioned icons over the wallpaper.
import { clamp } from '../core/util.js';
import { Scope } from '../core/scope.js';
import { settings } from '../core/settings.js';
import { FileView } from './fileview.js';
import { TRASH, ROOT } from '../core/vfs.js';
import { barred } from '../core/policy.js';
import { seedIds } from '../core/vfs-seed.js';
import { launch, isShown } from '../core/registry.js';

const css = (name) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));

export function createDesktop(os, root) {
  const scope = new Scope('desktop');
  const { vfs, files } = os;
  let view = null;

  const specials = () => [
    { ...vfs.get(ROOT), name: 'My Computer', computer: true },
    { ...vfs.get(TRASH), name: 'Recycle Bin', binFull: vfs.children(TRASH).length > 0 },
  ];
  let order = 'manual';
  const nodes = () => {
    const [computer, bin] = specials();
    // Portfolio shortcuts keep their seeded order; anything newer goes after.
    const seeded = seedIds();
    const rank = (n) => { const i = seeded.indexOf(n.id); return i < 0 ? 99 : i; };
    let list = vfs.children('desktop').filter(isShown);
    if (order === 'manual') list = list.sort((a, b) => rank(a) - rank(b) || a.created - b.created);
    else list = list.sort(SORTS[order]);
    const more = [['deskDocuments', 'documents'], ['deskNetwork', 'network']].filter(([k, id]) => settings.get(k) && vfs.has(id)).map(([, id]) => vfs.get(id));
    return [...(settings.get('deskComputer') ? [computer] : []), ...more, ...list, ...(barred('noBin') ? [] : [bin])];
  };
  const SORTS = {
    name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }),
    size: (a, b) => vfs.size(b.id) - vfs.size(a.id),
    kind: (a, b) => a.type.localeCompare(b.type) || a.name.split('.').pop().localeCompare(b.name.split('.').pop()) || a.name.localeCompare(b.name),
    modified: (a, b) => b.modified - a.modified,
  };

  const cell = () => ({ w: css('--icon-cell-w') || 84, h: css('--icon-cell-h') || 84 });
  const pad = 8;
  const grid = () => { const c = cell(); return { ...c, cols: Math.max(1, Math.floor((root.clientWidth - pad * 2) / c.w)), rows: Math.max(1, Math.floor((root.clientHeight - pad * 2) / c.h)) }; };

  function layout() {
    if (!view) return;
    const g = grid();
    const saved = settings.get('iconPositions');
    const auto = settings.get('autoArrange');
    const taken = new Set();
    const key = (c, r) => `${c},${r}`;
    const cellOf = (p) => [clamp(Math.round((p.x - pad) / g.w), 0, g.cols - 1), clamp(Math.round((p.y - pad) / g.h), 0, g.rows - 1)];
    const place = (id, x, y) => { const s = view.itemEl(id).style; s.left = `${clamp(x, 0, Math.max(0, root.clientWidth - g.w))}px`; s.top = `${clamp(y, 0, Math.max(0, root.clientHeight - g.h))}px`; };
    const free = (c0, r0) => { // nearest free cell, searching down then across
      for (let i = 0; i < g.cols * g.rows; i++) {
        const n = c0 * g.rows + r0 + i, c = Math.floor(n / g.rows) % g.cols, r = n % g.rows;
        if (!taken.has(key(c, r))) return [c, r];
      }
      return [taken.size % g.cols, taken.size % g.rows];
    };
    const later = [];
    for (const id of view.ids()) {
      const p = saved[id];
      if (auto || !p) { later.push(id); continue; }
      let [c, r] = cellOf(p);
      if (settings.get('alignToGrid')) { if (taken.has(key(c, r))) [c, r] = free(c, r); place(id, pad + c * g.w, pad + r * g.h); } else place(id, p.x, p.y);
      taken.add(key(c, r));
    }
    // Like XP, the Recycle Bin starts in the far corner. On a phone it stays with the others.
    if (!auto && g.cols > 5 && later.includes(TRASH) && !taken.has(key(g.cols - 1, g.rows - 1))) { later.splice(later.indexOf(TRASH), 1); taken.add(key(g.cols - 1, g.rows - 1)); place(TRASH, pad + (g.cols - 1) * g.w, pad + (g.rows - 1) * g.h); }
    for (const id of later) { const [c, r] = free(0, 0); taken.add(key(c, r)); place(id, pad + c * g.w, pad + r * g.h); }
  }

  function drop(ids, dx, dy) {
    if (settings.get('autoArrange')) { layout(); return; }
    const g = grid();
    const pos = settings.get('iconPositions');
    // Freeze every icon where it is, so moving one never reflows the others.
    for (const id of view.ids()) { const el = view.itemEl(id); pos[id] ??= { x: el.offsetLeft, y: el.offsetTop }; }
    const moving = ids.map((id) => ({ id, el: view.itemEl(id) })).filter((m) => m.el);
    const others = new Set(view.ids().filter((id) => !ids.includes(id)).map((id) => `${Math.round((pos[id].x - pad) / g.w)},${Math.round((pos[id].y - pad) / g.h)}`));
    for (const m of moving) {
      let x = clamp(m.el.offsetLeft + dx, 0, Math.max(0, root.clientWidth - g.w)), y = clamp(m.el.offsetTop + dy, 0, Math.max(0, root.clientHeight - g.h));
      if (settings.get('alignToGrid')) {
        let c = clamp(Math.round((x - pad) / g.w), 0, g.cols - 1), r = clamp(Math.round((y - pad) / g.h), 0, g.rows - 1);
        for (let i = 0; others.has(`${c},${r}`) && i < g.cols * g.rows; i++) { r++; if (r >= g.rows) { r = 0; c = (c + 1) % g.cols; } }
        others.add(`${c},${r}`);
        x = pad + c * g.w;
        y = pad + r * g.h;
      }
      pos[m.id] = { x, y };
    }
    savePositions(pos);
  }
  function savePositions(pos) {
    for (const id of Object.keys(pos)) if (!vfs.has(id)) delete pos[id];
    settings.set('iconPositions', pos);
  }
  function arrange(by) { order = by; settings.set('iconPositions', {}); view.render(); layout(); }

  const background = () => [
    { label: 'Arrange &Icons By', items: [
      { label: '&Name', action: () => arrange('name') }, { label: '&Size', action: () => arrange('size') },
      { label: '&Type', action: () => arrange('kind') }, { label: '&Modified', action: () => arrange('modified') }, { sep: true },
      { label: '&Auto Arrange', checked: settings.get('autoArrange'), action: () => settings.set('autoArrange', !settings.get('autoArrange')) },
      { label: 'Ali&gn to Grid', checked: settings.get('alignToGrid'), action: () => settings.set('alignToGrid', !settings.get('alignToGrid')) }, { sep: true },
      { label: 'Show &Desktop Icons', checked: settings.get('desktopIcons') && !barred('noIcons'), disabled: barred('noIcons'), action: () => settings.set('desktopIcons', !settings.get('desktopIcons')) },
      { label: '&Run Desktop Cleanup Wizard', action: () => launch('unused') },
    ] },
    { label: 'R&efresh', action: () => { view.render(true); layout(); } },
    { sep: true },
    { label: '&Paste', disabled: !files.canPaste('desktop'), action: () => files.paste('desktop').then((ids) => ids.length && view.select(ids)) },
    { label: 'Paste &Shortcut', disabled: !files.canLink('desktop'), action: () => files.pasteLinks('desktop') },
    { label: files.undoLabel, shortcut: 'Ctrl+Z', disabled: !files.canUndo(), action: () => files.undo() },
    { label: 'Ne&w', items: () => files.newMenu('desktop', (n) => { if (n) { view.el.focus(); view.rename(n.id); } }) },
    { sep: true },
    ...(settings.get('slideShow').on ? [{ label: 'Ne&xt Desktop Picture', action: () => os.slides.next() }] : []),
    { label: 'P&roperties', action: () => launch('display') },
  ];
  const extra = (n) => {
    if (n.id === ROOT) return [
      { label: '&Open', bold: true, action: () => launch('explorer', { folder: 'computer' }) },
      { label: 'E&xplore', action: () => launch('explorer', { folder: 'computer', tree: true }) }, { label: 'S&earch...', action: () => launch('search') },
      { label: 'Mana&ge', action: () => launch('compmgmt') }, { sep: true }, { label: 'Create &Shortcut', action: () => files.shortcutTo(ROOT) }, { sep: true },
      { label: 'P&roperties', action: () => launch('system') },
    ];
    if (n.id === TRASH) return [
      { label: '&Open', bold: true, action: () => launch('explorer', { folder: TRASH }) },
      { label: 'E&xplore', action: () => launch('explorer', { folder: TRASH, tree: true }) },
      { label: 'Empty Recycle &Bin', disabled: !n.binFull, action: () => files.emptyBin() }, { sep: true }, { label: 'Create &Shortcut', action: () => files.shortcutTo(TRASH) }, { sep: true },
      { label: 'P&roperties', action: () => files.properties(TRASH) },
    ];
    return null;
  };

  view = new FileView({
    os, scope, mode: 'desktop', label: 'Desktop', folder: () => 'desktop', nodes, background, extra,
    onOpen: (n) => (n.computer ? launch('explorer', { folder: 'computer' }) : files.open(n)), onDrop: drop,
  });
  view.el.id = 'desktop-icons';
  view.el.dataset.drop = 'desktop';
  view.on('render', layout);
  view.on('refresh', layout);
  root.append(view.el);
  view.render();
  for (const k of ['iconPositions', 'autoArrange', 'alignToGrid']) scope.on(settings, k, layout);
  const ro = new ResizeObserver(layout);
  ro.observe(root);
  scope.add(() => ro.disconnect());
  scope.on(view.el, 'focus', () => os.wm.activate(null));
  scope.on(view.el, 'pointerdown', () => { os.wm.activate(null); if (!view.editing) view.el.focus({ preventScroll: true }); });
  scope.on(os.wm, 'idle', () => { if (os.shell.state === 'desktop') view.el.focus({ preventScroll: true }); });

  for (const k of ['showHidden', 'deskComputer', 'deskDocuments', 'deskNetwork']) scope.on(settings, k, () => { view.render(); layout(); });
  const paintIcons = (on) => { document.documentElement.classList.toggle('no-desktop-icons', !on); if (!on) view?.select([]); };
  const icons = () => paintIcons(settings.get('desktopIcons') && !barred('noIcons')); settings.on('desktopIcons', icons); icons();
  settings.on('policies', () => { icons(); view?.render(); });
  return { view, layout, arrange, focus: () => view.el.focus({ preventScroll: true }), dispose: () => { scope.dispose(); view.el.remove(); } };
}
