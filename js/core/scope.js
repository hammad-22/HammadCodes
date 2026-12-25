// A Scope owns every listener, timer and animation frame an app creates.
// Disposing it releases all of them, which is what keeps windows leak-free.

export const live = { scopes: 0, listeners: 0, timers: 0, frames: 0 };

export class Scope {
  #cleanups = new Set();
  disposed = false;
  constructor(name = '') { this.name = name; live.scopes++; }

  /** Register a cleanup. Returns a function that runs it early. */
  add(fn) {
    if (this.disposed) { fn(); return () => {}; }
    const run = () => { if (this.#cleanups.delete(run)) fn(); };
    this.#cleanups.add(run);
    return run;
  }

  on(target, type, fn, opts) {
    if (this.disposed) return () => {};
    if (typeof target.addEventListener !== 'function') return this.add(target.on(type, fn)); // Emitter
    target.addEventListener(type, fn, opts);
    live.listeners++;
    return this.add(() => { target.removeEventListener(type, fn, opts); live.listeners--; });
  }

  timeout(fn, ms) {
    if (this.disposed) return () => {};
    live.timers++;
    const cancel = this.add(() => { clearTimeout(id); live.timers--; });
    const id = setTimeout(() => { cancel(); fn(); }, ms);
    return cancel;
  }

  interval(fn, ms) {
    if (this.disposed) return () => {};
    live.timers++;
    const id = setInterval(fn, ms);
    return this.add(() => { clearInterval(id); live.timers--; });
  }

  /** Repeating animation frame loop; fn(now) returns false to stop. */
  loop(fn) {
    if (this.disposed) return () => {};
    live.frames++;
    let id = 0;
    const stop = this.add(() => { cancelAnimationFrame(id); live.frames--; });
    const tick = (now) => { id = requestAnimationFrame(tick); if (fn(now) === false) stop(); };
    id = requestAnimationFrame(tick);
    return stop;
  }

  child(name) {
    const c = new Scope(name);
    const off = this.add(() => c.dispose());
    c.add(() => this.#cleanups.delete(off));
    return c;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const fn of [...this.#cleanups].reverse()) { try { fn(); } catch (err) { console.error(`cleanup failed in ${this.name}`, err); } }
    this.#cleanups.clear();
    live.scopes--;
  }
}
