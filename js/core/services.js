// Services: the parts of this Windows that work in the background. Stopping one
// really stops what it does. Like XP, a service set to Automatic is running
// again after the next start.
import { settings } from './settings.js';
import { events } from './eventlog.js';
import { Emitter } from './util.js';

export const START_TYPES = { auto: 'Automatic', manual: 'Manual', disabled: 'Disabled' };
export const SERVICES = [
  { id: 'eventlog', key: 'Eventlog', name: 'Event Log', text: 'Writes down what programs and Windows report, for Event Viewer. This service cannot be stopped.', fixed: true },
  { id: 'messenger', key: 'Messenger', name: 'Messenger', text: 'Shows messages sent with NET SEND. If this service is stopped, those messages do not arrive.' },
  { id: 'spooler', key: 'Spooler', name: 'Print Spooler', text: 'Hands documents to the printer. If this service is stopped, programs cannot print.' },
  { id: 'server', key: 'lanmanserver', name: 'Server', text: 'Lets the workgroup open the folders that are shared here. If this service is stopped, nobody can open them.' },
  { id: 'restore', key: 'srservice', name: 'System Restore Service', text: 'Makes a restore point each day. If this service is stopped, you can still make them yourself.' },
  { id: 'schedule', key: 'Schedule', name: 'Task Scheduler', text: 'Opens programs at the times set in Scheduled Tasks. If this service is stopped, they do not open by themselves.' },
  { id: 'themes', key: 'Themes', name: 'Themes', text: 'Gives windows and buttons the Windows XP style. If this service is stopped, everything looks like Windows Classic.' },
  { id: 'audio', key: 'AudioSrv', name: 'Windows Audio', text: 'Plays the sounds of Windows and its programs. If this service is stopped, there is no sound at all.' },
];
const find = (id) => SERVICES.find((s) => s.id === id);

class Services extends Emitter {
  #on = new Set(SERVICES.filter((s) => this.startup(s.id) === 'auto').map((s) => s.id));
  safe = false;
  /** Windows is starting: what is Automatic runs, or in Safe Mode only what Windows cannot do without. */
  boot(safe = false) {
    this.safe = safe; const moved = [];
    for (const s of SERVICES) { const want = !!s.fixed || (!safe && this.startup(s.id) === 'auto'); if (want === this.#on.has(s.id)) continue; if (want) this.#on.add(s.id); else this.#on.delete(s.id); moved.push([s.id, want]); }
    for (const [id, on] of moved) { this.emit(id, on); this.emit('change', id); }
  }
  startup(id) { return find(id).fixed ? 'auto' : settings.get('services')[id] || 'auto'; }
  running(id) { return this.#on.has(id); }
  /** Finds a service by the name in the list or the short one. */
  named(text) { const t = text.trim().toLowerCase(); return SERVICES.find((s) => s.key.toLowerCase() === t || s.name.toLowerCase() === t) || null; }
  start(id) {
    const s = find(id); if (this.running(id)) return;
    if (this.safe) throw new Error(`Could not start the ${s.name} service on Local Computer.\n\nThis service cannot be started in Safe Mode.`);
    if (this.startup(id) === 'disabled') throw new Error(`Could not start the ${s.name} service on Local Computer.\n\nThe service cannot be started because it is disabled. Its startup type can be changed in Services.`);
    this.#on.add(id); this.#said(s, 'running');
  }
  stop(id) {
    const s = find(id); if (s.fixed) throw new Error(`The ${s.name} service cannot be stopped.`);
    if (this.#on.delete(id)) this.#said(s, 'stopped');
  }
  setStartup(id, type) {
    const s = find(id), was = this.startup(id); if (s.fixed || type === was || !START_TYPES[type]) return;
    const next = { ...settings.get('services') }; if (type === 'auto') delete next[id]; else next[id] = type;
    settings.set('services', next); events.add('system', 'info', 'Service Control Manager', 7040, `The start type of the ${s.name} service was changed from ${START_TYPES[was].toLowerCase()} to ${START_TYPES[type].toLowerCase()}.`); this.emit('change', id);
  }
  #said(s, state) { events.add('system', 'info', 'Service Control Manager', 7036, `The ${s.name} service entered the ${state} state.`); this.emit(s.id, state === 'running'); this.emit('change', s.id); }
}
export const services = new Services();
