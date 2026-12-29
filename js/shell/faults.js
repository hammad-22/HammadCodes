// Windows Error Reporting: what is shown when a program fails. The report stays
// on this computer; nothing is ever sent.
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { events } from '../core/eventlog.js';
import { exeOf } from '../core/policy.js';
import { getApp, hooks, launch } from '../core/registry.js';
import { VERSION } from '../core/version.js';
import { play } from '../core/sound.js';
import { dateTimeText } from '../core/region.js';

const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
/** The lines of a stack without the address of the site, at most six. */
export const traceOf = (err) => String(err?.stack || '').split('\n').filter((l) => /:\d+:\d+/.test(l)).slice(0, 6).map((l) => l.trim().replace(/(https?|file|blob):\/\/[^\s)]*?\/(?=(js|css)\/)/g, '').replace(/(https?|file|blob):\/\/[^\s)]*\/([^/\s)]*)/g, '$2'));
export const reportOf = (name, exe, err, at = Date.now()) => { const trace = traceOf(err), where = /([\w-]+\.js):(\d+):(\d+)/.exec(trace[0] || ''); return { name, exe, at, error: err?.message || String(err), trace, module: where?.[1] || exe, offset: where ? `${where[2]}:${where[3]}` : '0:0' }; };
export const reportText = (r) => ['Error signature', `AppName: ${r.exe}     AppVer: ${VERSION}     ModName: ${r.module}     Offset: ${r.offset}`, '', `Program: ${r.name}`, `Time: ${dateTimeText(r.at, { dateStyle: 'medium', timeStyle: 'medium' })}`, `Error: ${r.error}`, ...(r.trace.length ? ['', 'Where it happened', ...r.trace] : [])].join('\n');

export const showReport = (os, owner, r) => os.dialogs.modal({ title: 'Error Report Contents', owner, width: 470, build(win, done) {
  const text = reportText(r), copy = btn('Copy', async () => { try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; } catch { getSelection().selectAllChildren(win.body.querySelector('pre')); } });
  win.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'This report is only on this computer. It is not sent to anyone.'), h('pre', { class: 'fault-text selectable scroll', tabIndex: 0, 'aria-label': 'Report' }, text)), h('div', { class: 'button-row' }, copy, btn('Close', () => done(null), { 'data-autofocus': '' })));
} });

export function watchFaults(os) {
  const seen = new Set();
  const ask = (r, { running = false } = {}) => os.dialogs.modal({ title: r.name, owner: null, width: 430, className: 'fault', cancel: false, build(win, done) {
    const id = `fault-${win.id}`; win.el.setAttribute('role', 'alertdialog'); win.el.setAttribute('aria-describedby', id);
    win.body.append(h('div', { class: 'fault-top' }, h('strong', { id }, `${r.name} has encountered a problem and ${running ? 'may not work as it should' : 'needs to close'}.  We are sorry for the inconvenience.`), icon(r.icon || 'error', 32)),
      h('div', { class: 'fault-main' }, h('p', null, running ? 'You can keep using it, or close it. Work that you have not saved is lost when it closes.' : 'If you were in the middle of something, the information you were working on might be lost.'), h('p', null, h('strong', null, 'Windows has made an error report.')), h('p', null, 'It stays on this computer, in Dr. Watson, and is not sent to anyone.'), h('p', null, 'To see what this error report contains, ', h('button', { type: 'button', class: 'text-link', onclick: () => showReport(os, win, r) }, 'click here'), '.')),
      h('div', { class: 'button-row' }, btn(running ? 'Close Program' : 'Open Again', () => done(true)), btn(running ? 'Keep Using It' : 'Close', () => done(false), { 'data-autofocus': '' })));
  } });
  const note = (r) => events.add('application', 'error', 'Application Error', 1000, `Faulting application ${r.name} (${r.exe}), version ${VERSION}, faulting module ${r.module}, position ${r.offset}: ${r.error}${r.trace.length ? `\n\n${r.trace.join('\n')}` : ''}`);
  async function tell(r, options) {
    const s = settings.get('errorReporting'); if (s.sound) play('error'); if (!s.on) { if (s.notify) os.dialogs.alert({ title: r.name, icon: 'error', sound: '', text: options?.running ? `${r.name} has a problem and may not work as it should.` : `${r.name} could not start.` }); return false; } return ask(r, options);
  }
  /** A program that could not open. */
  hooks.fault = async (app, err, args) => { const r = { ...reportOf(app.name, exeOf(app.id), err), icon: app.icon }; note(r); if (await tell(r)) launch(app.id, args, { force: true }); };
  /** An error in a program that is open: said once for each program, until the page loads again. */
  const slip = (err) => {
    const w = os.wm.active, top = w && (w.owner || w), app = top?.appId && getApp(top.appId), mine = app && /js\/apps\//.test(String(err?.stack || '')), r = reportOf(mine ? app.name : 'Windows', mine ? exeOf(app.id) : 'explorer.exe', err); note(r);
    if (!mine || seen.has(app.id)) return; seen.add(app.id); tell({ ...r, icon: app.icon }, { running: true }).then((close) => { if (close && !top.closed) top.destroy(); });
  };
  addEventListener('error', (e) => { if (e.error) slip(e.error); else if (e.message && !/ResizeObserver/.test(e.message)) note(reportOf('Windows', 'explorer.exe', new Error(e.message))); });
  addEventListener('unhandledrejection', (e) => slip(e.reason instanceof Error ? e.reason : new Error(String(e.reason))));
  return { example: () => ask({ ...reportOf('Example', 'example.exe', new Error('This is only an example. Nothing went wrong.')), icon: 'settings' }) };
}

/** Error Reporting, from the Advanced page of System Properties. */
export const errorReporting = (os, owner) => os.dialogs.modal({ title: 'Error Reporting', owner, width: 390, build(win, done) {
  const s = settings.get('errorReporting'), radio = (on, label) => h('label', { class: 'check-row' }, h('input', { type: 'radio', name: `er-${win.id}`, checked: s.on === on, onchange: () => { s.on = on; mark(); }, ...(s.on === on ? { 'data-autofocus': '' } : {}) }), ` ${label}`), notify = h('input', { type: 'checkbox', checked: s.notify, onchange: () => { s.notify = notify.checked; } });
  const mark = () => { notify.disabled = s.on; };
  win.body.append(h('div', { class: 'tool-pad' }, h('div', { class: 'message-main' }, icon('drwatson', 32), h('p', { class: 'message-text' }, 'When a program fails, Windows can show what happened and keep a report. The report stays on this computer. Nothing is sent to anyone.')), radio(false, 'Disable error reporting'), h('div', { style: { paddingLeft: '20px' } }, h('label', { class: 'check-row' }, notify, ' But notify me when critical errors occur')), radio(true, 'Enable error reporting')),
    h('div', { class: 'button-row' }, btn('Reports...', () => { done(null); launch('drwatson'); }), btn('OK', () => { settings.set('errorReporting', s); done(true); }), btn('Cancel', () => done(null)))); mark();
} });
