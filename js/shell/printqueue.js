// The print queue: documents wait here for their printer, one line for each
// printer. An idle printer takes a document at once; a paused one keeps it.
import { Emitter, h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { launch } from '../core/registry.js';
import { services } from '../core/services.js';
import { fullName } from '../core/account.js';

/** Long enough to see a text file on its way to disk, and to cancel it. */
const WRITING = 900, BETWEEN = 300;

export class PrintQueue extends Emitter {
  jobs = [];
  #paused = new Set();
  #busy = new Set();
  #next = 1;
  #send;
  /** @param send  { web(job), text(job) }: each hands one document to its printer. */
  constructor(send) { super(); this.#send = send; services.on('spooler', () => { this.#changed(); this.#pump('web'); this.#pump('text'); }); }
  of(printer) { return this.jobs.filter((j) => j.printer === printer); }
  paused(printer) { return this.#paused.has(printer); }
  add(printer, title, node, page = null) {
    const job = { id: this.#next++, printer, title: title || 'Document', node, page, size: new Blob([node?.innerHTML || '']).size, at: Date.now(), owner: fullName, held: false, printing: false };
    this.jobs.push(job); this.#changed(); this.#pump(printer); return job;
  }
  pause(printer, on = !this.paused(printer)) { if (on) this.#paused.add(printer); else this.#paused.delete(printer); this.#changed(); this.#pump(printer); }
  hold(id, on) { const j = this.jobs.find((x) => x.id === id); if (!j) return; j.held = on; this.#changed(); this.#pump(j.printer); }
  cancel(id) { this.#drop([id]); }
  clear(printer) { this.#drop(this.of(printer).map((j) => j.id)); }
  /** What the Status column says. */
  status(j) { return j.printing ? 'Printing' : j.held || this.paused(j.printer) ? 'Paused' : services.running('spooler') ? 'Waiting' : 'Print Spooler is stopped'; }
  #drop(ids) { this.jobs = this.jobs.filter((j) => !ids.includes(j.id)); this.#changed(); }
  #changed() { this.emit('change'); }
  #pump(printer) {
    if (this.#busy.has(printer) || this.paused(printer) || !services.running('spooler')) return;
    const job = this.of(printer).find((j) => !j.held); if (!job) return;
    this.#busy.add(printer); job.printing = true; this.#changed();
    const done = () => { if (this.jobs.includes(job)) this.#drop([job.id]); this.#busy.delete(printer); if (this.of(printer).length) setTimeout(() => this.#pump(printer), BETWEEN); };
    if (printer === 'web') { try { this.#send.web(job); } finally { done(); } return; }
    // A document can be cancelled or paused while it is on its way.
    setTimeout(() => {
      if (this.jobs.includes(job) && (job.held || this.paused(printer))) { job.printing = false; this.#busy.delete(printer); this.#changed(); return; }
      try { if (this.jobs.includes(job)) this.#send.text(job); } finally { done(); }
    }, WRITING);
  }
}

/** The printer beside the clock, there while documents wait. */
export function installPrintTray(os) {
  const el = h('button', { type: 'button', class: 'tray-btn', id: 'tray-print', onclick: () => launch('printqueue', { printer: os.printQueue.jobs[0]?.printer }) }, icon('print', 16));
  os.printQueue.on('change', () => { const n = os.printQueue.jobs.length; el.title = `${n} document${n === 1 ? '' : 's'} waiting to print`; el.setAttribute('aria-label', el.title); os.taskbar?.trayIcon(el, n > 0); });
}
