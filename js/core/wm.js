// The window manager. It knows geometry, focus, stacking and modality.
// It knows nothing about any particular app.
import { h, clamp, Emitter, focusables, reducedMotion, isMac } from './util.js';
import { Scope } from './scope.js';
import { icon } from './icons.js';
import { menuBar, openMenu } from './menu.js';
import { play } from './sound.js';

const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const KEEP = 72; // pixels of title bar that must stay reachable

const topOf = (w) => { while (w.owner) w = w.owner; return w; };

export class WindowManager extends Emitter {
  windows = [];
  #order = []; // back to front
  #seq = 0;
  #cascade = 0;
  #shown = null;
  #compact;
  active = null;
  desk = 0; // which desktop is in view, when there are several
  shared = false; // list the windows of every desktop
  motion = true;
  dragFull = true; // off: only an outline moves until the button is let go

  constructor(root) {
    super();
    this.root = root;
    this.#compact = matchMedia('(max-width: 640px), (max-height: 460px)');
    const refit = () => { document.documentElement.classList.toggle('compact', this.compact); for (const w of this.windows) w.refit(); };
    this.#compact.addEventListener('change', refit);
    new ResizeObserver(refit).observe(root);
    refit();
  }
  get compact() { return this.#compact.matches; }
  area() { return { w: this.root.clientWidth, h: this.root.clientHeight }; }
  titleBarHeight() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--title-h')) || 30; }

  create(opts) { const w = new Win(this, ++this.#seq, opts); w.desk = this.desk; w.veil(); this.windows.push(w); this.#order.push(w); this.#restack(); this.emit('open', w); this.emit('change'); return w; }

  nextOrigin(w, hh) {
    const a = this.area();
    const step = this.titleBarHeight() + 4;
    const cx = Math.max(0, (a.w - w) / 2), cy = Math.max(0, (a.h - hh) / 2.6);
    const n = this.#cascade++ % 8;
    return { x: clamp(cx - 70 + n * step, 0, Math.max(0, a.w - w)), y: clamp(cy - 50 + n * step, 0, Math.max(0, a.h - hh)) };
  }

  #restack() {
    const base = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--z-windows'), 10) || 100;
    const sorted = [...this.#order.filter((w) => !w.topmost), ...this.#order.filter((w) => w.topmost)];
    sorted.forEach((w, i) => { w.el.style.zIndex = base + i; });
  }
  /** Windows from front to back. */
  stack() { return [...this.#order].reverse(); }

  // ---- Several desktops ----
  /** Whether a window is on the desktop in view. The windows it owns go where it goes. */
  here(w) { const t = topOf(w); return t.toolWindow || t.desk === this.desk; }
  /** The windows the taskbar and Alt+Tab offer. */
  listed(w) { return this.shared || this.here(w); }
  /** Brings another desktop into view. `next` picks up its front window. */
  switchDesk(n, { next = true } = {}) {
    if (n === this.desk) return;
    this.desk = n; this.#shown = null;
    for (const w of this.windows) { w.veil(); if (!w.el.hidden) w.refit(); }
    this.emit('desk', n);
    if (next && !(this.active && this.here(this.active))) this.activateNext(null);
    this.emit('change');
  }
  sendToDesk(win, n) {
    const t = topOf(win); if (t.desk === n) return;
    t.desk = n; for (const w of this.windows) w.veil();
    if (this.active && !this.here(this.active)) this.activateNext(null);
    this.emit('change');
  }
  /** Back to one desktop, with every window on it. */
  gather() { for (const w of this.windows) w.desk = 0; if (this.desk) this.switchDesk(0, { next: false }); else for (const w of this.windows) w.veil(); this.emit('change'); }

  activate(win, { raise: lift = true } = {}) {
    if (win && win.closed) return;
    if (win && lift) {
      const raise = (w) => { this.#order = this.#order.filter((x) => x !== w); this.#order.push(w); };
      const family = [];
      for (let w = win; w; w = w.owner) family.unshift(w);
      // Windows that belong to one another rise together, and an owned one always stays above its owner.
      const under = (w, top) => { for (let o = w.owner; o; o = o.owner) if (o === top) return true; return false; };
      const rest = this.#order.filter((w) => !family.includes(w) && under(w, family[0]));
      [family[0], ...rest.filter((w) => !under(w, win)), ...family.slice(1), ...rest.filter((w) => under(w, win))].forEach(raise);
      this.#restack();
      if (!win.minimized) this.#shown = null;
    }
    if (this.active === win) return;
    const prev = this.active;
    this.active = win;
    if (prev && !prev.closed) { prev.el.classList.remove('active'); prev.emit('blur'); }
    if (win) { win.el.classList.add('active'); win.emit('focus'); }
    this.emit('change');
  }

  activateNext(except) {
    const next = this.stack().find((w) => w !== except && !topOf(w).minimized && !w.closed && !w.closing && this.here(w));
    if (next) next.focus();
    else { this.activate(null); this.emit('idle'); }
  }

  forget(win) {
    this.windows = this.windows.filter((w) => w !== win);
    this.#order = this.#order.filter((w) => w !== win);
    this.emit('close', win);
    if (this.active === win) { this.active = null; if (win.owner && !win.owner.closed && !win.owner.minimized) win.owner.focus(); else this.activateNext(win); }
    this.emit('change');
  }

  /** Top-level windows, in the order they were opened: what the taskbar shows. */
  topLevel() { return this.windows.filter((w) => !w.owner && !w.toolWindow); }

  toggleDesktop() {
    if (this.#shown) {
      const list = this.#shown.filter((w) => !w.closed && w.minimized);
      this.#shown = null;
      list.forEach((w) => w.restore({ quiet: true }));
      if (list.length) return;
    }
    const list = this.stack().reverse().filter((w) => !w.owner && !w.minimized && this.here(w));
    list.forEach((w) => w.minimize({ quiet: true }));
    this.#shown = list;
    this.activate(null);
    this.emit('idle');
  }

  #arrangeable() { return this.stack().reverse().filter((w) => !w.owner && !w.minimized && w.resizable && this.here(w)); }
  cascadeAll() {
    const step = this.titleBarHeight() + 2;
    const a = this.area();
    const per = Math.max(1, Math.floor((a.h * 0.45) / step));
    this.#arrangeable().forEach((w, i) => {
      w.setMaximized(false);
      const k = i % per;
      w.setRect({ x: k * step + Math.floor(i / per) * 40, y: k * step, w: Math.min(w.preferred.w, a.w * 0.75), h: Math.min(w.preferred.h, a.h * 0.75) });
    });
  }
  /** dir 'h' stacks wide windows, 'v' places tall ones side by side. */
  tile(dir) {
    const list = this.#arrangeable();
    if (!list.length) return;
    const a = this.area();
    const n = list.length;
    const lines = n < 4 ? 1 : Math.ceil(Math.sqrt(n));
    let k = 0;
    for (let line = 0; line < lines; line++) {
      const count = Math.floor(n / lines) + (line < n % lines ? 1 : 0);
      for (let j = 0; j < count; j++) {
        const w = list[k++];
        w.setMaximized(false);
        const long = { p: j / count, s: 1 / count }, cross = { p: line / lines, s: 1 / lines };
        const [x, y] = dir === 'h' ? [cross, long] : [long, cross];
        w.setRect({ x: a.w * x.p, y: a.h * y.p, w: a.w * x.s, h: a.h * y.s });
      }
    }
  }
  minimizeAll() { for (const w of this.topLevel()) if (this.here(w)) w.minimize({ quiet: true }); this.activate(null); this.emit('idle'); }
}

export class Win extends Emitter {
  closed = false;
  closing = false;
  minimized = false;
  maximized = false;
  /** Async hook: return false to keep the window open. */
  beforeClose = null;
  /** True when closing would lose work; Task Manager uses it to warn. */
  unsaved = () => false;
  children = new Set();
  #lastFocus = null;
  #keys = null;
  #menubar = null;
  #shaped = null;

  constructor(wm, id, o) {
    super();
    Object.assign(this, { wm, id, appId: o.appId || null, title: o.title || '', iconName: o.icon || 'file', group: o.group || o.title, owner: o.owner || null, modal: !!o.modal, topmost: !!o.topmost, toolWindow: !!o.toolWindow });
    this.resizable = o.resizable !== false; this.born = Date.now();
    this.maximizable = o.maximizable ?? this.resizable;
    this.minimizable = o.minimizable ?? !this.modal;
    this.min = { w: o.minWidth || 160, h: o.minHeight || 80 };
    this.scope = new Scope(`window ${id} ${this.appId || this.title}`);
    this.#build(o);

    const a = wm.area();
    this.preferred = { w: o.width || 0, h: o.height || 0 };
    wm.root.append(this.el);
    if (!o.width || !o.height) { // size to content
      if (o.width) this.el.style.width = `${o.width}px`;
      this.auto = true;
      this.autoWidth = !o.width;
      const r = this.el.getBoundingClientRect();
      this.rect = { x: 0, y: 0, w: o.width || r.width, h: r.height };
    } else this.rect = { x: 0, y: 0, w: Math.min(o.width, Math.max(this.min.w, a.w)), h: Math.min(o.height, Math.max(this.min.h, a.h)) };
    if (o.x !== undefined) Object.assign(this.rect, { x: o.x, y: o.y });
    else if (!this.modal) Object.assign(this.rect, wm.nextOrigin(this.rect.w, this.rect.h));
    this.refit();
    if (this.owner) { this.owner.children.add(this); if (this.modal) this.owner.block(true); }
  }

  #build(o) {
    const tid = `win-title-${this.id}`;
    this.titleEl = h('h2', { class: 'title-text', id: tid }, this.title);
    this.iconBtn = h('button', { type: 'button', class: 'title-icon', 'aria-label': 'System menu', 'aria-haspopup': 'menu', tabIndex: -1 }, icon(this.iconName, 16));
    const ctl = (name, label, fn, enabled = true) => h('button', { type: 'button', class: `title-btn title-${name}`, 'aria-label': label, title: label, disabled: !enabled, onclick: (e) => { e.stopPropagation(); fn(); } }, h('span', { class: `glyph glyph-${name}`, 'aria-hidden': 'true' }));
    this.maxBtn = ctl('max', 'Maximize', () => this.toggleMaximize(), this.maximizable);
    const controls = h('div', { class: 'title-controls' },
      this.minimizable && !o.sheet ? ctl('min', 'Minimize', () => this.minimize()) : null,
      this.minimizable && !o.sheet ? this.maxBtn : null,
      ctl('close', 'Close', () => this.close()));
    this.titlebar = h('header', { class: 'titlebar' }, this.modal ? null : this.iconBtn, this.titleEl, controls);
    this.body = h('div', { class: 'window-body' });
    this.frame = h('div', { class: 'window-frame' }, this.titlebar, this.body);
    this.el = h('section', { class: `window${this.modal ? ' modal' : ''}${this.resizable ? '' : ' fixed'}`, role: 'dialog', 'aria-labelledby': tid, 'aria-modal': this.modal ? 'true' : null, tabIndex: -1, dataset: { win: this.id, app: this.appId || '' } }, this.frame);
    if (this.resizable) for (const e of EDGES) this.el.append(h('div', { class: `edge edge-${e}`, dataset: { edge: e }, 'aria-hidden': 'true' }));

    const s = this.scope;
    s.on(this.el, 'pointerdown', () => { if (!this.blocked) this.#activateFromPointer(); }, true);
    s.on(this.el, 'focusin', (e) => { if (this.closed || this.blocked) return; if (e.target !== this.el && !this.titlebar.contains(e.target) && !e.target.closest('.menubar')) this.#lastFocus = e.target; if (this.wm.active !== this) this.wm.activate(this); });
    s.on(this.titlebar, 'pointerdown', (e) => { if (e.button === 0 && !e.target.closest('button')) this.#drag(e, null); });
    s.on(this.titlebar, 'dblclick', (e) => { if (!e.target.closest('button') && this.maximizable) this.toggleMaximize(); });
    s.on(this.titlebar, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); this.systemMenu({ x: e.clientX, y: e.clientY }); });
    s.on(this.iconBtn, 'click', (e) => { if (e.detail < 2) this.systemMenu({ anchor: this.titlebar, side: 'below' }); });
    s.on(this.iconBtn, 'dblclick', () => this.close());
    s.on(this.el, 'pointerdown', (e) => { const edge = e.target.dataset?.edge; if (edge && e.button === 0) this.#drag(e, edge); });
    s.on(this.el, 'keydown', (e) => this.#onKey(e));
  }

  #activateFromPointer() {
    this.wm.activate(this);
    // Clicking bare chrome should still move keyboard focus into this window.
    setTimeout(() => { if (!this.closed && this.wm.active === this && !this.el.contains(document.activeElement) && !document.querySelector('.menu')) this.#focusInside(); });
  }

  #onKey(e) {
    if (e.key === 'Tab' && this.modal) {
      const list = focusables(this.el);
      if (!list.length) { e.preventDefault(); return; }
      const i = list.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : i === list.length - 1 || i < 0) { e.preventDefault(); list.at(e.shiftKey ? -1 : 0).focus(); }
      return;
    }
    if (!this.#keys || e.defaultPrevented) return;
    const combo = comboOf(e);
    const fn = this.#keys[combo];
    if (fn && fn(e) !== false) { e.preventDefault(); e.stopPropagation(); }
  }
  /** Register accelerators: { 'Mod+S': fn, 'F3': fn }. Return false to let the key through. */
  keys(map) { this.#keys = { ...this.#keys, ...map }; }

  setMenu(spec) {
    const bar = menuBar(spec, this.scope, this.menuClass); if (this.branded) bar.append(h('span', { class: 'menu-flag', 'aria-hidden': 'true' }, icon('logo', 24)));
    if (this.#menubar) this.#menubar.replaceWith(bar); else this.titlebar.after(bar);
    this.#menubar = bar;
    return bar;
  }
  /** The flag at the end of the menu bar waves while something is on its way. Windows with `branded` set have one. */
  wave(on) { this.#menubar?.querySelector('.menu-flag')?.classList.toggle('waving', on); }
  get menubar() { return this.#shaped ? null : this.#menubar; }
  /** Drops the frame of a window that draws its own outline and is moved by `handle`. shape(null) brings the frame back. */
  shape(handle) {
    if (this.#shaped) { Object.assign(this, this.#shaped.was); this.#shaped.scope.dispose(); this.#shaped = null; }
    this.el.classList.toggle('shaped', !!handle);
    if (!handle) return;
    const scope = this.scope.child('shape');
    this.#shaped = { scope, was: { maximizable: this.maximizable, resizable: this.resizable } };
    this.maximizable = this.resizable = false;
    scope.on(handle, 'pointerdown', (e) => { if (e.button === 0 && !e.target.closest('button, input, select, a')) this.#drag(e, null); });
  }
  setTitle(t) { this.title = t; this.titleEl.textContent = t; this.wm.emit('change'); }
  setIcon(name) { this.iconName = name; this.iconBtn.replaceChildren(icon(name, 16)); this.wm.emit('change'); }

  // ---- Geometry ----
  /** Keep the window at least partly reachable, whatever the viewport does. */
  #clampRect(r) {
    const a = this.wm.area();
    const w = Math.max(this.min.w, r.w), hh = Math.max(this.min.h, r.h);
    const keep = Math.min(KEEP, w);
    return { w, h: hh, x: clamp(r.x, keep - w, Math.max(0, a.w - keep)), y: clamp(r.y, 0, Math.max(0, a.h - this.wm.titleBarHeight())) };
  }
  setRect(r) { this.rect = this.#clampRect({ ...this.rect, ...r }); if (r.h !== undefined || r.w !== undefined) this.auto = false; this.#paint(); }
  #paint() {
    const s = this.el.style, { x, y, w, h: hh } = this.rect;
    s.left = `${Math.round(x)}px`;
    s.top = `${Math.round(y)}px`;
    s.width = `${Math.round(w)}px`;
    s.height = this.auto ? '' : `${Math.round(hh)}px`;
    this.emit('resize');
  }
  refit() {
    if (this.closed) return;
    this.el.classList.toggle('filled', this.wm.compact && this.resizable);
    const area = this.wm.area();
    if (this.auto) { // follow the content, never past the screen
      const s = this.el.style;
      if (this.autoWidth) { s.width = 'max-content'; this.rect.w = Math.min(area.w, Math.ceil(this.el.getBoundingClientRect().width)); s.width = `${this.rect.w}px`; } else this.rect.w = Math.min(area.w, this.preferred.w);
      s.height = '';
      this.rect.h = this.el.offsetHeight || this.rect.h;
    } else if (!this.resizable) Object.assign(this.rect, { w: Math.min(area.w, this.preferred.w), h: Math.min(area.h, this.preferred.h * (this.wm.compact ? 1.300 : 1)) });
    if (this.modal && !this.moved) this.center(); else this.setRect({ x: this.rect.x, y: this.rect.y });
    if (this.wm.compact && !this.resizable && !this.modal) this.center();
  }
  center() {
    const a = this.wm.area();
    const w = Math.min(this.rect.w, a.w);
    const hh = this.auto ? this.el.offsetHeight : this.rect.h;
    this.setRect({ x: Math.max(0, (a.w - w) / 2), y: Math.max(0, (a.h - hh) / 2.4) });
  }

  #drag(e, edge) {
    if (this.maximized || this.el.classList.contains('filled') || this.blocked) return;
    e.preventDefault();
    const start = { ...this.rect, h: this.el.offsetHeight }, sx = e.clientX, sy = e.clientY;
    const target = edge ? e.target : e.currentTarget;
    const s = this.scope.child('drag');
    try { target.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    document.body.classList.add('dragging');
    s.add(() => { document.body.classList.remove('dragging'); this.el.classList.remove('moving'); try { target.releasePointerCapture(e.pointerId); } catch { /* released */ } });
    this.el.classList.add('moving');
    let next = null, line = null;
    const put = this.wm.dragFull ? (r) => this.setRect(r) : (r) => {
      next = r; const c = this.#clampRect({ ...this.rect, ...r }); if (!line) { line = h('div', { class: 'drag-outline', 'aria-hidden': 'true' }); this.el.after(line); s.add(() => line.remove()); }
      Object.assign(line.style, { left: `${Math.round(c.x)}px`, top: `${Math.round(c.y)}px`, width: `${Math.round(c.w)}px`, height: `${Math.round(r.h ?? start.h)}px`, zIndex: this.el.style.zIndex });
    };
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (ev.pointerType === 'mouse' && ev.buttons === 0) { const r = next; s.dispose(); if (r) this.setRect(r); return; } // released outside the page
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!edge) { if (dx || dy) this.moved = true; put({ x: start.x + dx, y: start.y + dy }); } else this.#resize(start, edge, dx, dy, put);
    };
    s.on(target, 'pointermove', move);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) s.on(target, t, () => { const r = next; s.dispose(); if (r) this.setRect(r); });
    s.on(window, 'blur', () => s.dispose());
    s.on(window, 'keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); this.setRect(start); s.dispose(); } }, true);
  }
  #resize(start, edge, dx, dy, put = (r) => this.setRect(r)) {
    const a = this.wm.area();
    let { x, y, w, h: hh } = start;
    if (edge.includes('e')) w = Math.max(this.min.w, start.w + dx);
    if (edge.includes('s')) hh = clamp(start.h + dy, this.min.h, Math.max(this.min.h, a.h - start.y));
    if (edge.includes('w')) { w = Math.max(this.min.w, start.w - dx); x = start.x + start.w - w; }
    if (edge.includes('n')) { const top = clamp(start.y + dy, 0, start.y + start.h - this.min.h); hh = start.y + start.h - top; y = top; }
    this.auto = false;
    this.moved = true;
    put({ x, y, w, h: hh });
  }
  /** Keyboard move or size, started from the system menu. */
  #keyboardMode(mode) {
    const start = { ...this.rect, h: this.el.offsetHeight };
    const s = this.scope.child(mode);
    this.el.classList.add('key-mode');
    this.el.focus();
    s.add(() => this.el.classList.remove('key-mode'));
    this.wm.emit('announce', mode === 'move' ? 'Move window: use the arrow keys, then Enter.' : 'Size window: use the arrow keys, then Enter.');
    s.on(window, 'keydown', (e) => {
      const step = e.shiftKey ? 2 : 16;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (d) { const r = this.rect; if (mode === 'move') { this.moved = true; this.setRect({ x: r.x + d[0], y: r.y + d[1] }); } else this.#resize({ ...r, h: this.el.offsetHeight }, 'se', d[0], d[1]); }
      else if (e.key === 'Escape') { this.setRect(start); s.dispose(); }
      else if (e.key === 'Enter') s.dispose();
      e.preventDefault();
      e.stopPropagation();
    }, true);
    s.on(window, 'pointerdown', () => s.dispose(), true);
    s.on(this, 'blur', () => s.dispose());
  }

  // ---- State ----
  /** Shows or hides the window, by whether it is minimized or on another desktop. */
  veil() { this.el.hidden = topOf(this).minimized || !this.wm.here(this); }
  focus({ raise = true } = {}) {
    if (this.closed) return;
    if (!this.wm.here(this)) this.wm.switchDesk(topOf(this).desk, { next: false });
    const modal = [...this.children].reverse().find((c) => c.modal && !c.closed);
    if (this.minimized) this.restore({ focus: !modal });
    if (modal) { modal.focus(); return; }
    this.wm.activate(this, { raise });
    this.#focusInside();
  }
  #focusInside() {
    if (this.el.contains(document.activeElement) && document.activeElement !== this.el && !this.titlebar.contains(document.activeElement)) return;
    const last = this.#lastFocus;
    const target = last?.isConnected && this.el.contains(last) && last.getClientRects().length && !last.disabled ? last : this.body.querySelector('[data-autofocus]') || focusables(this.body)[0] || this.el;
    target.focus({ preventScroll: true });
  }
  block(on) {
    this.blocked = on;
    this.frame.inert = on;
    if (on) {
      this.shade = h('div', { class: 'window-shade' });
      this.shade.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.focus(); [...this.children].reverse().find((c) => c.modal)?.flash(); });
      this.el.append(this.shade);
    } else { this.shade?.remove(); this.shade = null; }
  }
  flash() {
    play('ding');
    if (reducedMotion()) return;
    this.titlebar.animate([{ filter: 'none' }, { filter: 'saturate(.3) brightness(1.3)' }, { filter: 'none' }], { duration: 120, iterations: 3 });
  }

  /** XP-style zoom: a title-bar ghost flies between the window and its button. */
  #ghost(toTaskbar) {
    if (reducedMotion() || !this.wm.motion) return;
    const btn = this.wm.taskButton?.(this);
    if (!btn) return;
    const a = this.el.getBoundingClientRect(), b = btn.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const g = h('div', { class: 'window-ghost', 'aria-hidden': 'true' }, this.title);
    document.getElementById('overlays').append(g);
    const f = (r) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
    const frames = [{ ...f(a), opacity: 0.95 }, { ...f(b), opacity: 0.55 }];
    const anim = g.animate(toTaskbar ? frames : frames.reverse(), { duration: 190, easing: 'ease-in-out' });
    anim.onfinish = anim.oncancel = () => g.remove();
  }
  minimize({ quiet = false } = {}) {
    if (this.minimized || this.closed || this.owner || !this.minimizable) return;
    if (!quiet) { this.#ghost(true); play('minimize'); }
    this.minimized = true;
    for (const w of this.wm.windows) w.veil();
    this.emit('minimize');
    if (!quiet) this.wm.activateNext(this);
    this.wm.emit('change');
  }
  restore({ quiet = false, focus = true } = {}) {
    if (this.closed) return;
    if (this.minimized) {
      this.minimized = false;
      for (const w of this.wm.windows) w.veil();
      if (!quiet) { this.#ghost(false); play('restore'); }
      this.refit();
      this.emit('restore');
      this.wm.emit('change');
      if (focus) this.focus();
    } else if (this.maximized) { this.setMaximized(false); play('restore'); }
  }
  toggleMaximize() { if (!this.maximizable || this.closed) return; this.setMaximized(!this.maximized); play(this.maximized ? 'restore' : 'minimize'); }
  setMaximized(on) {
    if (this.maximized === on || (on && !this.maximizable)) return;
    this.maximized = on;
    this.el.classList.toggle('maximized', on);
    this.maxBtn.setAttribute('aria-label', on ? 'Restore' : 'Maximize');
    this.maxBtn.title = on ? 'Restore' : 'Maximize';
    this.maxBtn.firstChild.className = `glyph glyph-${on ? 'restore' : 'max'}`;
    this.#paint();
    this.wm.emit('change');
  }

  systemMenuItems() {
    const free = !this.maximized && !this.minimized && !this.el.classList.contains('filled');
    return [
      { label: '&Restore', disabled: !this.minimized && !this.maximized, action: () => this.restore() },
      { label: '&Move', disabled: !free, action: () => { this.focus(); this.#keyboardMode('move'); } },
      { label: '&Size', disabled: !free || !this.resizable, action: () => { this.focus(); this.#keyboardMode('size'); } },
      { label: 'Mi&nimize', disabled: this.minimized || !this.minimizable, action: () => this.minimize() },
      this.wm.moveMenu?.(this),
      { label: 'Ma&ximize', disabled: this.maximized || !this.maximizable, action: () => { if (this.minimized) this.restore(); this.setMaximized(true); } },
      { sep: true },
      { label: '&Close', bold: true, shortcut: isMac() ? '⌃⌥Q' : 'Alt+F4', disabled: this.blocked, action: () => this.close() },
      ...(this.extraItems?.() || []),
    ];
  }
  systemMenu(where) { if (!this.blocked) openMenu(this.systemMenuItems(), where, { label: `${this.title} system menu` }); }

  // ---- Closing ----
  /** Ask to close. Resolves true when the window is gone. */
  async close() {
    if (this.closed) return true;
    if (this.closing) return false; // a prompt is already up
    if (this.blocked) { this.focus(); [...this.children].at(-1)?.flash(); return false; }
    this.closing = true;
    try {
      if (this.beforeClose && (await this.beforeClose()) === false) { this.closing = false; return false; }
    } catch (err) { console.error('close hook failed', err); }
    this.destroy();
    return true;
  }
  /** Close without asking. */
  destroy() {
    if (this.closed) return;
    for (const c of [...this.children]) c.destroy();
    this.closed = true;
    this.emit('close');
    if (this.owner) { this.owner.children.delete(this); if (this.modal && ![...this.owner.children].some((c) => c.modal)) this.owner.block(false); }
    this.scope.dispose();
    this.el.remove();
    this.#lastFocus = null;
    this.wm.forget(this);
  }
}

/** "Mod+Shift+S": Mod is Ctrl on Windows/Linux and Command (or Ctrl) on a Mac. */
export function comboOf(e) {
  const k = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return `${e.ctrlKey || e.metaKey ? 'Mod+' : ''}${e.altKey ? 'Alt+' : ''}${e.shiftKey && (e.key.length > 1 || /[a-z]/i.test(e.key)) ? 'Shift+' : ''}${k}`;
}
