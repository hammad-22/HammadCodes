// Power Calculator, one of the PowerToys: formulas are typed, functions can be
// named, and those of one input are drawn. The math is in js/core/formula.js.
import { register } from '../core/registry.js';
import { clamp, h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { FUNCTIONS, UNITS, Worksheet, FormulaError, convert, format, gridStep } from '../core/formula.js';

const INKS = ['#c23b2a', '#1f5fc9', '#2b7a17', '#8a3ab0', '#b56a00', '#0c7f86'];
const HOME = { x: 0, y: 0, k: 28 };

register({
  id: 'powercalc', name: 'Power Calculator', icon: 'powercalc', category: 'PowerToys', width: 660, height: 540, minWidth: 300, minHeight: 420, keywords: 'powertoys calculator graph function plot formula convert units',
  open(win, args, os) {
    const s = win.scope, saved = settings.get('powerCalc'), sheet = new Worksheet(saved), hidden = new Set(saved.hidden || []), lines = []; let view = { ...HOME }, trace = null, at = 0, draft = '';
    const cv = h('canvas', { class: 'pc-graph', tabIndex: 0, role: 'img' }), x = cv.getContext('2d'), spot = h('output', { class: 'pc-spot' });
    const fns = h('ul', { class: 'pc-list', 'aria-label': 'Functions' }), vars = h('ul', { class: 'pc-list', 'aria-label': 'Variables' });
    const log = h('div', { class: 'pc-log selectable', role: 'log', 'aria-label': 'Results', tabIndex: 0 }), input = h('input', { type: 'text', class: 'field', 'aria-label': 'Formula', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, maxLength: 400, 'data-autofocus': '' });
    const btn = (label, name, fn) => h('button', { type: 'button', class: 'btn small', 'aria-label': name, title: name, onclick: fn }, label);
    const stage = h('div', { class: 'pc-stage' }, cv, spot, h('div', { class: 'pc-zoom' }, btn('+', 'Zoom in', () => zoom(1.5)), btn('−', 'Zoom out', () => zoom(1 / 1.5)), btn('0', 'Back to the middle', () => { view = { ...HOME }; paint(); })));
    const form = h('form', { class: 'pc-entry', onsubmit: (e) => { e.preventDefault(); enter(input.value); } }, input, h('button', { type: 'submit', class: 'btn' }, 'Enter'));
    win.body.append(h('div', { class: 'powercalc' }, stage, h('div', { class: 'pc-side' }, h('h3', null, 'Functions'), fns, h('h3', null, 'Variables'), vars), log, form));

    const drawn = () => sheet.functions.filter((f) => f.params.length === 1), inkOf = (f) => INKS[drawn().indexOf(f) % INKS.length];
    const keep = () => settings.set('powerCalc', { ...sheet.toJSON(), hidden: [...hidden].filter((n) => sheet.env.fns[n]) });
    function say(src, answer, bad = false) { lines.push(src); log.append(h('p', { class: 'pc-src' }, src), h('p', { class: bad ? 'pc-bad' : 'pc-answer' }, answer)); while (log.children.length > 200) log.firstChild.remove(); log.scrollTop = log.scrollHeight; }
    function enter(src) {
      src = src.trim(); if (!src) return; at = 0; draft = '';
      try {
        if (/^clear$/i.test(src)) { log.replaceChildren(); input.value = ''; return; }
        const r = sheet.enter(src); if (r.fn) hidden.delete(r.fn.name);
        say(src, r.fn ? `${r.fn.name} is ready.${r.fn.params.length === 1 ? ' It is on the graph.' : ''}` : `${r.name ? `${r.name} = ` : '= '}${format(r.value)}`); input.value = ''; keep(); list(); paint();
      } catch (err) { if (!(err instanceof FormulaError)) throw err; say(src, err.message, true); input.select(); }
    }
    function list() {
      const empty = (t) => h('li', { class: 'pc-empty' }, t), away = (name) => h('button', { type: 'button', class: 'pc-remove', 'aria-label': `Remove ${name}`, title: `Remove ${name}`, onclick: () => { sheet.forget(name); keep(); list(); paint(); input.focus(); } }, '×');
      fns.replaceChildren(...(sheet.functions.length ? sheet.functions.map((f) => {
        const one = f.params.length === 1, c = h('input', { type: 'checkbox', checked: one && !hidden.has(f.name), disabled: !one, 'aria-label': `Draw ${f.name}` }); c.addEventListener('change', () => { if (c.checked) hidden.delete(f.name); else hidden.add(f.name); keep(); paint(); });
        return h('li', null, c, h('i', { style: { background: one ? inkOf(f) : 'transparent' }, 'aria-hidden': 'true' }), h('button', { type: 'button', class: 'pc-pick', title: 'Edit', onclick: () => { input.value = f.src; input.focus(); } }, f.src), away(f.name));
      }) : [empty('Try f(x) = sin(x)')]));
      vars.replaceChildren(...(sheet.variables.length ? sheet.variables.map(([k, v]) => h('li', null, h('button', { type: 'button', class: 'pc-pick', title: 'Edit', onclick: () => { input.value = `${k} = ${format(v)}`; input.focus(); } }, `${k} = ${format(v)}`), away(k))) : [empty('Try r = 5')]));
    }

    // ---- The graph ----
    const size = () => ({ w: cv.width / (cv.k || 1), hh: cv.height / (cv.k || 1) }), toX = (px) => (px - size().w / 2) / view.k + view.x;
    function zoom(by, px, py) {
      const { w, hh } = size(), k = clamp(view.k * by, 0.001, 1e6); px ??= w / 2; py ??= hh / 2;
      view = { x: view.x + (px - w / 2) * (1 / view.k - 1 / k), y: view.y - (py - hh / 2) * (1 / view.k - 1 / k), k }; paint();
    }
    function paint() {
      const { w, hh } = size(); if (!w) return; const X = (v) => (v - view.x) * view.k + w / 2, Y = (v) => hh / 2 - (v - view.y) * view.k, step = gridStep(view.k), text = (v) => format(Number(v.toPrecision(6)));
      x.setTransform(cv.k, 0, 0, cv.k, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh); x.font = '10px Tahoma, Verdana, sans-serif'; x.lineWidth = 1;
      const rule = (from, to, at2) => { for (let i = Math.ceil(from / step); i * step <= to; i++) at2(i * step, i === 0); }, crisp = (v) => Math.round(v) + 0.5;
      const axisX = clamp(X(0), 2, w - 30), axisY = clamp(Y(0), 2, hh - 14);
      rule(toX(0), toX(w), (v, zero) => { x.strokeStyle = zero ? '#33415e' : '#dfe6f2'; x.beginPath(); x.moveTo(crisp(X(v)), 0); x.lineTo(crisp(X(v)), hh); x.stroke(); });
      rule(view.y - hh / 2 / view.k, view.y + hh / 2 / view.k, (v, zero) => { x.strokeStyle = zero ? '#33415e' : '#dfe6f2'; x.beginPath(); x.moveTo(0, crisp(Y(v))); x.lineTo(w, crisp(Y(v))); x.stroke(); });
      x.fillStyle = '#56617a'; x.textBaseline = 'top'; rule(toX(0), toX(w), (v, zero) => { if (!zero) x.fillText(text(v), X(v) + 3, axisY + 2); }); rule(view.y - hh / 2 / view.k, view.y + hh / 2 / view.k, (v, zero) => { if (!zero) x.fillText(text(v), axisX + 3, Y(v) + 2); });
      const shown = drawn().filter((f) => !hidden.has(f.name));
      for (const f of shown) {
        x.strokeStyle = inkOf(f); x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); let last = NaN;
        for (let px = 0; px <= w; px += 0.5) {
          const v = sheet.at(f.name, toX(px)), y = clamp(Y(v), -1e4, 1e4); if (!Number.isFinite(v)) { last = NaN; continue; }
          // A leap from one side of the picture to the other is a gap, as in tan(x), not a wall.
          if (Number.isNaN(last) || (Math.abs(y - last) > hh && (y < 0) !== (last < 0))) x.moveTo(px, y); else x.lineTo(px, y); last = y;
        }
        x.stroke();
      }
      if (trace !== null && shown.length) {
        const f = shown.find((g) => g.name === trace.name) || shown[0], v = sheet.at(f.name, trace.x), px = X(trace.x); if (px < 0 || px > w) trace = null; else {
          x.strokeStyle = '#9aa6bd'; x.lineWidth = 1; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(px, 0); x.lineTo(px, hh); x.stroke(); x.setLineDash([]);
          if (Number.isFinite(v)) { x.fillStyle = inkOf(f); x.beginPath(); x.arc(px, Y(v), 4, 0, 7); x.fill(); }
          spot.textContent = `${f.name}(${text(trace.x)}) ${Number.isFinite(v) ? `= ${text(v)}` : 'has no value'}`; } }
      if (trace === null || !shown.length) spot.textContent = '';
      cv.setAttribute('aria-label', shown.length ? `Graph of ${shown.map((f) => f.src).join('; ')}. Arrow keys follow the line, Shift and arrow keys move the graph, plus and minus zoom.` : 'Graph, empty');
    }
    const fit = () => { const w = stage.clientWidth, hh = stage.clientHeight; if (!w || !hh) return; cv.k = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * cv.k); cv.height = Math.round(hh * cv.k); log.scrollTop = log.scrollHeight; paint(); };
    const look = new ResizeObserver(() => requestAnimationFrame(() => { if (!win.closed) fit(); })); look.observe(stage); s.add(() => look.disconnect());
    const where = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * size().w, ((e.clientY - r.top) / r.height) * size().hh]; };
    const fingers = new Map(); let spread = 0;
    s.on(cv, 'pointerdown', (e) => { if (e.button) return; try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } fingers.set(e.pointerId, where(e)); spread = 0; cv.classList.add('held'); });
    s.on(cv, 'pointermove', (e) => {
      const p = where(e), was = fingers.get(e.pointerId);
      if (!was) { const shown = drawn().filter((f) => !hidden.has(f.name)), vx = toX(p[0]), vy = view.y - (p[1] - size().hh / 2) / view.k, far = (f) => { const d = Math.abs(sheet.at(f.name, vx) - vy); return Number.isNaN(d) ? Infinity : d; }; trace = shown.length ? { x: vx, name: shown.reduce((a, b) => (far(b) < far(a) ? b : a)).name } : null; paint(); return; }
      fingers.set(e.pointerId, p); trace = null;
      if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (spread) zoom(d / spread, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); spread = d; } else { view.x -= (p[0] - was[0]) / view.k; view.y += (p[1] - was[1]) / view.k; paint(); }
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) s.on(cv, t, (e) => { fingers.delete(e.pointerId); spread = 0; if (!fingers.size) cv.classList.remove('held'); });
    s.on(cv, 'pointerleave', () => { if (!fingers.size && trace) { trace = null; paint(); } });
    s.on(cv, 'wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, ...where(e)); }, { passive: false });
    s.on(cv, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], shown = drawn().filter((f) => !hidden.has(f.name));
      if (d && (e.shiftKey || !shown.length)) { view.x += (d[0] * 40) / view.k; view.y += (d[1] * 40) / view.k; paint(); } else if (d) {
        const i = trace ? Math.max(0, shown.findIndex((f) => f.name === trace.name)) : 0; trace = d[0] ? { x: trace ? (Math.round(trace.x / (gridStep(view.k) / 10)) + d[0]) * (gridStep(view.k) / 10) : view.x, name: shown[i].name } : { x: trace?.x ?? view.x, name: shown[(i - d[1] + shown.length) % shown.length].name };
        if (Math.abs(trace.x - view.x) * view.k > size().w / 2 - 8) view.x = trace.x; paint(); os.announce(spot.textContent);
      } else if (e.key === '+' || e.key === '=') zoom(1.5); else if (e.key === '-') zoom(1 / 1.5); else if (e.key === '0' || e.key === 'Home') { view = { ...HOME }; trace = null; paint(); } else return;
      e.preventDefault();
    });

    // ---- Typing ----
    s.on(input, 'keydown', (e) => { // the lines typed before, as in Command Prompt
      const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!d || !lines.length) return; e.preventDefault(); if (!at) draft = input.value;
      at = clamp(at + d, 0, lines.length); input.value = at ? lines.at(-at) : draft; input.setSelectionRange(input.value.length, input.value.length);
    });
    const insert = (t, back = 0) => { input.setRangeText(t, input.selectionStart, input.selectionEnd, 'end'); const p = input.selectionStart - back; input.focus(); input.setSelectionRange(p, p); };
    const conversions = (kind) => os.dialogs.modal({ title: 'Conversions', owner: win, width: 330, build(w, done) {
      const pick = (label, list2, v) => { const el = h('select', { class: 'field', 'aria-label': label }, list2.map((t) => h('option', { value: t }, t))); el.value = v; el.addEventListener('change', work); return el; };
      const amount = h('input', { type: 'text', class: 'field', 'aria-label': 'Value', value: format(sheet.env.vars.ans || 1), 'data-autofocus': '' }), answer = h('output', { class: 'pc-converted' }), put = h('button', { type: 'button', class: 'btn', onclick: () => { done(true); insert(format(value)); } }, 'Insert');
      const names = (k) => Object.keys(UNITS[k]), from = pick('From', names(kind), names(kind)[0]), to = pick('To', names(kind), names(kind)[1]); let value = 0;
      function work() { try { value = convert(kind, from.value, to.value, new Worksheet(sheet.toJSON()).enter(amount.value).value); answer.textContent = `${format(value)} ${to.value.toLowerCase().replace(/celsius|fahrenheit|kelvin/, (t) => t[0].toUpperCase() + t.slice(1))}`; put.disabled = false; } catch (err) { if (!(err instanceof FormulaError)) throw err; answer.textContent = err.message; put.disabled = true; } }
      amount.addEventListener('input', work); work();
      const row = (label, el) => h('label', { class: 'pc-row' }, h('span', null, label), el);
      w.body.append(h('div', { class: 'tool-pad' }, h('strong', null, kind), row('Value:', amount), row('From:', from), row('To:', to), answer), h('div', { class: 'button-row' }, put, h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Close')));
    } });
    const help = () => os.dialogs.alert({ title: 'Power Calculator', owner: win, text: 'Type a formula and press Enter.\n\n2pi 5^2\nr = 5\nf(x) = r sin(x)\nf(2) + 1\n\nA function of one input is drawn on the graph. "ans" is the last result, and the up arrow brings back what you typed. "clear" empties the list.\n\nDrag the graph to move it and turn the wheel to zoom. With the keyboard, arrow keys follow the line, Shift and arrow keys move the graph.' });
    const drop = async (label, names) => { if (!names.length || !(await os.dialogs.confirm({ title: 'Power Calculator', owner: win, icon: 'question', text: `Remove all ${label}?`, buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] }))) return; for (const n of names) sheet.forget(n); keep(); list(); paint(); };
    win.setMenu(() => [
      { label: '&File', items: [{ label: 'Remove All &Functions', disabled: !sheet.functions.length, action: () => drop('functions', sheet.functions.map((f) => f.name)) }, { label: 'Remove All &Variables', disabled: !sheet.variables.length, action: () => drop('variables', sheet.variables.map(([k]) => k)) }, { label: '&Clear Results', disabled: !log.children.length, action: () => log.replaceChildren() }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Insert', items: [['Trigonometry', FUNCTIONS.slice(0, 9)], ['Roots and logs', FUNCTIONS.slice(9, 15)], ['Rounding', ['abs', 'floor', 'ceil', 'round', 'sign']], ['More', ['fact', 'min', 'max', 'avg', 'mod', 'gcd', 'lcm']]].map(([label, list2]) => ({ label: `&${label}`, items: list2.map((f) => ({ label: `${f}()`, action: () => insert(`${f}()`, 1) })) })).concat([{ sep: true }, { label: '&pi', action: () => insert('pi') }, { label: '&e', action: () => insert('e') }]) },
      { label: '&Angles', items: [{ label: '&Radians', radio: !sheet.degrees, action: () => { sheet.setDegrees(false); keep(); paint(); } }, { label: '&Degrees', radio: sheet.degrees, action: () => { sheet.setDegrees(true); keep(); paint(); } }] },
      { label: '&Conversions', items: Object.keys(UNITS).map((k) => ({ label: `&${k}...`, action: () => conversions(k) })) },
      { label: '&Help', items: [{ label: '&How to Use', icon: 'help', action: help }] },
    ]);
    list(); paint();
  },
});
