// Full Screen for one window: only what it holds. The browser around this desktop
// steps aside too, where it can.

/** Returns a function that turns it on, off, or over. `told(on)` hears about each change. */
export function fullScreenOf(win, told = () => {}) {
  const s = win.scope; let whole = null;
  const turn = (on = !whole) => {
    if (on === !!whole) return; win.el.classList.toggle('web-full', on);
    if (on) { whole = { max: win.maximized }; if (!win.maximized) win.setMaximized(true); document.documentElement.requestFullscreen?.().then(() => { if (whole) whole.asked = true; }, () => {}); } else { const { max, asked } = whole; whole = null; if (!max && win.maximized) win.setMaximized(false); if (asked && document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    told(on);
  };
  s.on(document, 'fullscreenchange', () => { if (whole?.asked && !document.fullscreenElement) turn(false); }); s.add(() => { if (whole) turn(false); });
  return turn;
}
