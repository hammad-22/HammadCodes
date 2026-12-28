import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { Calculator, formatNumber } from '../core/calc-engine.js';
import { Scientific } from '../core/calc-sci.js';

const ROWS = [['MC', '7', '8', '9', '/', 'sqrt'], ['MR', '4', '5', '6', '*', '%'], ['MS', '1', '2', '3', '-', '1/x'], ['M+', '0', '+/-', '.', '+', '=']];
const NAMES = { MC: 'Memory clear', MR: 'Memory recall', MS: 'Memory store', 'M+': 'Memory add', '/': 'Divide', '*': 'Multiply', '-': 'Subtract', '+': 'Add', '=': 'Equals', sqrt: 'Square root', '%': 'Percent', '1/x': 'Reciprocal', '+/-': 'Change sign', '.': 'Decimal point', Back: 'Backspace', CE: 'Clear entry', C: 'Clear' };
const FACE = { Back: 'Backspace' };
const KEYS = { Enter: '=', '=': '=', Backspace: 'Back', Delete: 'CE', Escape: 'C', ',': '.', x: '*', X: '*', '@': 'sqrt', r: '1/x', R: '1/x', F9: '+/-' };

const SCI_NAMES = { ...NAMES, C: 'C', E: 'E', Clr: 'Clear', sta: 'Statistics box', ave: 'Average', sum: 'Sum', dev: 'Standard deviation', dat: 'Add to statistics', fe: 'Scientific notation', '(': 'Open parenthesis', ')': 'Close parenthesis', dms: 'Degrees, minutes, seconds', exp: 'Exponent', ln: 'Natural logarithm', sin: 'Sine', cos: 'Cosine', tan: 'Tangent', pow: 'x to the power of y', log: 'Logarithm', cube: 'Cube', fact: 'Factorial', sq: 'Square', pi: 'Pi', mod: 'Modulo', and: 'Bitwise and', or: 'Bitwise or', xor: 'Bitwise exclusive or', lsh: 'Shift left', not: 'Bitwise not', int: 'Integer part' };
const SCI_FACE = { ...FACE, Clr: 'C', sta: 'Sta', ave: 'Ave', sum: 'Sum', dev: 's', dat: 'Dat', fe: 'F-E', exp: 'Exp', pow: ['x', 'y'], cube: ['x', '3'], sq: ['x', '2'], fact: 'n!', pi: 'π', mod: 'Mod', and: 'And', or: 'Or', xor: 'Xor', lsh: 'Lsh', not: 'Not', int: 'Int' };
const FUNCTIONS = [['sta', 'fe', '(', ')'], ['ave', 'dms', 'exp', 'ln'], ['sum', 'sin', 'pow', 'log'], ['dev', 'cos', 'cube', 'fact'], ['dat', 'tan', 'sq', '1/x']];
const MEMORY = ['MC', 'MR', 'MS', 'M+', 'pi'];
const NUMBERS = [['7', '8', '9', '/', 'mod', 'and'], ['4', '5', '6', '*', 'or', 'xor'], ['1', '2', '3', '-', 'lsh', 'not'], ['0', '+/-', '.', '+', '=', 'int'], ['A', 'B', 'C', 'D', 'E', 'F']];
const SCI_KEYS = { ...KEYS, Escape: 'Clr', '@': 'sq', '#': 'cube', '!': 'fact', '%': 'mod', '&': 'and', '|': 'or', '^': 'xor', '<': 'lsh', '~': 'not', ';': 'int', '(': '(', ')': ')', p: 'pi', s: 'sin', o: 'cos', t: 'tan', n: 'ln', l: 'log', y: 'pow', m: 'dms', v: 'fe', x: 'exp', X: 'exp', '*': '*' };
const BASE_KEYS = { F5: 'hex', F6: 'dec', F7: 'oct', F8: 'bin' }, SIZE_KEYS = { F2: ['dword', 'deg'], F3: ['word', 'rad'], F4: ['byte', 'grad'], F12: ['qword', ''] };
const GROUPS = { hex: [4, ' '], dec: [3, ','], oct: [3, ' '], bin: [4, ' '] };

register({
  id: 'calculator', name: 'Calculator', icon: 'calculator', category: 'Accessories', width: 0, height: 0, resizable: false, keywords: 'math add scientific hex binary sine statistics',
  open(win, args, os) {
    let c, stats = null, refresh = () => {};
    const sci = () => settings.get('calcView') === 'scientific', grouped = () => settings.get('calcGroup');
    const screen = h('output', { class: 'calc-screen selectable', 'aria-live': 'polite', 'aria-label': 'Display' });
    const mem = h('span', { class: 'calc-mem', 'aria-hidden': 'true' }), paren = h('span', { class: 'calc-mem', 'aria-hidden': 'true' });
    const shown = () => {
      if (c.error) return c.error;
      if (!grouped() || c.display.includes('e')) return c.display;
      const [n, gap] = GROUPS[sci() ? c.base : 'dec'];
      return c.display.replace(/^(-?)([\dA-F]+)/, (_, sign, d) => sign + d.replace(new RegExp(`\\B(?=([\\dA-F]{${n}})+(?![\\dA-F]))`, 'g'), gap));
    };
    const paint = () => { screen.textContent = shown(); screen.classList.toggle('whole', !c.error && !/[.e]/.test(c.display) && (!sci() || c.base === 'dec')); screen.classList.toggle('long', shown().length > (sci() ? 40 : 15)); mem.textContent = c.memory ? 'M' : ''; mem.title = c.memory ? `Memory: ${c.memory}` : 'Memory is empty'; refresh(); };
    const press = (k) => { if (k === 'sta') openStats(); else { c.press(k); if (k === 'dat') stats?.paint(); } paint(); };
    const key = (k) => { const face = (sci() ? SCI_FACE : FACE)[k] || k; return h('button', { type: 'button', class: `calc-key${/^[0-9.A-F]$|^\+\/-$/.test(k) && !(k === 'C' && !sci()) ? '' : k.startsWith('M') && k.length === 2 ? ' mem' : sci() && FUNCTIONS.flat().concat('pi').includes(k) ? ' fn' : ' op'}`, 'aria-label': (sci() ? SCI_NAMES : NAMES)[k] || k, dataset: { k }, onclick: () => press(k) }, Array.isArray(face) ? [face[0], h('sup', null, face[1])] : face); };
    const paste = async () => { try { const t = (await navigator.clipboard.readText()).replace(/[,\s]/g, '').toUpperCase(); if (!(sci() && c.whole ? /^[\dA-F]+$/ : /^-?(\d+\.?\d*|\.\d+)$/).test(t) || (sci() && [...t.replace(/[-.]/g, '')].some((d) => !c.allows(d)))) throw new Error(); press('CE'); for (const ch of t.replace('-', '').slice(0, 64)) c.press(ch); if (t.startsWith('-')) c.press('+/-'); paint(); } catch { os.dialogs.alert({ title: 'Calculator', text: 'There is no number on the clipboard that Calculator can read.', owner: win }); } };
    const copy = () => navigator.clipboard?.writeText(c.display).catch(() => os.dialogs.error('This browser did not allow copying.', 'Calculator', win));

    /** The numbers behind Ave, Sum and s, in a small window that stays open beside the keys. */
    function openStats() {
      if (stats) { stats.win.focus(); return; }
      c.data = [];
      os.dialogs.modal({ title: 'Statistics Box', owner: win, width: 230, modeless: true, build(box, done) {
        let at = -1; const list = h('div', { class: 'calc-data', role: 'listbox', tabIndex: 0, 'aria-label': 'Numbers', 'data-autofocus': '' }), count = h('p', { class: 'calc-count', role: 'status' });
        const btn = (t, name, fn) => h('button', { type: 'button', class: 'btn', title: name, 'aria-label': `${t}: ${name}`, onclick: fn }, t);
        const load = btn('LOAD', 'Put the selected number on the display', () => { c.load(c.data[at]); paint(); }), cd = btn('CD', 'Remove the selected number', () => { c.data.splice(at, 1); draw(); }), cad = btn('CAD', 'Remove every number', () => { c.data.length = 0; draw(); });
        const draw = () => { at = Math.min(at < 0 && c.data.length ? 0 : at, c.data.length - 1); list.replaceChildren(...c.data.map((n, i) => h('div', { role: 'option', 'aria-selected': String(i === at), onclick: () => { at = i; draw(); } }, String(n)))); count.textContent = `n=${c.data.length}`; for (const b of [load, cd, cad]) b.disabled = !c.data.length; list.children[at]?.scrollIntoView({ block: 'nearest' }); };
        list.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d && c.data.length) { e.preventDefault(); at = Math.max(0, Math.min(c.data.length - 1, at + d)); draw(); } else if (e.key === 'Delete' && c.data.length) { cd.click(); list.focus(); } });
        box.body.append(list, h('div', { class: 'button-row center' }, btn('RET', 'Go back to the calculator', () => win.focus()), load, cd, cad), count);
        stats = { win: box, paint: () => { at = c.data.length - 1; draw(); }, done }; draw();
      } }).then(() => { stats = null; c.data = null; if (!win.closed) paint(); });
      const room = os.wm.area(), r = win.rect, w = stats.win.rect.w + 6; // beside the keys where there is room, or else in the bottom corner
      stats.win.setRect(r.x + r.w + w <= room.w ? { x: r.x + r.w + 6, y: r.y } : r.x >= w ? { x: r.x - w, y: r.y } : { x: Math.max(0, room.w - w), y: Math.max(0, room.h - stats.win.el.offsetHeight) });
    }

    function sciBody() {
      const radio = (name, value, label, on, pick) => { const r = h('input', { type: 'radio', name: `${name}-${win.id}`, value, checked: on }); r.addEventListener('change', () => { pick(value); paint(); }); return h('label', null, r, label); };
      const bases = h('fieldset', { 'aria-label': 'Number system' }, [['hex', 'Hex'], ['dec', 'Dec'], ['oct', 'Oct'], ['bin', 'Bin']].map(([v, t]) => radio('base', v, t, c.base === v, (b) => c.setBase(b))));
      const sizes = h('fieldset', { 'aria-label': 'Word size' }, [['qword', 'Qword'], ['dword', 'Dword'], ['word', 'Word'], ['byte', 'Byte']].map(([v, t]) => radio('word', v, t, c.word === v, (w) => c.setWord(w))));
      const turns = h('fieldset', { 'aria-label': 'Angles' }, [['deg', 'Degrees'], ['rad', 'Radians'], ['grad', 'Grads']].map(([v, t]) => radio('angle', v, t, c.angle === v, (a) => { c.angle = a; })));
      const flag = (k, label) => { const b = h('input', { type: 'checkbox' }); b.addEventListener('change', () => { c[k] = b.checked; }); return [b, h('label', null, b, label)]; };
      const [inv, invRow] = flag('inv', 'Inv'), [hyp, hypRow] = flag('hyp', 'Hyp');
      const el = h('div', { class: 'calc sci', tabIndex: -1, 'data-autofocus': '' }, screen,
        h('div', { class: 'sci-row' }, bases, turns, sizes),
        h('div', { class: 'sci-row' }, h('fieldset', { 'aria-label': 'Function options' }, invRow, hypRow), paren, mem, h('div', { class: 'sci-clear' }, key('Back'), key('CE'), key('Clr'))),
        h('div', { class: 'sci-keys' }, h('div', { class: 'sci-fn' }, FUNCTIONS.flat().map(key)), h('div', { class: 'sci-mem' }, MEMORY.map(key)), h('div', { class: 'sci-num' }, NUMBERS.flat().map(key))));
      refresh = () => {
        if ((c.whole ? turns : sizes).contains(document.activeElement)) el.focus({ preventScroll: true }); // that choice is about to go away
        inv.checked = c.inv; hyp.checked = c.hyp; hyp.disabled = c.whole; paren.textContent = c.parens ? `(=${c.parens}` : ''; turns.hidden = c.whole; sizes.hidden = !c.whole;
        for (const [set, v] of [[bases, c.base], [sizes, c.word], [turns, c.angle]]) for (const r of set.querySelectorAll('input')) r.checked = r.value === v;
        for (const b of el.querySelectorAll('.calc-key')) b.disabled = b.dataset.k !== 'sta' && !c.allows(b.dataset.k);
      };
      return el;
    }
    function build() {
      stats?.done();
      const { value = 0, memory = 0, error } = c || {}; refresh = () => {};
      if (sci()) c = new Scientific(error ? 0 : value, memory); else { c = new Calculator(); c.memory = memory; if (!error && Number(value)) { c.display = formatNumber(Number(value)); c.entered = true; } }
      win.body.replaceChildren(sci() ? sciBody() : h('div', { class: 'calc', tabIndex: -1, 'data-autofocus': '' }, screen, h('div', { class: 'calc-top' }, mem, key('Back'), key('CE'), key('C')), h('div', { class: 'calc-grid' }, ROWS.flat().map(key))));
      paint();
    }
    function view(v) { // the window changes size with its keys, and stays on the desktop
      if (settings.get('calcView') === v) return;
      settings.set('calcView', v); build(); win.refit(); const room = os.wm.area();
      win.setRect({ x: Math.max(0, Math.min(win.rect.x, room.w - win.rect.w)), y: Math.max(0, Math.min(win.rect.y, room.h - win.rect.h)) }); win.body.querySelector('.calc').focus({ preventScroll: true });
    }
    build();
    win.setMenu(() => [
      { label: '&Edit', items: [{ label: '&Copy', shortcut: 'Ctrl+C', action: copy }, { label: '&Paste', shortcut: 'Ctrl+V', action: paste }] },
      { label: '&View', items: [{ label: 'S&tandard', radio: !sci(), action: () => view('standard') }, { label: '&Scientific', radio: sci(), action: () => view('scientific') }, { sep: true }, ...(sci() ? [
        ...[['hex', '&Hex', 'F5'], ['dec', '&Decimal', 'F6'], ['oct', '&Octal', 'F7'], ['bin', '&Binary', 'F8']].map(([v, label, shortcut]) => ({ label, shortcut, radio: c.base === v, action: () => { c.setBase(v); paint(); } })), { sep: true },
        ...(c.whole ? [['qword', '&Qword', 'F12'], ['dword', 'D&word', 'F2'], ['word', 'Wo&rd', 'F3'], ['byte', 'B&yte', 'F4']] : [['deg', 'D&egrees', 'F2'], ['rad', '&Radians', 'F3'], ['grad', '&Grads', 'F4']]).map(([v, label, shortcut]) => ({ label, shortcut, radio: (c.whole ? c.word : c.angle) === v, action: () => { if (c.whole) c.setWord(v); else c.angle = v; paint(); } })), { sep: true }] : []),
      { label: 'D&igit Grouping', checked: grouped(), action: () => { settings.set('calcGroup', !grouped()); paint(); } }] },
      { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'calculator' }) }] },
    ]);
    win.ownsF6 = sci;
    win.keys({ 'Mod+C': copy, 'Mod+V': paste });
    win.scope.on(win.el, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('.menubar,.titlebar')) return;
      if ((e.key === ' ' || /^Arrow/.test(e.key)) && e.target.matches('input, .calc-key:focus-visible')) return;
      if (sci()) {
        const size = SIZE_KEYS[e.key]?.[c.whole ? 0 : 1];
        if (BASE_KEYS[e.key]) c.setBase(BASE_KEYS[e.key]); else if (size) { if (c.whole) c.setWord(size); else c.angle = size; } else if (/^[ih]$/i.test(e.key)) { const f = /i/i.test(e.key) ? 'inv' : 'hyp'; if (f === 'inv' || !c.whole) c[f] = !c[f]; }
        if (BASE_KEYS[e.key] || size || /^[ih]$/i.test(e.key)) { e.preventDefault(); paint(); return; }
      }
      const k = sci() ? (c.base === 'hex' && /^[a-f]$/i.test(e.key) ? e.key.toUpperCase() : SCI_KEYS[e.key] ?? SCI_KEYS[e.key.toLowerCase()] ?? (/^[0-9.+\-*/]$/.test(e.key) ? e.key : null)) : KEYS[e.key] || (/^[0-9.+\-*/%]$/.test(e.key) ? e.key : null);
      if (!k) return;
      e.preventDefault();
      press(k);
      const b = win.body.querySelector(`[data-k="${CSS.escape(k)}"]`);
      b?.classList.add('down');
      win.scope.timeout(() => b?.classList.remove('down'), 110);
    });
  },
});
