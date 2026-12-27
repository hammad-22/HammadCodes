// The part of Alarm Clock that is always there: it watches the time, rings, and
// shows a small clock beside the real one while an alarm is waiting.
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { channel, soundState } from '../core/sound.js';
import { Emitter } from '../core/util.js';
import { timeText } from '../core/region.js';
import { track, playTrack } from '../core/tracks.js';
import { launch } from '../core/registry.js';
import { clockText, nextRing, RINGS } from '../core/alarm.js';

/** Plays a ring again and again until its scope ends. `soft` lets it grow over half a minute. */
export function ring(scope, id, soft) {
  const ch = channel(scope, soft ? 0.05 : 0.9, 'events'); if (!ch) return; ch.ctx.resume?.().catch(() => {}); if (soft) ch.node.gain.linearRampToValueAtTime(0.9, ch.ctx.currentTime + 30);
  const r = RINGS[id];
  if (!r) { let run = scope.child('song'); const start = () => playTrack(ch, run, track(id), 0, () => { run.dispose(); run = scope.child('song'); start(); }); start(); return; }
  const once = () => { for (const [f, t, d] of r.notes) if (r.bell) ch.bell(f, t, d, 0.2, 0); else ch.tone({ f, t, d, v: 0.12, type: r.type }); }; once(); scope.interval(once, r.every * 1000);
}

export class Alarms extends Emitter {
  constructor(os) {
    super(); this.os = os; this.later = []; this.timer = null; this.from = Date.now(); this.ringing = null;
    this.tray = h('button', { type: 'button', class: 'tray-btn', onclick: () => launch('alarm') }, icon('alarm', 16));
    settings.on('alarms', () => this.look()); setInterval(() => this.tick(), 500); this.look();
  }
  /** The next moment something rings: { at, name }, or null. */
  get next() {
    const all = [...settings.get('alarms').map((a) => ({ at: nextRing(a, Date.now()), name: a.name || 'Alarm' })), ...this.later.map((l) => ({ at: l.at, name: `${l.alarm.name || 'Alarm'} (snoozed)` })), ...(this.timer?.end ? [{ at: this.timer.end, name: 'Timer' }] : [])].filter((x) => x.at);
    return all.sort((a, b) => a.at - b.at)[0] || null;
  }
  look() { const n = this.next; this.os.taskbar.trayIcon(this.tray, !!n); if (n) { const text = n.name === 'Timer' ? `Timer: ${clockText((n.at - Date.now()) / 1000)} left` : `${n.name}: ${timeText(n.at, { hour: 'numeric', minute: '2-digit' })}`; if (this.tray.title !== text) { this.tray.title = text; this.tray.setAttribute('aria-label', text); } } this.emit('change'); }
  tick(now = Date.now()) {
    if (this.os.shell.state !== 'desktop') return; // it waits for someone to sign in
    const from = Math.max(this.from, now - 600_000); this.from = now; let due = null; // a page that slept rings for the last ten minutes only
    for (const a of settings.get('alarms')) { const at = nextRing(a, from); if (at && at <= now) due = a; }
    for (const l of [...this.later]) if (l.at <= now) { this.later.splice(this.later.indexOf(l), 1); due = l.alarm; }
    if (this.timer?.end && this.timer.end <= now) { this.timer = null; due = { id: 'timer', name: 'Time is up', ring: settings.get('timerRing'), soft: false, snooze: 5, timer: true }; }
    if (due) this.ring(due); else if (this.timer?.end || this.tray.isConnected) this.look();
  }
  ring(alarm) {
    if (!alarm.timer && !alarm.days?.length) settings.set('alarms', settings.get('alarms').map((a) => (a.id === alarm.id ? { ...a, on: false } : a)));
    this.ringing?.destroy(); const { os } = this;
    os.saver?.stop?.(); const box = os.dialogs.modal({ title: 'Alarm Clock', width: 330, owner: null, modeless: true, build: (w, done) => {
      this.ringing = w; w.topmost = true; const mute = settings.get('muted') || !soundState().unlocked;
      const snooze = (n) => { this.later.push({ at: Date.now() + n * 60_000, alarm }); done('snooze'); };
      const wait = h('select', { class: 'field', 'aria-label': 'Snooze for' }, [1, 5, 9, 15, 30].map((n) => h('option', { value: n, selected: n === alarm.snooze }, `${n} minute${n === 1 ? '' : 's'}`)));
      w.body.append(h('div', { class: 'alarm-ring' }, h('span', { class: 'alarm-shake', 'aria-hidden': 'true' }, icon('alarm', 48)), h('div', null, h('strong', null, alarm.name || 'Alarm'), h('span', { class: 'alarm-now' }, timeText(Date.now(), { hour: 'numeric', minute: '2-digit' })), mute ? h('small', null, 'The sound is off, so this alarm is silent.') : null)),
        h('div', { class: 'button-row' }, wait, h('button', { type: 'button', class: 'btn', onclick: () => snooze(+wait.value) }, 'Snooze'), h('button', { type: 'button', class: 'btn default', 'data-autofocus': '', onclick: () => done('off') }, 'Turn Off')));
      ring(w.scope, alarm.ring, alarm.soft); w.scope.timeout(() => snooze(alarm.snooze), 10 * 60_000); // nobody is there
    } });
    os.announce(`Alarm: ${alarm.name || 'Alarm'}`); box.then(() => { this.ringing = null; this.look(); }); this.look();
  }
  startTimer(seconds) { this.timer = { left: seconds, end: Date.now() + seconds * 1000, all: seconds }; this.look(); }
  pauseTimer() { if (!this.timer?.end) return; this.timer = { ...this.timer, left: (this.timer.end - Date.now()) / 1000, end: 0 }; this.look(); }
  resumeTimer() { if (this.timer && !this.timer.end) { this.timer = { ...this.timer, end: Date.now() + this.timer.left * 1000 }; this.look(); } }
  stopTimer() { this.timer = null; this.look(); }
  get timeLeft() { return !this.timer ? 0 : this.timer.end ? Math.max(0, (this.timer.end - Date.now()) / 1000) : this.timer.left; }
}
