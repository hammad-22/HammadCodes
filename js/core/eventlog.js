// The event log: what really happened in this Windows, newest first, for Event Viewer.
import { Emitter } from './util.js';
import { storage } from './storage.js';
import { settings } from './settings.js';
import { shortName } from './account.js';

const KEY = 'events', MAX = 200, TYPES = ['info', 'warning', 'error', 'success'], LOGS = ['application', 'security', 'system'];
const valid = (l) => Array.isArray(l) && l.length <= MAX && l.every((e) => e && Number.isFinite(e.at) && LOGS.includes(e.log) && TYPES.includes(e.type) && typeof e.source === 'string' && Number.isInteger(e.id) && typeof e.text === 'string' && (e.category === undefined || typeof e.category === 'string'));

class EventLog extends Emitter {
  #list = storage.read(KEY, [], valid);
  #later = 0;
  /** Entries of one log, newest first. */
  list(log) { return this.#list.filter((e) => e.log === log); }
  add(log, type, source, id, text, at = Date.now()) {
    this.#list = [{ at, log, type, source, id, text: String(text).slice(0, 500) }, ...this.#list].slice(0, MAX);
    this.#changed();
  }
  /** Something the Security log keeps: who did what. */
  audit(category, id, text) { this.add('security', 'success', 'Security', id, text); this.#list[0].category = category; }
  clear(log) {
    this.#list = this.#list.filter((e) => e.log !== log);
    if (log === 'security') this.audit('System Event', 517, `The audit log was cleared.\n\nClient User Name: ${shortName}`); else this.#changed(); // as in XP, clearing this log is the first thing it says
  }
  save() { clearTimeout(this.#later); this.#later = 0; storage.write(KEY, this.#list); }
  #changed() { if (!this.#later) this.#later = setTimeout(() => this.save(), 400); this.emit('change'); }
}
export const events = new EventLog();

/** Writes down starts, stops, errors, messages and lost connections. */
export function watchEvents(os) {
  events.add('system', 'info', 'EventLog', 6005, 'The Event log service was started.');
  let was = '';
  os.bus.on('state', (now) => {
    if (now === 'desktop') { events.add('system', 'info', 'Winlogon', 7001, 'A user signed in to Windows.'); events.audit('Logon/Logoff', 528, `Successful Logon.\n\nUser Name: ${shortName}\nLogon Type: 2`); }
    else if (now === 'welcome' && was === 'saving') { events.add('system', 'info', 'Winlogon', 7002, 'The user signed out of Windows.'); events.audit('Logon/Logoff', 551, `User initiated logoff.\n\nUser Name: ${shortName}`); }
    else if (now === 'halted') { events.add('system', 'info', 'EventLog', 6006, 'The Event log service was stopped.'); events.save(); }
    was = now;
  });
  settings.on('guestAccount', (on) => events.audit('Account Management', on ? 626 : 629, `User Account ${on ? 'Enabled' : 'Disabled'}.\n\nTarget Account Name: Guest\nCaller User Name: ${shortName}`));
  os.bus.on('message', ({ type, title, text }) => events.add('application', type, 'Application Popup', 26, `Application popup: ${title}: ${text}`));
  os.bus.on('failed', ({ name, error }) => events.add('application', 'error', 'Application Error', 1000, `Faulting application ${name}: ${error}`));
  addEventListener('online', () => events.add('system', 'info', 'Tcpip', 4201, 'The computer was connected to the network.'));
  addEventListener('offline', () => events.add('system', 'warning', 'Tcpip', 4202, 'The computer was disconnected from the network.'));
  // Until js/shell/faults.js is here, which tells the person too.
  addEventListener('error', (e) => { if (e.message && !os.faults) events.add('application', 'error', 'Application Error', 1000, `Faulting script: ${e.message}`); });
  addEventListener('unhandledrejection', (e) => { if (!os.faults) events.add('application', 'error', 'Application Error', 1000, `Faulting script: ${e.reason?.message || e.reason}`); });
  addEventListener('pagehide', () => events.save());
}
