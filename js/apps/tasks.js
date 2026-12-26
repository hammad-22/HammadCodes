// Scheduled Tasks: opens a program at a set time, while the page is open.
import { timeText } from '../core/region.js';
import { register, launch, allApps, getApp } from '../core/registry.js';
import { h, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { wizard, radio } from '../core/wizard.js';
import { services } from '../core/services.js';
import { DAYS, nextRun, isDue } from '../core/schedule.js';

const LIMIT = 20, all = () => settings.get('tasks');
const change = (id, part) => settings.set('tasks', all().map((t) => (t.id === id ? { ...t, ...part } : t)));
const clock = (time) => { const [a, b] = time.split(':'); return timeText(new Date(2026, 0, 1, a, b), { hour: 'numeric', minute: '2-digit' }); };
const when = (t) => (!t.on ? 'Disabled' : t.when === 'logon' ? 'When I log on' : t.when === 'daily' ? `At ${clock(t.time)} every day` : `At ${clock(t.time)} every ${DAYS[t.day]}`);
const run = (t) => { change(t.id, { last: Date.now() }); launch(t.app); };

/** Watches the clock and sign-ins. Called once at startup. */
export function startTasks(os) {
  let from = Date.now();
  setInterval(() => { const to = Date.now(); if (os.shell.state === 'desktop' && services.running('schedule')) for (const t of all()) if (isDue(t, from, to)) run(t); from = to; }, 5000);
  os.bus.on('state', (now) => { if (now === 'desktop' && !os.wm.topLevel().length) setTimeout(() => { if (services.running('schedule')) for (const t of all()) if (t.on && t.when === 'logon') run(t); }, 900); });
}

register({
  id: 'tasks', name: 'Scheduled Tasks', icon: 'datetime', category: 'System', width: 600, height: 360, minWidth: 300, minHeight: 260, single: true, keywords: 'schedule timer reminder open program at time',
  open(win, args, os) {
    let sel = null; const list = h('div', { class: 'ox-list sched', role: 'listbox', 'aria-label': 'Scheduled tasks', tabIndex: 0, 'data-autofocus': '' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const one = () => all().find((t) => t.id === sel), add = () => launch('addtask');
    async function remove() { const t = one(); if (t && await os.dialogs.confirm({ title: 'Confirm File Delete', owner: win, icon: 'question', text: `Are you sure you want to delete "${t.name}"?` })) settings.set('tasks', all().filter((x) => x.id !== t.id)); }
    const items = () => { const t = one(); return [{ label: '&Run', disabled: !t, action: () => run(t) }, { label: '&Enabled', checked: !!t?.on, disabled: !t, action: () => change(t.id, { on: !t.on }) }, { sep: true }, { label: '&Delete', shortcut: 'Del', disabled: !t, action: remove }]; };
    function draw() {
      const tasks = all(); if (!one()) sel = tasks[0]?.id || null;
      const row = (id, ic, ...cells) => h('div', { role: 'option', class: 'ox-row', id: `st${win.id}-${id}`, dataset: { id }, 'aria-selected': String(id === (sel || 'add')) }, icon(ic, 16), cells.map((c) => h('span', null, c)));
      list.replaceChildren(row('add', 'datetime', 'Add Scheduled Task', '', '', ''), ...tasks.map((t) => { const n = nextRun(t); return row(t.id, getApp(t.app)?.icon || 'file', t.name, when(t), n ? formatDate(n) : t.on ? 'At log on' : 'Never', t.last ? formatDate(t.last) : 'Never'); }));
      list.setAttribute('aria-activedescendant', `st${win.id}-${sel || 'add'}`); status.firstChild.textContent = tasks.length ? `${tasks.length} task${tasks.length === 1 ? '' : 's'}. ${services.running('schedule') ? 'They run while this page is open.' : 'The Task Scheduler service is stopped, so they will not run by themselves.'}` : 'Nothing is scheduled.';
    }
    win.scope.on(services, 'schedule', draw);
    const pick = (e) => { const id = e.target.closest('.ox-row')?.dataset.id; if (id && id !== 'add' && id !== sel) { sel = id; draw(); } return id; };
    list.addEventListener('click', (e) => { if (pick(e) === 'add') add(); }); list.addEventListener('dblclick', (e) => { const id = pick(e); if (id && id !== 'add') run(one()); });
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (pick(e) !== 'add') os.menu(items(), { x: e.clientX, y: e.clientY }, { label: 'Task' }); });
    list.addEventListener('keydown', (e) => { const ids = all().map((t) => t.id), i = ids.indexOf(sel), to = { ArrowDown: i + 1, ArrowUp: i - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (ids[to]) { sel = ids[to]; draw(); } } else if (e.key === 'Delete') { e.preventDefault(); remove(); } else if (e.key === 'Enter') { e.preventDefault(); if (one()) run(one()); else add(); } });
    win.setMenu(() => [{ label: '&File', items: [{ label: '&Add Scheduled Task...', disabled: all().length >= LIMIT, action: add }, { sep: true }, ...items(), { sep: true }, { label: '&Close', action: () => win.close() }] }, { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] }]);
    win.scope.add(settings.on('tasks', draw)); win.scope.interval(draw, 30000);
    win.body.append(h('div', { class: 'ox-main' }, h('div', { class: 'ox-cols sched', 'aria-hidden': 'true' }, ['Name', 'Schedule', 'Next Run Time', 'Last Run Time'].map((t) => h('span', null, t))), list), status); draw();
  },
});

register({
  id: 'addtask', name: 'Scheduled Task Wizard', icon: 'datetime', category: null, width: 480, height: 400, minWidth: 300, minHeight: 350, resizable: false, single: true,
  open(win) {
    const apps = allApps().filter((a) => a.category).sort((a, b) => a.name.localeCompare(b.name)); let every = 'daily';
    const app = h('select', { class: 'field', size: 9, id: `at-a-${win.id}`, 'aria-label': 'Program' }, apps.map((a, i) => h('option', { value: a.id, selected: !i }, a.name)));
    const name = h('input', { class: 'field', type: 'text', maxLength: 60, id: `at-n-${win.id}`, autocomplete: 'off' }), time = h('input', { class: 'field', type: 'time', id: `at-t-${win.id}`, value: '09:00' }), day = h('select', { class: 'field', id: `at-d-${win.id}` }, DAYS.map((d, i) => h('option', { value: i, selected: i === 1 }, d))), err = h('p', { class: 'hint', role: 'alert' });
    const task = () => ({ id: `t${Date.now().toString(36)}`, name: name.value.trim(), app: app.value, when: every, time: time.value || '09:00', day: Number(day.value), on: true, last: 0 });
    wizard(win, [
      () => [h('h2', null, 'Schedule a task'), h('p', null, 'This wizard opens a program for you at a time you choose.'), h('p', null, 'Tasks run while this page is open and you are signed in.')],
      () => ({ body: [h('h2', null, 'Click the program you want to open'), app], ok: () => { if (!app.value) return false; name.value = getApp(app.value).name; return true; } }),
      () => { err.textContent = ''; return { body: [h('h2', null, 'Name this task'), h('label', { for: name.id }, 'Task name:'), name, err, h('fieldset', { class: 'plain' }, h('legend', null, 'Perform this task:'), radio('every', 'daily', 'Daily', every === 'daily', (v) => { every = v; }), radio('every', 'weekly', 'Weekly', every === 'weekly', (v) => { every = v; }), radio('every', 'logon', 'When I log on', every === 'logon', (v) => { every = v; }))], ok: () => { if (name.value.trim()) return true; err.textContent = 'Type a name for the task.'; name.focus(); return false; } }; },
      () => { err.textContent = ''; return { body: every === 'logon' ? [h('h2', null, 'When you log on'), h('p', null, 'The program opens each time you sign in to Windows.')] : [h('h2', null, 'Select the time you want this task to start'), h('label', { for: time.id }, 'Start time:'), time, ...(every === 'weekly' ? [h('label', { for: day.id }, 'Day of the week:'), day] : []), err], ok: () => { if (every === 'logon' || time.value) return true; err.textContent = 'Choose a time.'; time.focus(); return false; } }; },
      () => [h('h2', null, 'You have scheduled this task'), h('p', null, h('b', null, name.value.trim())), h('p', null, `Windows will open ${getApp(app.value).name}: ${when(task()).toLowerCase().replace(/ (am|pm)/, (m) => m.toUpperCase())}.`), h('p', null, 'To add this task, click Finish.')],
    ], () => { settings.set('tasks', [...all(), task()].slice(-LIMIT)); launch('tasks'); });
  },
});
