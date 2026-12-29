// The workgroup: every tab or window of this browser that has this Windows open.
// They find each other over a BroadcastChannel, which never leaves the browser.
import { Emitter } from './util.js';
import { settings } from './settings.js';
import { guest, user } from './storage.js';

const NAME = 'xp-workgroup', str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
export class Neighbors extends Emitter {
  constructor({ Channel = globalThis.BroadcastChannel, id = Math.random().toString(36).slice(2, 12), base = () => settings.get('computerName'), born = Date.now(), disk = '' } = {}) {
    super(); this.id = id; this.base = base; this.born = born; this.disk = disk; this.others = new Map(); this.n = 1; this.waiting = new Map();
    try { this.channel = Channel ? new Channel(NAME) : null; } catch { this.channel = null; } if (this.channel) this.channel.onmessage = (e) => this.#hear(e.data); this.#say({ type: 'hello' });
  }
  /** What this window is called: the first has the computer's name, the next ones a number after it. */
  get name() { return this.nameOf(this.n); }
  nameOf(n, base = this.base()) { return n > 1 ? `${base}-${n}` : base; }
  list() { return [...this.others].map(([id, o]) => ({ id, name: this.nameOf(o.n, o.base), since: o.since })).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })); }
  #say(m) { try { this.channel?.postMessage({ ...m, id: this.id, n: this.n, base: this.base(), born: this.born }); } catch { /* closing */ } }
  /** Two windows with the same number: the one that opened later takes the next free one. */
  #settle() { const used = new Set([...this.others.values()].map((o) => o.n)); if (![...this.others].some(([id, o]) => o.n === this.n && (o.born < this.born || (o.born === this.born && id < this.id)))) return; let n = 1; while (used.has(n)) n++; this.n = n; this.#say({ type: 'here' }); }
  #hear(m) {
    if (this.away || !m || typeof m !== 'object' || !str(m.id, 20) || m.id === this.id) return; const id = str(m.id, 20);
    if (m.type === 'bye') { if (this.others.delete(id)) this.emit('change'); return; } if (Number.isInteger(m.n) && m.n > 0 && m.n < 1000) { const was = this.others.get(id); const base = /^[A-Z0-9-]{1,15}$/.test(m.base) ? m.base : undefined; this.others.set(id, { n: m.n, base, born: Number.isFinite(m.born) ? m.born : Infinity, since: was?.since || Date.now() }); if (!was || was.n !== m.n || was.base !== base) this.emit('change'); }
    if (m.type === 'hello') { this.#say({ type: 'here' }); } if (m.type === 'hello' || m.type === 'here') { const n = this.n; this.#settle(); if (n !== this.n) this.emit('change'); }
    if (m.type === 'send' && (m.to === '*' || m.to === this.id)) { const ok = this.accept?.({ from: this.others.get(id) ? this.nameOf(this.others.get(id).n, this.others.get(id).base) : this.base(), text: str(m.text, 500), at: Date.now() }) === true; this.#say({ type: 'got', to: id, key: str(m.key, 20), ok }); }
    if (m.type === 'ask' && m.to === this.id) this.#say({ type: 'got', to: id, key: str(m.key, 20), ok: str(m.text, 30) === this.disk && this.serves?.() === true });
    if ((m.type === 'use' || m.type === 'drop') && m.to === this.id) this.emit('word', { ...m, id });
    if (m.type === 'got' && m.to === this.id) this.waiting.get(m.key)?.(m.ok === true);
  }
  /** Sends a message to a window by its id. Resolves true when it was shown there. */
  send(to, text, wait = 1500) { return this.#wait('send', to, text, wait); }
  /** Asks a window whether it lets others open what is shared. Another account's window has another disk, which cannot be read from here, so it says no. */
  ask(to, wait = 1500) { return this.#wait('ask', to, this.disk, wait); }
  /** Tells one window something that needs no answer. */
  tell(type, to, more) { this.#say({ ...more, type, to }); }
  #wait(type, to, text, wait) { const key = Math.random().toString(36).slice(2, 12); return new Promise((res) => { const done = (ok) => { clearTimeout(timer); this.waiting.delete(key); res(ok); }, timer = setTimeout(() => done(false), wait); this.waiting.set(key, done); this.#say({ type, to, text: str(text, 500), key }); }); }
  leave() { this.#say({ type: 'bye' }); this.away = true; this.others.clear(); }
  /** Tells the others this window's name again, after it changed. */
  renamed() { this.#say({ type: 'here' }); }
  back() { this.away = false; this.#say({ type: 'hello' }); }
}
let one = null;
export const neighbors = () => (one ||= new Neighbors({ disk: guest ? 'guest' + Math.random().toString(36).slice(2, 12) : user?.id || '' }));
