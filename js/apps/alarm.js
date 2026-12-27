// Alarm Clock: alarms for days of the week, a kitchen timer and a stopwatch.
// What rings, and when, is in js/shell/alarms.js.
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { tabs } from '../core/tabs.js';
import { DAYS } from '../core/schedule.js';
import { dateText, timeText } from '../core/region.js';
import { clockText, daysText, MAX_ALARMS, RINGS, SNOOZES, SONGS, soon } from '../core/alarm.js';
import { ring } from '../shell/alarms.js';

const btn = (label, fn, props = {}) => h('button', { type: 'button', class: 'btn', onclick: fn, ...props }, label);
const at = (time) => { const [a, b] = time.split(':'); return timeText(new Date(2026, 0, 1, a, b), { hour: 'numeric', minute: '2-digit' }); };
const ringName = (id) => RINGS[id]?.name || SONGS.find((s) => s[0] === id)[1];
const ringPicker = (value, props = {}) => { const el = h('select', { class: 'field', ...props }, h('optgroup', { label: 'Alarms' }, Object.entries(RINGS).map(([id, r]) => h('option', { value: id }, r.name))), h('optgroup', { label: 'Songs' }, SONGS.map(([id, name]) => h('option', { value: id }, name)))); el.value = value; return el; };
/** A button that plays a ring, and stops it when pressed again or when the window closes. */
function tryIt(win, pick) { let on = null; const stop = () => { on?.dispose(); on = null; b.textContent = 'Play'; }, b = btn('Play', () => { if (on) stop(); else { on = win.scope.child('try'); ring(on, pick.value, false); b.textContent = 'Stop'; } }); pick.addEventListener('change', stop); return b; }

function edit(os, owner, old) {
  return os.dialogs.modal({ title: old ? 'Edit Alarm' : 'Add Alarm', owner, width: 380, build(w, done) {
    const a = old || { id: `a${Date.now().toString(36)}`, name: '', time: '07:30', days: [1, 2, 3, 4, 5], ring: 'chimes', snooze: 9, soft: false, on: true };
    const name = h('input', { type: 'text', class: 'field', id: `an-${w.id}`, value: a.name, maxLength: 60, placeholder: 'Alarm', autocomplete: 'off', 'data-autofocus': '' }), time = h('input', { type: 'time', class: 'field', id: `at-${w.id}`, value: a.time, required: true });
    const days = DAYS.map((d, i) => [i, h('input', { type: 'checkbox', checked: a.days.includes(i), 'aria-label': d, onchange: () => told() }), d.slice(0, 3)]), pick = ringPicker(a.ring, { id: `ar-${w.id}` });
    const snooze = h('select', { class: 'field', id: `as-${w.id}` }, SNOOZES.map((n) => h('option', { value: n, selected: n === a.snooze }, `${n} minutes`))), soft = h('input', { type: 'checkbox', checked: a.soft }), note = h('p', { class: 'hint', role: 'status' });
    const chosen = () => days.filter((d) => d[1].checked).map((d) => d[0]), told = () => { note.textContent = chosen().length ? `Rings: ${daysText(chosen())}.` : 'Rings once, the next time it is that time.'; }; told();
    w.body.append(h('form', { class: 'dialog-form', noValidate: true, onsubmit: (e) => { e.preventDefault(); if (!time.value) { time.focus(); note.textContent = 'Choose a time first.'; return; } done({ ...a, name: name.value.trim(), time: time.value, days: chosen(), once: soon(time.value), ring: pick.value, snooze: +snooze.value, soft: soft.checked, on: true }); } },
      h('div', { class: 'alarm-form' }, h('label', { for: time.id }, 'Time:'), time, h('label', { for: name.id }, 'Name:'), name, h('span', null, 'Days:'), h('div', { class: 'alarm-days', role: 'group', 'aria-label': 'Days' }, days.map(([, box, text]) => h('label', null, box, h('span', { 'aria-hidden': 'true' }, text)))), h('span'), note, h('label', { for: pick.id }, 'Sound:'), h('div', { class: 'saver-row' }, pick, tryIt(w, pick)), h('label', { for: snooze.id }, 'Snooze:'), snooze),
      h('label', { class: 'check-row' }, soft, ' Start quietly and get louder'), h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), btn('Cancel', () => done(null)))));
  } });
}

register({
  id: 'alarm', name: 'Alarm Clock', icon: 'alarm', category: 'Accessories', width: 440, height: 400, minWidth: 300, minHeight: 330, single: true, keywords: 'plus digital media wake timer stopwatch countdown snooze ring',
  open(win, args, os) {
    const s = win.scope, all = () => settings.get('alarms'), keep = (l) => settings.set('alarms', l); let sel = null;
    // ---- Alarms ----
    const list = h('div', { class: 'alarm-list scroll', role: 'listbox', 'aria-label': 'Alarms', tabIndex: 0 }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'));
    const add = async () => { if (all().length >= MAX_ALARMS) { os.dialogs.error(`There is room for ${MAX_ALARMS} alarms. Delete one first.`, 'Alarm Clock', win); return; } const a = await edit(os, win, null); if (a && !win.closed) { sel = a.id; keep([...all(), a]); list.focus(); } };
    const change = async () => { const old = all().find((a) => a.id === sel); if (!old) return; const a = await edit(os, win, old); if (a && !win.closed) { keep(all().map((x) => (x.id === a.id ? a : x))); list.focus(); } };
    const drop = () => { const l = all(), i = l.findIndex((a) => a.id === sel); if (i < 0) return; sel = (l[i + 1] || l[i - 1])?.id || null; keep(l.filter((_, k) => k !== i)); list.focus(); };
    const flip = (id) => keep(all().map((a) => (a.id === id ? { ...a, on: !a.on, once: soon(a.time) } : a)));
    const bEdit = btn('Edit...', change), bDrop = btn('Delete', drop);
    function draw() {
      const l = [...all()].sort((a, b) => a.time.localeCompare(b.time)); if (!l.some((a) => a.id === sel)) sel = l[0]?.id || null;
      list.replaceChildren(...(l.length ? l.map((a) => h('div', { role: 'option', id: `${win.id}-${a.id}`, class: `alarm-row${a.on ? '' : ' off'}`, 'aria-selected': String(a.id === sel), 'aria-label': `${a.name || 'Alarm'}, ${at(a.time)}, ${daysText(a.days)}, ${a.on ? 'on' : 'off'}`, dataset: { id: a.id } }, h('span', { class: 'alarm-check', 'aria-hidden': 'true' }, h('input', { type: 'checkbox', checked: a.on, tabIndex: -1 })), h('b', null, at(a.time)), h('span', null, a.name || 'Alarm', h('small', null, `${daysText(a.days)}, ${ringName(a.ring)}`)))) : [h('p', { class: 'empty-note' }, 'No alarms yet. Click Add to make one.')]));
      list.setAttribute('aria-activedescendant', sel ? `${win.id}-${sel}` : ''); bEdit.disabled = bDrop.disabled = !sel; tell();
    }
    function tell() { const n = os.alarms.next, today = n && new Date(n.at).toDateString() === new Date().toDateString(), text = n && n.name !== 'Timer' ? `Next: ${n.name}, ${today ? 'today' : dateText(n.at, { weekday: 'long', month: 'long', day: 'numeric' })} at ${timeText(n.at, { hour: 'numeric', minute: '2-digit' })}` : 'No alarm is set.'; if (status.firstChild.textContent !== text) status.firstChild.textContent = text; }
    s.on(list, 'click', (e) => { const r = e.target.closest('[data-id]'); if (!r) return; if (e.target.closest('.alarm-check')) { e.preventDefault(); sel = r.dataset.id; flip(sel); return; } sel = r.dataset.id; draw(); }); s.on(list, 'dblclick', (e) => { if (e.target.closest('[data-id]') && !e.target.closest('.alarm-check')) change(); });
    s.on(list, 'keydown', (e) => { const ids = [...list.querySelectorAll('[data-id]')].map((r) => r.dataset.id), i = ids.indexOf(sel), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: ids.length - 1 }[e.key]; if (to !== undefined) { if (ids[to]) { sel = ids[to]; draw(); list.querySelector('[aria-selected="true"]').scrollIntoView({ block: 'nearest' }); } } else if (e.key === ' ' && sel) flip(sel); else if (e.key === 'Enter') change(); else if (e.key === 'Delete') drop(); else return; e.preventDefault(); });

    // ---- Timer ----
    const num = (label, max, value) => h('input', { type: 'number', class: 'field alarm-num', min: 0, max, value, 'aria-label': label }), hours = num('Hours', 23, 0), mins = num('Minutes', 59, 5), secs = num('Seconds', 59, 0), left = h('output', { class: 'alarm-big', 'aria-label': 'Time left' }), bar = h('progress', { max: 1, value: 0, 'aria-label': 'Time passed' });
    const whole = (i) => Math.min(+i.max, Math.max(0, Math.floor(i.valueAsNumber) || 0)), set = () => whole(hours) * 3600 + whole(mins) * 60 + whole(secs);
    const go = btn('Start', () => { const t = os.alarms.timer; if (!t) { if (set()) os.alarms.startTimer(set()); else mins.focus(); } else if (t.end) os.alarms.pauseTimer(); else os.alarms.resumeTimer(); }), clear = btn('Clear', () => { os.alarms.stopTimer(); go.focus(); }), sound = ringPicker(settings.get('timerRing'), { 'aria-label': 'Sound when the time is up', onchange: () => settings.set('timerRing', sound.value) });
    const quick = [[30, '0:30'], [60, '1:00'], [180, '3:00'], [600, '10:00']].map(([n, t]) => btn(t, () => os.alarms.startTimer(n), { 'aria-label': `Start a timer of ${n < 60 ? `${n} seconds` : `${n / 60} minute${n === 60 ? '' : 's'}`}` }));
    function drawTimer() { const t = os.alarms.timer, n = t ? os.alarms.timeLeft : set(), text = clockText(n); if (left.textContent !== text) left.textContent = text; bar.value = t ? 1 - n / t.all : 0; const label = !t ? 'Start' : t.end ? 'Pause' : 'Continue'; if (go.textContent !== label) go.textContent = label; clear.disabled = !t; for (const i of [hours, mins, secs]) i.disabled = !!t; }
    for (const i of [hours, mins, secs]) s.on(i, 'input', drawTimer);

    // ---- Stopwatch ----
    let began = 0, kept = 0, laps = []; const face = h('output', { class: 'alarm-big', 'aria-label': 'Stopwatch', 'aria-live': 'off' }), lapList = h('ol', { class: 'alarm-laps scroll', 'aria-label': 'Laps', tabIndex: 0 });
    const passed = () => kept + (began ? performance.now() - began : 0), exact = (ms) => `${clockText(Math.floor(ms / 1000))}.${String(Math.floor(ms / 10) % 100).padStart(2, '0')}`;
    const run = btn('Start', () => { if (began) { kept = passed(); began = 0; } else began = performance.now(); drawWatch(); }), lap = btn('Lap', () => { if (began) { laps.unshift(passed()); laps = laps.slice(0, 99); } else { kept = 0; laps = []; run.focus(); } drawWatch(); });
    function drawWatch() { face.textContent = exact(passed()); run.textContent = began ? 'Stop' : 'Start'; lap.textContent = began || !kept ? 'Lap' : 'Reset'; lap.disabled = !began && !kept; if (lapList.childElementCount !== laps.length) lapList.replaceChildren(...laps.map((t, i) => h('li', { value: laps.length - i }, `${exact(t)}  (+${exact(t - (laps[i + 1] || 0))})`))); }

    const t = tabs([
      { id: 'alarms', label: 'Alarms', build: () => h('div', { class: 'alarm-page' }, list, h('div', { class: 'button-row' }, btn('Add...', add), bEdit, bDrop)) },
      { id: 'timer', label: 'Timer', build: () => h('div', { class: 'alarm-page' }, left, bar, h('div', { class: 'alarm-set' }, hours, h('span', { 'aria-hidden': 'true' }, 'h'), mins, h('span', { 'aria-hidden': 'true' }, 'min'), secs, h('span', { 'aria-hidden': 'true' }, 's')), h('div', { class: 'alarm-set' }, quick), h('div', { class: 'alarm-set' }, h('span', null, 'Sound:'), sound, tryIt(win, sound)), h('div', { class: 'button-row' }, go, clear)) },
      { id: 'watch', label: 'Stopwatch', build: () => h('div', { class: 'alarm-page' }, face, lapList, h('div', { class: 'button-row' }, run, lap)) },
    ], { label: 'Alarm Clock' });
    s.loop(() => { if (began && face.isConnected) face.textContent = exact(passed()); });
    s.on(settings, 'alarms', draw); s.on(os.alarms, 'change', () => { drawTimer(); tell(); });
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Add Alarm...', action: () => { t.show('alarms'); add(); } }, { label: '&Edit Alarm...', disabled: !sel || t.current !== 'alarms', action: change }, { label: '&Delete Alarm', disabled: !sel || t.current !== 'alarms', action: drop }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Tools', items: [{ label: 'Turn All &Off', disabled: !all().some((a) => a.on), action: () => keep(all().map((a) => ({ ...a, on: false }))) }, { label: '&Volume Control...', icon: 'volume', action: () => launch('volume') }] },
      { label: '&Help', items: [{ label: '&About Alarm Clock', action: () => os.dialogs.alert({ title: 'Alarm Clock', owner: win, icon: 'alarm', text: 'Alarms and the timer ring while this page is open, also after you close this window. They cannot ring when the page or the computer is off.' }) }] },
    ]);
    win.body.append(t.strip, t.panel, status); draw(); drawTimer(); drawWatch(); if (args.tab) t.show(args.tab); win.on('args', (a) => a.tab && t.show(a.tab));
  },
});
