// Scheduled Tasks: opens a program at a set time, while the page is open.
import { panelBars } from '../shell/navbars.js';
import { timeText, dateText } from '../core/region.js';
import { register, launch, allApps, getApp } from '../core/registry.js';
import { h, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { wizard, radio } from '../core/wizard.js';
import { services } from '../core/services.js';
import { KINDS, inWords, isDue, missed, nextRun } from '../core/schedule.js';
import { scheduleFields, today } from './task-schedule.js';
import { sheet } from './control.js';

const LIMIT = 20, LOG_LINES = 200, all = () => settings.get('tasks');
const change = (id, part) => settings.set('tasks', all().map((t) => (t.id === id ? { ...t, ...part } : t)));
const clock = (time) => { const [a, b] = time.split(':'); return timeText(new Date(2026, 0, 1, a, b), { hour: 'numeric', minute: '2-digit' }); };
const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return dateText(new Date(y, m - 1, d), { year: 'numeric', month: 'numeric', day: 'numeric' }); };
const when = (t) => inWords(t, { clock, day });

// What the tasks are doing now: the window each one opened, and what became of the last try.
const running = new Map(), results = new Map();
let paused = false, touched = Date.now(), tell = () => {};
const LOG = 'SchedLgU.txt';
/** The task log is a real file, as it was in XP, so Notepad can open it. */
function log(os, name, text) {
  const old = os.vfs.childNamed('system', LOG)?.content || '"Task Scheduler Service"\n';
  try { os.vfs.write('system', LOG, `${[...old.trimEnd().split('\n').slice(-LOG_LINES), `"${name}" ${formatDate(Date.now())}: ${text}`].join('\n')}\n`); } catch { /* a full disk only costs the log */ }
}
function run(os, t, byHand = false) {
  const skip = (why) => { results.set(t.id, 'Could not start'); log(os, t.name, `Not started. ${why}`); tell(); };
  if (!byHand && t.noBattery && os.battery?.now && !os.battery.now.charging) { skip('The computer is running on batteries.'); return; }
  if (!byHand && t.onlyIdle && Date.now() - touched < t.onlyIdle * 60000) { skip(`The computer had not been idle for ${t.onlyIdle} minutes.`); return; }
  if (running.has(t.id)) return;
  const win = launch(t.app, t.job ? { job: true } : {}); if (!win) { skip('The program could not open.'); return; }
  log(os, t.name, 'Started.'); results.delete(t.id); running.set(t.id, win);
  const stop = t.stopAfter ? setTimeout(() => { if (!win.closed) { log(os, t.name, `Stopped after ${t.stopAfter} minutes.`); win.close(); } }, t.stopAfter * 60000) : 0;
  win.on('close', () => { clearTimeout(stop); if (running.get(t.id) !== win) return; running.delete(t.id); log(os, t.name, 'Finished.'); tell(); });
  if (t.remove && !['logon', 'idle'].includes(t.when) && nextRun(t) === null) settings.set('tasks', all().filter((x) => x.id !== t.id)); else change(t.id, { last: Date.now() });
  tell();
}
const active = () => services.running('schedule') && !paused;

/** Watches the clock, the sign-ins and how long nobody has touched anything. Called once at startup. */
export function startTasks(os) {
  let from = Date.now(), noted = 0; const rested = new Set();
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(type, () => { touched = Date.now(); rested.clear(); }, { capture: true, passive: true });
  setInterval(() => {
    const to = Date.now(), here = os.shell.state === 'desktop';
    if (here && active()) for (const t of all()) {
      if (isDue(t, from, to)) run(os, t);
      else if (t.on && t.when === 'idle' && !rested.has(t.id) && to - touched >= (t.idle || 10) * 60000) { rested.add(t.id); run(os, t); }
    }
    // While someone is here nothing is missed, so only the last such minute has to be known.
    if (here && services.running('schedule') && to - noted > 60000) { noted = to; settings.set('taskSeen', to); }
    from = to;
  }, 5000);
  os.bus.on('state', (now) => {
    if (now !== 'desktop' || os.wm.topLevel().length) return;
    const late = settings.get('taskNotify') ? missed(all(), settings.get('taskSeen'), Date.now()) : [];
    for (const t of late) { results.set(t.id, 'Missed'); log(os, t.name, 'Missed, because this page was closed.'); }
    setTimeout(() => {
      if (late.length) os.notify({ title: 'Missed tasks', icon: 'datetime', text: `${late.length === 1 ? `"${late[0].name}" did not run` : `${late.length} tasks did not run`} while Windows was off. Click here to see your tasks.`, action: () => launch('tasks') });
      if (active()) for (const t of all()) if (t.on && t.when === 'logon') run(os, t);
    }, 900);
  });
}

register({
  id: 'tasks', name: 'Scheduled Tasks', icon: 'datetime', category: 'System', width: 680, height: 420, minWidth: 300, minHeight: 260, single: true, keywords: 'schedule timer reminder open program at time',
  open(win, args, os) {
    let sel = null, by = '', copied = null; const list = h('div', { class: 'ox-list sched', role: 'listbox', 'aria-label': 'Scheduled tasks', tabIndex: 0, 'data-autofocus': '' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const next = (t) => nextRun(t) || Infinity, ORDER = { name: (a, b) => a.name.localeCompare(b.name), next: (a, b) => (next(a) === next(b) ? 0 : next(a) - next(b)), last: (a, b) => b.last - a.last }, shown = () => (by ? [...all()].sort(ORDER[by]) : all());
    /** Pasting a copied task adds one like it, under a name of its own. */
    const paste = () => { if (!copied || all().length >= LIMIT) return; const names = new Set(all().map((t) => t.name)); let n = `Copy of ${copied.name}`.slice(0, 54), i = 2; const first = n; while (names.has(n)) n = `${first} (${i++})`; const t = { ...copied, id: `t${Date.now().toString(36)}`, name: n, last: 0 }; sel = t.id; settings.set('tasks', [...all(), t]); };
    const copy = () => { const t = one(); if (t) copied = structuredClone(t); }, sort = (k) => { by = k; draw(); };
    const one = () => all().find((t) => t.id === sel), add = () => launch('addtask');
    async function remove() { const t = one(); if (t && await os.dialogs.confirm({ title: 'Confirm File Delete', owner: win, icon: 'question', text: `Are you sure you want to delete "${t.name}"?` })) settings.set('tasks', all().filter((x) => x.id !== t.id)); }
    const props = () => launch('taskprops', { task: sel });
    async function rename() { const t = one(), n = t && await os.dialogs.prompt({ title: 'Rename Task', owner: win, text: 'Task name:', value: t.name }); if (n?.trim()) change(t.id, { name: n.trim().slice(0, 60) }); }
    const items = () => { const t = one(); return [{ label: '&Run', disabled: !t || running.has(t.id), action: () => run(os, t, true) }, { label: 'En&d Task', disabled: !t || !running.has(t.id), action: () => running.get(t.id).close() }, { label: '&Enabled', checked: !!t?.on, disabled: !t, action: () => change(t.id, { on: !t.on }) }, { sep: true }, { label: '&Delete', shortcut: 'Del', disabled: !t, action: remove }, { label: 'Rena&me', shortcut: 'F2', disabled: !t, action: rename }, { sep: true }, { label: 'P&roperties', disabled: !t, action: props }]; };
    function draw() {
      const tasks = shown(); if (!one()) sel = tasks[0]?.id || null;
      const row = (id, ic, ...cells) => h('div', { role: 'option', class: 'ox-row', id: `st${win.id}-${id}`, dataset: { id }, 'aria-selected': String(id === (sel || 'add')) }, icon(ic, 16), cells.map((c) => h('span', { title: c || null }, c)));
      list.replaceChildren(row('add', 'datetime', 'Add Scheduled Task', '', '', '', ''), ...tasks.map((t) => { const n = nextRun(t); return row(t.id, getApp(t.app)?.icon || 'file', t.name, when(t), n ? formatDate(n) : !t.on ? 'Disabled' : t.when === 'logon' ? 'At log on' : t.when === 'idle' ? 'When idle' : 'Never', t.last ? formatDate(t.last) : 'Never', running.has(t.id) ? 'Running' : results.get(t.id) || ''); }));
      list.setAttribute('aria-activedescendant', `st${win.id}-${sel || 'add'}`); status.firstChild.textContent = tasks.length ? `${tasks.length} task${tasks.length === 1 ? '' : 's'}. ${services.running('schedule') ? (paused ? 'The Task Scheduler is paused.' : 'They run while this page is open.') : 'The Task Scheduler service is stopped, so they will not run by themselves.'}` : 'Nothing is scheduled.';
    }
    win.scope.on(services, 'schedule', draw);
    const pick = (e) => { const id = e.target.closest('.ox-row')?.dataset.id; if (id && id !== 'add' && id !== sel) { sel = id; draw(); } return id; };
    list.addEventListener('click', (e) => { if (pick(e) === 'add') add(); }); list.addEventListener('dblclick', (e) => { const id = pick(e); if (id && id !== 'add') props(); });
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (pick(e) !== 'add') os.menu(items(), { x: e.clientX, y: e.clientY }, { label: 'Task' }); });
    list.addEventListener('keydown', (e) => { const ids = shown().map((t) => t.id), i = ids.indexOf(sel), to = { ArrowDown: i + 1, ArrowUp: i - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (ids[to]) { sel = ids[to]; draw(); } } else if (e.key === 'Delete') { e.preventDefault(); remove(); } else if (e.key === 'Enter') { e.preventDefault(); if (one()) props(); else add(); } else if (e.key === 'F2') { e.preventDefault(); rename(); } });
    win.keys({ 'Mod+C': copy, 'Mod+V': paste, F5: draw });
    win.branded = true; win.setMenu(() => [{ label: '&File', items: [{ label: '&Add Scheduled Task...', disabled: all().length >= LIMIT, action: add }, { sep: true }, ...items(), { sep: true }, { label: '&Close', action: () => win.close() }] },
    { label: '&Edit', items: [{ label: '&Copy', shortcut: 'Ctrl+C', disabled: !one(), action: copy }, { label: '&Paste', shortcut: 'Ctrl+V', disabled: !copied || all().length >= LIMIT, action: paste }] },
    { label: '&View', items: [{ label: '&Status Bar', checked: !status.hidden, action: () => { status.hidden = !status.hidden; } }, { sep: true }, { label: 'Arrange &Icons By', items: [['name', '&Name'], ['next', 'Ne&xt Run Time'], ['last', '&Last Run Time'], ['', '&Order added']].map(([k, label]) => ({ label, radio: by === k, action: () => sort(k) })) }, { sep: true }, { label: '&Refresh', shortcut: 'F5', action: draw }] }, { label: 'Adva&nced', items: [
      services.running('schedule') ? { label: '&Stop Using Task Scheduler', action: () => services.stop('schedule') } : { label: '&Start Using Task Scheduler', action: () => services.start('schedule') },
      { label: paused ? '&Continue Task Scheduler' : '&Pause Task Scheduler', disabled: !services.running('schedule'), action: () => { paused = !paused; draw(); } },
      { label: '&Notify Me of Missed Tasks', checked: settings.get('taskNotify'), action: () => settings.set('taskNotify', !settings.get('taskNotify')) }, { sep: true },
      { label: 'View &Log', action: () => { const f = os.vfs.childNamed('system', LOG); if (f) launch('notepad', { file: f.id }); else os.dialogs.alert({ title: 'Scheduled Tasks', owner: win, icon: 'info', text: 'The log is empty. No task has run yet.' }); } }] }, { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] }]);
    win.scope.add(settings.on('tasks', draw)); win.scope.interval(draw, 30000); tell = draw; win.scope.add(() => { tell = () => {}; });
    win.body.append(...panelBars(os, win), h('div', { class: 'ox-main' }, h('div', { class: 'ox-cols sched', 'aria-hidden': 'true' }, [['Name', 'name'], ['Schedule'], ['Next Run Time', 'next'], ['Last Run Time', 'last'], ['Status']].map(([t, k]) => h('span', k ? { onclick: () => sort(k) } : null, t))), list), status); draw();
  },
});

register({
  id: 'taskprops', name: 'Task Properties', icon: 'datetime', category: null, width: 420, height: 530, minWidth: 300, minHeight: 360, resizable: false,
  open(win, args) {
    const id = args.task, was = all().find((t) => t.id === id); if (!was) { win.close(); return; }
    win.setTitle(was.name); const t = structuredClone(was); let refresh = () => {};
    const dirty = () => JSON.stringify({ ...t, last: 0 }) !== JSON.stringify({ ...was, last: 0 });
    const commit = () => { if (!dirty()) return; change(id, { ...t, last: all().find((x) => x.id === id)?.last ?? 0 }); Object.assign(was, structuredClone(t)); win.setTitle(t.name); };
    sheet(win, [], ({ changed }) => {
      const edit = (part) => { Object.assign(t, part); refresh(); changed(); };
      const tick = (label, on, fn) => { const c = h('input', { type: 'checkbox', checked: on }); c.addEventListener('change', () => fn(c.checked)); return h('label', { class: 'check-row' }, c, ` ${label}`); };
      /** A box with a number beside it: 0 while the box is empty. */
      const limit = (label, name, key, usual, max) => { const n = h('input', { type: 'number', class: 'field', min: 1, max, value: t[key] || usual, 'aria-label': name, disabled: !t[key] }), save = () => { const v = Math.round(+n.value); n.value = v >= 1 && v <= max ? v : t[key] || usual; edit({ [key]: +n.value }); }; n.addEventListener('change', save); return h('div', { class: 'when-row' }, tick(label, !!t[key], (on) => { n.disabled = !on; if (on) save(); else edit({ [key]: 0 }); }), n, 'minute(s)'); };
      return [
        { id: 'task', label: 'Task', build: () => {
          const name = h('input', { class: 'field', id: `tp-n-${win.id}`, maxLength: 60, value: t.name, autocomplete: 'off' }), app = h('select', { class: 'field', id: `tp-a-${win.id}` }, allApps().filter((a) => a.category || a.id === t.app).sort((a, b) => a.name.localeCompare(b.name)).map((a) => h('option', { value: a.id, selected: a.id === t.app }, a.name))), note = h('textarea', { class: 'field', id: `tp-c-${win.id}`, rows: 4, maxLength: 200 }, t.note || '');
          name.addEventListener('input', () => { if (name.value.trim()) edit({ name: name.value.trim() }); }); name.addEventListener('blur', () => { if (!name.value.trim()) name.value = t.name; }); app.addEventListener('change', () => edit({ app: app.value })); note.addEventListener('input', () => edit({ note: note.value }));
          return h('div', { class: 'display-tab task-form' }, h('label', { for: name.id }, 'Name:'), name, h('label', { for: app.id }, 'Run:'), app, h('label', { for: note.id }, 'Comments:'), note, tick('Enabled (scheduled task runs at specified time)', t.on, (on) => edit({ on })));
        } },
        { id: 'schedule', label: 'Schedule', build: () => {
          const says = h('p', { class: 'task-says', role: 'status' }), box = h('div', { class: 'display-tab' }), kind = h('select', { class: 'field', id: `tp-k-${win.id}` }, KINDS.map(([v, l]) => h('option', { value: v, selected: v === t.when }, l)));
          const ends = h('div', { class: 'display-tab' }), stamp = (label, key) => { const el = h('input', { type: 'date', class: 'field', value: t[key] || today(), 'aria-label': label, disabled: key === 'end' && !t.end }); el.addEventListener('change', () => { if (el.value) edit({ [key]: el.value }); else el.value = t[key] || today(); }); return el; };
          const draw = () => { box.replaceChildren(...scheduleFields(t, () => edit({}))); const stop = stamp('End date', 'end'); ends.hidden = ['once', 'logon', 'idle'].includes(t.when); ends.replaceChildren(h('div', { class: 'when-row' }, h('span', { 'aria-hidden': 'true' }, 'Start date:'), stamp('Start date', 'start')), h('div', { class: 'when-row' }, tick('End date:', !!t.end, (on) => { stop.disabled = !on; edit({ end: on ? stop.value : '' }); }), stop)); };
          refresh = () => { const n = nextRun(t); says.textContent = `${when(t)}${n ? `. Next run: ${formatDate(n)}` : t.on && !['logon', 'idle'].includes(t.when) ? '. It will not run again.' : ''}`; };
          kind.addEventListener('change', () => { t.when = kind.value; draw(); edit({}); }); draw(); refresh();
          return h('div', { class: 'display-tab' }, says, h('div', { class: 'when-row' }, h('label', { for: kind.id }, 'Schedule Task:'), kind), h('fieldset', null, h('legend', null, 'When to run'), box), ends);
        } },
        { id: 'settings', label: 'Settings', build: () => h('div', { class: 'display-tab' },
          h('fieldset', null, h('legend', null, 'Scheduled Task Completed'), tick('Delete the task if it is not scheduled to run again.', !!t.remove, (on) => edit({ remove: on })), limit('Stop the task if it runs for', 'Minutes before stopping', 'stopAfter', 60, 5999)),
          h('fieldset', null, h('legend', null, 'Idle Time'), limit('Only start the task if the computer has been idle for', 'Minutes idle before starting', 'onlyIdle', 10, 999)),
          h('fieldset', null, h('legend', null, 'Power Management'), tick('Don\'t start the task if the computer is running on batteries.', !!t.noBattery, (on) => edit({ noBattery: on })))) },
      ];
    }, { dirty, commit });
    win.scope.add(settings.on('tasks', () => { if (!all().some((x) => x.id === id)) win.close(); }));
  },
});

register({
  id: 'addtask', name: 'Scheduled Task Wizard', icon: 'datetime', category: null, width: 480, height: 400, minWidth: 300, minHeight: 350, resizable: false, single: true,
  open(win) {
    const apps = allApps().filter((a) => a.category).sort((a, b) => a.name.localeCompare(b.name)), t = { id: `t${Date.now().toString(36)}`, name: '', app: '', when: 'daily', time: '09:00', day: 1, on: true, last: 0 }; let more = false;
    const app = h('select', { class: 'field', size: 9, id: `at-a-${win.id}`, 'aria-label': 'Program' }, apps.map((a, i) => h('option', { value: a.id, selected: !i }, a.name)));
    const name = h('input', { class: 'field', type: 'text', maxLength: 60, id: `at-n-${win.id}`, autocomplete: 'off' }), err = h('p', { class: 'hint', role: 'alert' });
    const every = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['once', 'One time only'], ['logon', 'When I log on'], ['idle', 'When the computer is idle']];
    wizard(win, [
      () => [h('h2', null, 'Schedule a task'), h('p', null, 'This wizard opens a program for you at a time you choose.'), h('p', null, 'Tasks run while this page is open and you are signed in.')],
      () => ({ body: [h('h2', null, 'Click the program you want to open'), app], ok: () => { if (!app.value) return false; t.app = app.value; name.value = getApp(app.value).name; return true; } }),
      () => { err.textContent = ''; return { body: [h('h2', null, 'Name this task'), h('label', { for: name.id }, 'Task name:'), name, err, h('fieldset', { class: 'plain' }, h('legend', null, 'Perform this task:'), every.map(([v, l]) => radio('every', v, l, t.when === v, (x) => { t.when = x; })))], ok: () => { t.name = name.value.trim(); if (t.name) return true; err.textContent = 'Type a name for the task.'; name.focus(); return false; } }; },
      () => [h('h2', null, t.when === 'logon' ? 'When you log on' : t.when === 'idle' ? 'When the computer is idle' : 'Select the time you want this task to start'), ...scheduleFields(t)],
      () => { const c = h('input', { type: 'checkbox', checked: more }); c.addEventListener('change', () => { more = c.checked; }); return [h('h2', null, 'You have scheduled this task'), h('p', null, h('b', null, t.name)), h('p', null, `Windows will open ${getApp(t.app).name}: ${when(t).replace(/^./, (x) => x.toLowerCase())}.`), h('label', { class: 'check-row' }, c, ' Open advanced properties for this task when I click Finish'), h('p', null, 'To add this task, click Finish.')]; },
    ], () => { settings.set('tasks', [...all(), t].slice(-LIMIT)); launch('tasks'); if (more) launch('taskprops', { task: t.id }); });
  },
});
