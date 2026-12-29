// The icon view used by both the desktop and Explorer: selection, marquee,
// keyboard, rename, drag and drop, touch and context menus.
import { COLUMNS, TOLD, attrsOf } from '../core/folder-view.js';
import { dimensions, sizes } from '../core/file-info.js';
import { briefcaseOf } from '../core/briefcase.js';
import { isText, pictureSrc } from '../core/pictures.js';
import { peek } from '../core/folder-kind.js';
import { h, Emitter, modKey, isMac } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { iconFor, kindOf, shownName, isShown, isZip } from '../core/registry.js';
import { openMenu } from '../core/menu.js';
import { pinned, pin } from './pins.js';
import { TRASH, isShared, splitName } from '../core/vfs.js';
import { formatBytes, formatDate } from '../core/util.js';
import { play } from '../core/sound.js';

const PLAIN = /\.(txt|ini|log|bat|csv|reg)$/i; // Print and Edit are for these

/** What a column says that comes from the Summary of a file, or from the picture. */
export const told = (n, key) => (key === 'dims' ? dimensions(n) : n.info?.[key] || '');

/** What the yellow tip says about an item. */
function infoTip(vfs, n, measure = false) {
  if (!settings.get('infoTips')) return null;
  if (n.computer) return 'Shows the drives and files on this computer';
  if (n.id === TRASH) return 'Holds the files and folders you deleted';
  const full = shownName(n), long = [...full].length > 22 ? `${full}\n` : '';
  if (n.type === 'folder') { const c = vfs.children(n.id).length; return `${long}${c ? `Contains: ${c} item${c === 1 ? '' : 's'}` : 'Empty folder'}`; }
  const said = n.link ? '' : [['title', 'Title'], ['author', 'Author'], ['subject', 'Subject'], ['comments', 'Comments']].filter(([k]) => n.info?.[k]).map(([k, l]) => `${l}: ${n.info[k].slice(0, 120)}\n`).join(''), dims = measure ? dimensions(n) : '';
  return n.link ? `${long}Shortcut` : `${long}${said}${dims ? `Dimensions: ${dims}\n` : ''}Type: ${kindOf(n)}\nDate Modified: ${formatDate(n.modified)}\nSize: ${formatBytes(vfs.size(n.id))}`;
}

const LONG_PRESS = 480;
const SLOP = 5;
const ICON_SIZE = { desktop: 32, thumbnails: 48, filmstrip: 48, tiles: 48, icons: 32, list: 16, details: 16 };

export class FileView extends Emitter {
  selection = new Set();
  #anchor = null;
  #cursor = null;
  #items = new Map(); // id -> element
  #typed = '';
  #typedAt = 0;
  editing = null;

  /**
   * @param o { os, scope, mode, folder, label, nodes(): list, onOpen(node),
   *            background(): menu items, extra(node): menu items, onDrop(ids, x, y): bool, compare }
   */
  constructor(o) {
    super();
    Object.assign(this, o);
    this.el = h('div', { class: `fileview mode-${this.mode}`, role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': this.label, tabIndex: 0 });
    const s = this.scope;
    s.on(this.el, 'pointerdown', (e) => this.#down(e));
    // With single-click on, resting the mouse on an item selects it.
    let rest = null; const forget = () => { rest?.(); rest = null; };
    s.on(this.el, 'pointerover', (e) => {
      forget(); if (e.pointerType !== 'mouse' || e.buttons || modKey(e) || e.shiftKey || this.editing || !settings.get('singleClick')) return;
      const n = this.#nodeAt(e.target); if (n) rest = s.timeout(() => { if (!this.editing && !document.querySelector('.menu')) this.select([n.id]); }, 350);
    });
    s.on(this.el, 'pointerleave', forget); s.on(this.el, 'pointerdown', forget);
    for (const k of ['hideExt', 'infoTips']) s.on(settings, k, () => this.render(true));
    s.on(this.el, 'dblclick', (e) => { const n = this.#nodeAt(e.target); if (n && !this.editing && !modKey(e) && !settings.get('singleClick')) this.openSelection(n); });
    s.on(this.el, 'keydown', (e) => this.#key(e));
    s.on(this.el, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (this.#holdMenu) return; if (this.#suppressMenu) { this.#suppressMenu = false; return; } this.menuAt(this.#nodeAt(e.target), e.clientX, e.clientY); });
    s.on(this.el, 'focus', () => { if (!this.#cursor && this.#items.size) this.#setCursor([...this.#items.keys()][0]); });
    s.on(this.os.vfs, 'change', () => this.render());
    // A picture is measured when somebody points at it, or when there is a column for it.
    const tip = (id) => { const el = this.#items.get(id), n = this.os.vfs.get(id); if (el && n?.type === 'file' && settings.get('infoTips')) el.title = infoTip(this.os.vfs, n, true); };
    s.on(this.el, 'pointerover', (e) => { const el = e.target.closest('.fv-item'); if (el && !el.contains(e.relatedTarget)) tip(el.dataset.id); });
    s.on(sizes, 'sized', (id) => { if (!this.#items.has(id)) return; tip(id); if (this.mode === 'details' && this.#columns().some(([k]) => k === 'dims')) s.timeout(() => this.render(true), 0); });
    s.on(this.os.bus, 'clipboard', () => this.#paint());
  }
  #suppressMenu = false;
  #holdMenu = false; // a right button is down, or has only just come up

  // ---- Rendering ----
  setMode(mode) { this.el.classList.replace(`mode-${this.mode}`, `mode-${mode}`); this.mode = mode; this.render(true); }
  render(force = false) {
    if (this.editing && !force) { this.#stale = true; return; }
    const { vfs } = this.os;
    let list = this.nodes();
    if (this.compare) list = [...list].sort(this.compare);
    const next = new Map();
    const wanted = [];
    for (const n of list) {
      const sig = `${this.mode}|${n.name}|${n.modified}|${iconFor(n)}|${n.hidden ?? ''}|${this.mode === 'thumbnails' && n.type === 'folder' ? this.#inside(n).map((k) => k.id + k.modified) : ''}|${n.binFull ?? ''}|${this.sigOf?.(n) ?? ''}|${n.info ? JSON.stringify(n.info) : ''}|${isShared(n)}`;
      let el = force ? null : this.#items.get(n.id);
      if (!el || el._sig !== sig) { el = this.#item(n); el._sig = sig; }
      next.set(n.id, el);
      wanted.push(el);
    }
    this.#items = next;
    if (this.group && !['list', 'filmstrip', 'desktop'].includes(this.mode)) {
      let last = null;
      for (const [i, n] of list.entries()) { const g = this.group(n); if (g !== last && g !== null) wanted.splice(wanted.indexOf(next.get(n.id), i), 0, h('div', { class: 'fv-group', role: 'presentation' }, g)); last = g; }
    }
    if (this.mode === 'details') wanted.unshift(this.#header());
    if (wanted.length !== this.el.children.length || wanted.some((w, i) => this.el.children[i] !== w)) this.el.replaceChildren(...wanted);
    for (const id of [...this.selection]) if (!next.has(id)) this.selection.delete(id);
    if (this.#cursor && !next.has(this.#cursor)) this.#cursor = null;
    if (!list.length && this.emptyText) this.el.append(h('p', { class: 'empty-note' }, this.emptyText));
    this.#paint();
    this.emit('render', next);
    void vfs;
  }
  #stale = false;
  #columns() { if (this.columns) return this.columns; const on = settings.get('explorerColumns'); return COLUMNS.filter(([id]) => on.includes(id)); }
  #cell(n, id) { return this.cells?.[id] ? this.cells[id](n) : id === 'size' ? (n.type === 'file' ? formatBytes(this.os.vfs.size(n.id)) : '') : id === 'kind' ? kindOf(n) : id === 'attrs' ? attrsOf(n) : TOLD.includes(id) ? told(n, id) : formatDate(n[id]); }
  #header() {
    const shown = this.#columns(), cols = [['name', 'Name'], ...shown];
    this.el.style.setProperty('--fv-cols', shown.map(([, , w]) => `${w}px`).join(' '));
    this.el.style.setProperty('--fv-wide', `${150 + shown.reduce((t, [, , w]) => t + w, 0)}px`);
    return h('div', { class: 'detail-head', role: 'presentation' }, cols.map(([k, t]) => h('button', { type: 'button', class: 'detail-col', tabIndex: -1, onclick: () => this.emit('sort', k) }, t, this.sortKey === k ? h('span', { class: `sort ${this.sortDir < 0 ? 'desc' : 'asc'}`, 'aria-hidden': 'true' }) : null)));
  }
  /** Up to four pictures inside a folder, which its thumbnail shows. */
  #inside(n) { return n.computer || n.binFull !== undefined ? [] : peek(this.os.vfs, n, n.look, isShown); }
  #item(n) {
    const size = ICON_SIZE[this.mode];
    const special = n.computer ? 'computer' : n.binFull !== undefined ? (n.binFull ? 'recycle-full' : 'recycle') : iconFor(n);
    const isImage = ['thumbnails', 'filmstrip'].includes(this.mode) && n.type === 'file' && !!pictureSrc(n.content);
    const pic = h('span', { class: 'fv-icon' }, isImage ? h('img', { src: pictureSrc(n.content), alt: '', class: 'fv-thumb', draggable: false }) : icon(special, size), this.mode === 'thumbnails' && n.type === 'folder' ? h('span', { class: `fv-peek${n.look?.picture ? ' own' : ''}` }, this.#inside(n).map((k) => h('img', { src: pictureSrc(k.content), alt: '', draggable: false }))) : null, n.link ? h('span', { class: 'fv-shortcut' }, icon('shortcut', size > 20 ? 12 : 8)) : null, isShared(n) ? h('span', { class: 'fv-hand' }, icon('share-hand', size)) : null);
    const name = h('span', { class: 'fv-name' }, shownName(n));
    const el = h('div', { class: 'fv-item', role: 'option', id: `${this.el.id || (this.el.id = `fv${Math.random().toString(36).slice(2, 8)}`)}-${n.id}`, 'aria-selected': 'false', dataset: { id: n.id }, title: infoTip(this.os.vfs, n) }, pic,
      this.mode === 'tiles' ? h('span', { class: 'fv-text' }, name, h('span', { class: 'fv-sub' }, kindOf(n)), n.type === 'file' && !n.link ? h('span', { class: 'fv-sub' }, formatBytes(this.os.vfs.size(n.id))) : null, this.note?.(n) ? h('span', { class: 'fv-sub' }, this.note(n)) : null) : name);
    if (this.mode === 'details') el.append(...this.#columns().map(([id, , , num]) => h('span', { class: `fv-cell${num ? ' num' : ''}` }, this.#cell(n, id))));
    if (n.hidden) el.classList.add('hidden-file');
    if (n.type === 'folder' || isZip(n)) el.dataset.drop = n.id;
    return el;
  }
  #paint() {
    const cut = this.os.files.clipboard?.op === 'cut' ? this.os.files.clipboard.ids : [];
    for (const [id, el] of this.#items) {
      el.setAttribute('aria-selected', String(this.selection.has(id)));
      el.classList.toggle('cursor', id === this.#cursor);
      el.classList.toggle('cut', cut.includes(id));
    }
    const c = this.#items.get(this.#cursor);
    if (c) this.el.setAttribute('aria-activedescendant', c.id); else this.el.removeAttribute('aria-activedescendant');
  }
  #setCursor(id) { this.#cursor = id; this.#paint(); this.#items.get(id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }

  // ---- Selection ----
  ids() { return [...this.#items.keys()]; }
  itemEl(id) { return this.#items.get(id); }
  selected() { return [...this.selection]; }
  select(ids, { cursor } = {}) {
    this.selection = new Set(ids.filter((id) => this.#items.has(id)));
    if (cursor !== undefined || ids.length) { this.#cursor = cursor ?? ids.at(-1); if (!this.#anchor || ids.length <= 1) this.#anchor = this.#cursor; }
    this.#paint();
    this.emit('select');
  }
  selectAll() { this.select(this.ids()); }
  clear() { if (!this.selection.size) return; this.selection.clear(); this.#paint(); this.emit('select'); }
  #range(to) { const all = this.ids(), a = Math.max(0, all.indexOf(this.#anchor)), b = all.indexOf(to); return all.slice(Math.min(a, b), Math.max(a, b) + 1); }
  #click(id, e) {
    if (e.shiftKey && this.#anchor) { const keep = this.#anchor; const r = this.#range(id); this.select(modKey(e) ? [...this.selection, ...r] : r, { cursor: id }); this.#anchor = keep; }
    else if (modKey(e)) { const s = new Set(this.selection); s.has(id) ? s.delete(id) : s.add(id); this.select([...s], { cursor: id }); this.#anchor = id; }
    else this.select([id]);
  }
  #nodeAt(target) { const el = target.closest?.('.fv-item'); return el && this.el.contains(el) ? this.nodes().find((n) => n.id === el.dataset.id) : null; }

  openSelection(n) {
    const list = n ? [n] : this.nodes().filter((x) => this.selection.has(x.id));
    for (const x of list) this.onOpen(x);
  }

  // ---- Pointer ----
  #down(e) {
    if (this.editing?.contains(e.target) || e.target.closest('.detail-head')) return;
    if (this.editing) this.editing.blur();
    if (e.pointerType === 'touch') { this.#touch(e); return; }
    const node = this.#nodeAt(e.target);
    const macMenu = isMac() && e.ctrlKey && !e.metaKey;
    if (e.button !== 0 || macMenu) {
      if (node && !this.selection.has(node.id)) this.select([node.id]); else if (!node) this.clear();
      // The menu waits for the button to come up, so that the right button can drag too.
      this.#holdMenu = false;
      if (node && e.button === 2) { this.#holdMenu = true; this.#maybeDrag(e, { right: true, onClick: () => this.menuAt(node, e.clientX, e.clientY) }); }
      return;
    }
    // A click on the scrollbar is not a click on the background.
    if (!node && (e.offsetX > this.el.clientWidth || e.offsetY > this.el.clientHeight) && e.target === this.el) return;
    if (!node) { this.#marquee(e); return; }
    const was = this.selection.has(node.id);
    const alone = was && this.selection.size === 1;
    if (!was || modKey(e) || e.shiftKey) this.#click(node.id, e);
    this.#maybeDrag(e, {
      onClick: () => {
        if (settings.get('singleClick') && !modKey(e) && !e.shiftKey) { this.select([node.id]); this.openSelection(node); return; }
        if (was && !modKey(e) && !e.shiftKey) this.select([node.id]);
        // A second slow click on the name starts a rename, like the original.
        if (alone && !modKey(e) && !e.shiftKey && e.target.closest('.fv-name') && document.activeElement === this.el) {
          const off = this.scope.timeout(() => { stop(); if (this.selection.size === 1 && this.selection.has(node.id)) this.rename(node.id); }, 650);
          const cancel = () => { off(); stop(); };
          const stop = () => { document.removeEventListener('pointerdown', cancel, true); document.removeEventListener('dblclick', cancel, true); document.removeEventListener('keydown', cancel, true); };
          document.addEventListener('pointerdown', cancel, true);
          document.addEventListener('dblclick', cancel, true);
          document.addEventListener('keydown', cancel, true);
        }
      },
    });
  }

  #maybeDrag(e, { onClick, right = false } = {}) {
    const s = this.scope.child('file-drag');
    let ghost = null, target = null;
    const start = { x: e.clientX, y: e.clientY };
    const ids = () => this.selected();
    const begin = () => {
      const items = ids().map((id) => this.#items.get(id)).filter(Boolean);
      ghost = h('div', { class: 'drag-ghost', 'aria-hidden': 'true' });
      for (const it of items.slice(0, 12)) {
        const r = it.getBoundingClientRect(), c = it.cloneNode(true);
        c.removeAttribute('id');
        Object.assign(c.style, { position: 'absolute', left: `${r.left - start.x}px`, top: `${r.top - start.y}px`, width: `${r.width}px`, height: `${r.height}px`, margin: 0 });
        ghost.append(c);
      }
      ghost.classList.add(...[...this.el.classList].filter((c) => c.startsWith('mode-')), 'fileview-ghost');
      document.getElementById('overlays').append(ghost);
      document.body.classList.add('dragging');
    };
    const setTarget = (el) => { if (el === target) return; target?.classList.remove('drop-target'); target = el; target?.classList.add('drop-target'); };
    if (right) s.add(() => setTimeout(() => { this.#holdMenu = false; }, 60));
    s.add(() => { ghost?.remove(); setTarget(null); document.body.classList.remove('dragging', 'no-drop'); });
    s.on(window, 'pointermove', (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (ev.pointerType === 'mouse' && ev.buttons === 0) { s.dispose(); return; }
      if (!ghost) { if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < SLOP) return; if (!this.selection.size) return; begin(); }
      ghost.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
      const over = document.elementFromPoint(ev.clientX, ev.clientY), under = over?.closest('[data-drop]');
      document.body.classList.toggle('no-drop', !!over && !under && !this.el.contains(over));
      setTarget(under && !ids().includes(under.dataset.drop) ? under : null);
    });
    s.on(window, 'pointerup', (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const moved = !!ghost, to = target, list = ids();
      s.dispose();
      if (!moved) { onClick?.(ev); return; }
      const dest = to?.dataset.drop;
      if (right) {
        const into = dest || (this.el.contains(document.elementFromPoint(ev.clientX, ev.clientY)) ? this.folder() : null), real = list.filter((id) => this.os.vfs.has(id) && this.os.vfs.get(id).parent), { files, vfs } = this.os;
        if (!into || !real.length || !vfs.has(into)) return;
        const bin = into === TRASH, zip = vfs.get(into).type === 'file', put = (op) => files.transfer(real, into, op), sync = files.syncsInto(real, into);
        openMenu([{ label: sync ? '&Make Sync Copy' : '&Copy Here', bold: sync || modKey(ev), disabled: bin, action: () => put('copy') }, { label: '&Move Here', bold: !sync && !modKey(ev), disabled: zip || into === this.folder() || real.some((id) => vfs.get(id).system), action: () => put('move') }, { label: 'Create &Shortcuts Here', disabled: bin || zip, action: () => files.shortcutsIn(real, into) }, { sep: true }, { label: 'Cancel', action: () => {} }], { x: ev.clientX, y: ev.clientY }, { label: 'Drop menu', opener: this.el });
        return;
      }
      if (!dest || dest === this.folder()) { if (!dest || to === this.el) this.onDrop?.(list, ev.clientX - start.x, ev.clientY - start.y); return; }
      const real = list.filter((id) => this.os.vfs.has(id) && this.os.vfs.get(id).parent);
      if (real.length) this.os.files.transfer(real, dest, modKey(ev) || this.os.files.syncsInto(real, dest) ? 'copy' : 'move');
    });
    s.on(window, 'pointercancel', () => s.dispose());
    s.on(window, 'blur', () => s.dispose());
    s.on(window, 'keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); s.dispose(); } }, true);
    return s;
  }

  /** Touch: tap opens, long press shows the menu, press-and-move drags (desktop) or scrolls. */
  #touch(e) {
    const node = this.#nodeAt(e.target);
    const s = this.scope.child('touch');
    let done = false;
    const x = e.clientX, y = e.clientY;
    s.timeout(() => {
      done = true;
      s.dispose();
      if (node && !this.selection.has(node.id)) this.select([node.id]);
      this.#suppressMenu = true; // Android also sends its own contextmenu
      setTimeout(() => { this.#suppressMenu = false; }, 800);
      this.menuAt(node, x, y);
    }, LONG_PRESS);
    s.on(window, 'pointermove', (ev) => {
      if (ev.pointerId !== e.pointerId || Math.hypot(ev.clientX - x, ev.clientY - y) < 10) return;
      s.dispose();
      if (this.mode === 'desktop' && node) { if (!this.selection.has(node.id)) this.select([node.id]); this.#maybeDrag(e); }
    });
    s.on(window, 'pointerup', (ev) => { if (ev.pointerId !== e.pointerId) return; s.dispose(); if (done) return; if (node) { this.select([node.id]); this.onOpen(node); } else this.clear(); });
    s.on(window, 'pointercancel', () => s.dispose());
  }

  #marquee(e) {
    const s = this.scope.child('marquee');
    const add = modKey(e) || e.shiftKey;
    const before = add ? this.selected() : [];
    if (!add) this.clear();
    const host = this.el, hr = host.getBoundingClientRect();
    const px = (ev) => ({ x: Math.min(Math.max(ev.clientX, hr.left), hr.right) - hr.left + host.scrollLeft, y: Math.min(Math.max(ev.clientY, hr.top), hr.bottom) - hr.top + host.scrollTop });
    const from = px(e);
    const box = h('div', { class: 'marquee', 'aria-hidden': 'true' });
    const rects = [...this.#items].map(([id, el]) => { const r = el.getBoundingClientRect(); return { id, l: r.left - hr.left + host.scrollLeft, t: r.top - hr.top + host.scrollTop, r: r.right - hr.left + host.scrollLeft, b: r.bottom - hr.top + host.scrollTop }; });
    s.add(() => box.remove());
    s.on(window, 'pointermove', (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (ev.pointerType === 'mouse' && ev.buttons === 0) { s.dispose(); return; }
      const p = px(ev);
      const l = Math.min(from.x, p.x), t = Math.min(from.y, p.y), r = Math.max(from.x, p.x), b = Math.max(from.y, p.y);
      if (!box.isConnected && Math.hypot(r - l, b - t) > 3) host.append(box);
      Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
      const hit = rects.filter((q) => q.l < r && q.r > l && q.t < b && q.b > t).map((q) => q.id);
      this.select([...new Set([...before, ...hit])], { cursor: hit.at(-1) ?? this.#cursor });
    });
    for (const t of ['pointerup', 'pointercancel']) s.on(window, t, () => s.dispose());
    s.on(window, 'blur', () => s.dispose());
  }

  // ---- Menus ----
  menuAt(node, x, y) {
    if (node && !this.selection.has(node.id)) this.select([node.id]);
    if (!node) this.clear();
    openMenu(node ? this.itemMenu(node) : this.background(), { x, y }, { label: node ? shownName(node) : `${this.label} menu`, opener: this.el });
  }
  itemMenu(node) {
    const { files, vfs } = this.os;
    const ids = this.selected();
    const one = ids.length === 1;
    const real = vfs.has(node.id);
    const inBin = real && node.id !== TRASH && vfs.isInside(node.id, TRASH);
    const custom = this.extra?.(node);
    if (custom) return custom;
    if (inBin) return [
      { label: 'R&estore', bold: true, action: () => files.restore(ids) }, { sep: true },
      { label: 'Cu&t', disabled: true }, { label: '&Delete', action: () => files.remove(ids) }, { sep: true },
      { label: 'P&roperties', disabled: !ids.every((id) => vfs.has(id)), action: () => files.properties(ids) },
    ];
    const plain = (n) => n?.type === 'file' && !n.app && PLAIN.test(n.name) && isText(n.content), text = plain(node), picture = node.type === 'file' ? pictureSrc(node.content) : null;
    const program = one && node.app && !Object.keys(node.app.args || {}).length ? node.app.id : null;
    return [
      { label: picture ? 'Pre&view' : '&Open', bold: true, action: () => this.openSelection() },
      node.type === 'folder' ? { label: 'E&xplore', action: () => this.os.launch('explorer', { folder: node.id, tree: true }) } : null,
      node.type === 'folder' ? { label: 'S&earch...', action: () => this.os.launch('search', { folder: node.id }) } : null,
      text ? { label: '&Print', action: () => { for (const n of ids.map((id) => vfs.get(id)).filter(plain)) this.os.printText(n.name, n.content); } } : null,
      text || picture ? { label: '&Edit', action: () => (text ? files.edit(node) : this.os.launch('paint', { file: node.id })) } : null,
      picture ? { label: '&Print', action: () => this.os.launch('photoprint', { files: ids.filter((id) => pictureSrc(vfs.get(id)?.content)) }) } : null,
      one && node.type === 'folder' ? { label: 'Open Co&mmand Window Here', action: () => this.os.launch('cmd', { folder: node.id }) } : null,
      picture ? { label: 'Resi&ze Pictures', action: () => this.os.launch('resizer', { files: ids.filter((id) => pictureSrc(vfs.get(id)?.content)) }) } : null,
      picture ? { label: 'Make a &Web Slide Show', action: () => this.os.launch('slidewizard', { files: ids.filter((id) => pictureSrc(vfs.get(id)?.content)) }) } : null,
      node.type === 'folder' && node.briefcase && one ? { label: '&Update All', action: () => files.updateBriefcase([node.id]) } : ids.some((id) => vfs.get(id)?.twin) && briefcaseOf(vfs, node.id) ? { label: '&Update', action: () => files.updateBriefcase(ids) } : null,
      one && isZip(node) ? { label: 'E&xtract All...', action: () => this.os.launch('extract', { file: node.id }) } : null,
      one && node.type === 'file' && !node.app && !node.name.endsWith('.sys') ? files.openWithMenu(node) : null,
      picture ? { label: 'Set as Desktop &Background', action: () => this.os.wallpaper.useImage(picture) } : null,
      program ? { label: `${pinned('start').includes(program) ? 'Unp' : 'P'}&in ${pinned('start').includes(program) ? 'from' : 'to'} Start menu`, action: () => pin('start', program, !pinned('start').includes(program)) } : null,
      one && node.type === 'folder' && !node.briefcase ? { label: 'S&haring and Security...', action: () => files.properties(ids, 'sharing') } : null,
      { sep: true },
      { label: 'Se&nd To', items: () => files.sendMenu(ids, (n) => { if (n && this.os.vfs.has(n.id)) { this.el.focus(); this.select([n.id]); } }) }, { sep: true },
      { label: 'Cu&t', disabled: !!node.system, action: () => files.cut(ids) },
      { label: '&Copy', action: () => files.copy(ids) },
      node.type === 'folder' ? { label: '&Paste', disabled: !files.canPaste(node.id), action: () => files.paste(node.id) } : null,
      { sep: true },
      { label: 'Create &Shortcut', disabled: !one, action: () => files.shortcutTo(node.id) },
      { label: '&Delete', disabled: !!node.system, action: () => files.remove(ids) },
      { label: 'Rena&me', disabled: !one || !!node.system, action: () => this.rename(node.id) },
      { sep: true },
      { label: 'P&roperties', disabled: !ids.every((id) => vfs.has(id)), action: () => files.properties(ids) },
    ];
  }

  // ---- Rename ----
  rename(id) {
    const el = this.#items.get(id), node = this.os.vfs.get(id);
    if (!el || !node || this.editing) return;
    if (node.system) { this.os.dialogs.error(`Cannot rename "${node.name}". It is a system item.`, 'Rename'); return; }
    this.select([id]);
    const label = el.querySelector('.fv-name');
    const input = h('textarea', { class: 'fv-rename', rows: 1, spellcheck: false, 'aria-label': `New name for ${node.name}` });
    // With endings hidden, only the shown part is typed, and the ending stays as it was.
    const shown = shownName(node), tail = node.name.slice(shown.length); input.value = shown;
    label.hidden = true;
    label.after(input);
    this.editing = input;
    const fit = () => { input.style.height = 'auto'; input.style.height = `${input.scrollHeight + 2}px`; };
    let finished = false;
    const finish = () => { finished = true; this.editing = null; input.remove(); label.hidden = false; const stale = this.#stale; this.#stale = false; if (stale) this.render(); };
    const commit = async (keepFocus) => {
      if (finished) return;
      const value = input.value.replace(/[\r\n]+/g, ' ');
      if (value.trim() === shown || !this.os.vfs.has(id)) { finish(); if (keepFocus) this.el.focus({ preventScroll: true }); return; }
      finished = true;
      this.editing = null;
      const err = this.os.files.rename(id, value.trim() && tail ? value.trim() + tail : value);
      this.editing = input;
      if (!err) { finish(); this.render(); if (keepFocus) this.el.focus({ preventScroll: true }); return; }
      await this.os.dialogs.error(err, 'Error Renaming File or Folder');
      if (!input.isConnected) { this.editing = null; return; }
      if (!value.trim()) { finish(); return; }
      finished = false;
      input.focus();
      input.select();
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); commit(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); this.el.focus({ preventScroll: true }); }
      else if (e.key === 'Tab') { e.preventDefault(); commit(true); }
    });
    input.addEventListener('input', fit);
    input.addEventListener('blur', () => { if (!finished) commit(false); });
    for (const t of ['pointerdown', 'dblclick', 'contextmenu']) input.addEventListener(t, (e) => e.stopPropagation());
    input.focus();
    const [base, ext] = splitName(node.name);
    input.setSelectionRange(0, node.type === 'file' && ext ? base.length : shown.length);
    fit();
  }

  // ---- Keyboard ----
  #near(dir) {
    const cur = this.#items.get(this.#cursor);
    if (!cur) return this.ids()[0];
    const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = null, score = Infinity;
    for (const [id, el] of this.#items) {
      if (id === this.#cursor) continue;
      const r = el.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
      const [along, across] = { ArrowRight: [dx, dy], ArrowLeft: [-dx, dy], ArrowDown: [dy, dx], ArrowUp: [-dy, dx] }[dir];
      if (along < 4) continue;
      const s = along + Math.abs(across) * 3;
      if (s < score) { score = s; best = id; }
    }
    return best;
  }
  #key(e) {
    if (e.target !== this.el) return;
    const { files } = this.os;
    const mod = modKey(e), k = e.key;
    let used = true;
    if (k.startsWith('Arrow') && !e.altKey) this.#moveTo(this.#near(k), e);
    else if (k === 'Home') this.#moveTo(this.ids()[0], e);
    else if (k === 'End') this.#moveTo(this.ids().at(-1), e);
    else if (k === 'Enter' && !e.altKey) this.openSelection();
    else if (k === 'Enter' && e.altKey && this.selection.size && this.selected().every((id) => this.os.vfs.has(id))) files.properties(this.selected());
    else if (k === ' ' && !this.#typed) { if (this.#cursor) { if (mod) this.#click(this.#cursor, e); else this.select([this.#cursor]); } }
    else if (k === 'F2') { if (this.selection.size === 1) this.rename(this.selected()[0]); }
    else if (modKey(e) && k.toLowerCase() === 'z' && !e.shiftKey && !e.altKey) files.undo();
    else if (k === 'Delete' || (k === 'Backspace' && e.metaKey)) files.remove(this.selected(), { forever: e.shiftKey });
    else if (k === 'F5') { this.render(true); this.emit('refresh'); }
    else if (k === 'Escape') this.clear();
    else if (k === 'ContextMenu' || (k === 'F10' && e.shiftKey)) {
      const el = this.#items.get(this.#cursor), sel = this.selection.has(this.#cursor);
      const r = (sel && el ? el : this.el).getBoundingClientRect();
      this.menuAt(sel ? this.nodes().find((n) => n.id === this.#cursor) : null, r.left + Math.min(30, r.width / 2), r.top + Math.min(30, r.height / 2));
    } else if (mod && !e.altKey && k.toLowerCase() === 'a') this.selectAll();
    else if (mod && !e.altKey && k.toLowerCase() === 'c') { if (this.selection.size) files.copy(this.selected()); }
    else if (mod && !e.altKey && k.toLowerCase() === 'x') { const ids = this.selected().filter((id) => !this.os.vfs.get(id)?.system); if (ids.length) files.cut(ids); }
    else if (mod && !e.altKey && k.toLowerCase() === 'v' && this.folder()) files.paste(this.folder()).then((made) => made.length && this.select(made));
    else if (k.length === 1 && !mod && !e.altKey) this.#type(k);
    else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); }
  }
  #moveTo(id, e) {
    if (!id) return;
    if (e.shiftKey) { const keep = this.#anchor || id; this.#anchor = keep; const r = this.#range(id); this.select(r, { cursor: id }); this.#anchor = keep; }
    else if (modKey(e)) this.#cursor = id;
    else this.select([id]);
    this.#setCursor(id);
  }
  #type(ch) {
    const now = performance.now();
    this.#typed = now - this.#typedAt > 900 ? ch : this.#typed + ch;
    this.#typedAt = now;
    this.scope.timeout(() => { if (performance.now() - this.#typedAt > 880) this.#typed = ''; }, 900);
    const all = this.nodes().slice().sort((a, b) => this.ids().indexOf(a.id) - this.ids().indexOf(b.id));
    const q = this.#typed.toLowerCase();
    const from = all.findIndex((n) => n.id === this.#cursor) + (q.length === 1 ? 1 : 0);
    const hit = [...all.slice(from), ...all.slice(0, from)].find((n) => n.name.toLowerCase().startsWith(q));
    if (hit) { this.select([hit.id]); this.#setCursor(hit.id); } else if (q.length === 1) play('click');
  }
}
