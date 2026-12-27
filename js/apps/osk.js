// On-Screen Keyboard: presses keys in whatever was used last, such as a text
// box, a game or a menu. Keys can be clicked, pointed at for a while, or picked
// with a single real key while the keyboard goes through them.
import { register, launch } from '../core/registry.js';
import { h, isEditable } from '../core/util.js';
import { play } from '../core/sound.js';
import { settings } from '../core/settings.js';
import { finish, shifted, typeInto } from '../core/typing.js';

// id: [label, name, key, code]
const KEYS = {
  esc: ['esc', 'Escape', 'Escape'], back: ['bksp', 'Backspace', 'Backspace'], tab: ['tab', 'Tab', 'Tab'], enter: ['ent', 'Enter', 'Enter'], space: ['', 'Space', ' ', 'Space'],
  caps: ['lock', 'Caps Lock'], shift: ['shft', 'Shift'], ctrl: ['ctrl', 'Ctrl'], alt: ['alt', 'Alt'], num: ['nlk', 'Num Lock'], win: ['win', 'Start menu'], menu: ['menu', 'Shortcut menu'],
  ins: ['ins', 'Insert'], del: ['del', 'Delete', 'Delete'], home: ['hm', 'Home', 'Home'], end: ['end', 'End', 'End'], pgup: ['pup', 'Page Up', 'PageUp'], pgdn: ['pdn', 'Page Down', 'PageDown'],
  up: ['\u2191', 'Up', 'ArrowUp'], down: ['\u2193', 'Down', 'ArrowDown'], left: ['\u2190', 'Left', 'ArrowLeft'], right: ['\u2192', 'Right', 'ArrowRight'],
};
for (let i = 1; i <= 12; i++) KEYS[`F${i}`] = [`F${i}`, `F${i}`, `F${i}`];
/** What the numeric pad does with Num Lock off. */
const PAD = { 7: 'home', 8: 'up', 9: 'pgup', 4: 'left', 6: 'right', 1: 'end', 2: 'down', 3: 'pgdn', 0: 'ins', '.': 'del' };
const LETTERS = ['`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'], MARKS = { '-': 'Minus', '=': 'Equal', '[': 'BracketLeft', ']': 'BracketRight', '\\': 'Backslash', ';': 'Semicolon', "'": 'Quote', ',': 'Comma', '.': 'Period', '/': 'Slash', '`': 'Backquote' };
const codeOf = (k) => (/[a-z]/.test(k) ? `Key${k.toUpperCase()}` : /\d/.test(k) ? `Digit${k}` : MARKS[k]);
const FIELDS = new Set(['text', 'search', 'url', 'email', 'tel', 'password', 'number', '']);
const HELD = { shift: ['Shift', 'shiftKey'], ctrl: ['Control', 'ctrlKey'], alt: ['Alt', 'altKey'] };
const SIZES = [['small', '&Small'], ['normal', '&Normal'], ['large', '&Large']], WAITS = [500, 1000, 1500, 2000, 2500, 3000], SCAN_KEYS = [['Space', 'Space'], ['Enter', 'Enter'], ['F12', 'F12']];

register({
  id: 'osk', name: 'On-Screen Keyboard', icon: 'osk', category: 'Accessories', width: 660, height: 0, resizable: false, single: true, keywords: 'accessibility typing touch',
  open(win, args, os) {
    const s = win.scope, held = new Set(), now = () => settings.get('osk'), put = (part) => settings.set('osk', { ...now(), ...part });
    let target = null, caps = false, num = true, over = false, dwell = 0, scan = { row: 0, key: -1, laps: 0 }, scanning = null;
    win.topmost = now().top;
    const status = h('div', { class: 'statusbar', role: 'status' }, h('span')), board = h('div', { class: 'osk', role: 'group', 'aria-label': 'Keys' });
    const field = (e) => isEditable(e) && e.tagName !== 'SELECT' && (e.tagName !== 'INPUT' || FIELDS.has(e.type)) && !e.readOnly && !e.disabled;
    const outside = (e) => e && e !== document.body && !win.el.contains(e);
    const tell = () => {
      const w = target?.isConnected && os.wm.windows.find((x) => x.el.contains(target)), m = now().mode;
      status.firstChild.textContent = m === 'scan' ? `Press ${now().scanKey} when the row or key you want lights up.` : w ? `Typing in ${w.title}` : m === 'hover' ? 'Click in a text box, then rest the pointer on a key.' : 'Click in a text box, then use these keys.';
    };
    s.on(document, 'focusin', (e) => { if (outside(e.target)) { target = e.target; tell(); } });
    s.on(os.wm, 'change', tell);
    // The keyboard never takes the focus from what is being typed in, and an open menu stays open.
    s.on(document, 'pointerdown', (e) => { if (board.contains(e.target)) e.stopPropagation(); }, true);
    s.on(board, 'mousedown', (e) => e.preventDefault());

    const face = (k) => { const up = held.has('shift'); return /[a-z]/.test(k) ? (up !== caps ? k.toUpperCase() : k) : up ? shifted(k) : k; };
    const textMenu = (el) => {
      const run = (cmd) => () => { el.focus(); document.execCommand(cmd); }, r = el.getBoundingClientRect(), some = el.isContentEditable ? !getSelection().isCollapsed : el.selectionStart !== el.selectionEnd;
      const paste = () => { el.focus(); navigator.clipboard?.readText?.().then((t) => typeInto(el, t.replace(/\r\n?/g, '\n')), () => os.announce('The browser does not let Windows read the clipboard.')); };
      os.menu([{ label: '&Undo', action: run('undo') }, { sep: true }, { label: 'Cu&t', disabled: !some, action: run('cut') }, { label: '&Copy', disabled: !some, action: run('copy') }, { label: '&Paste', action: paste }, { label: '&Delete', disabled: !some, action: run('delete') }, { sep: true }, { label: 'Select &All', action: run('selectAll') }], { x: r.left + 12, y: r.top + 12 }, { label: 'Text' });
    };
    /** Sends one key, with whatever is held, to the thing in use. */
    function send(key, code) {
      const el = outside(document.activeElement) ? document.activeElement : target;
      if (!el?.isConnected) { target = null; tell(); os.announce(status.textContent); return; }
      if (document.activeElement !== el) el.focus({ preventScroll: true });
      const on = new Set([...held].map((k) => HELD[k][0])), all = { key, code, bubbles: true, cancelable: true, composed: true, ...Object.fromEntries([...held].map((k) => [HELD[k][1], true])) };
      const go = el.dispatchEvent(new KeyboardEvent('keydown', all));
      if (go && over && key.length === 1 && !on.has('Control') && !on.has('Alt') && 'selectionStart' in el && el.selectionStart === el.selectionEnd && el.selectionEnd < el.value.length && el.value[el.selectionEnd] !== '\n') { try { el.setSelectionRange(el.selectionStart, el.selectionEnd + 1); } catch { /* a kind of field without a selection */ } }
      if (go) finish(el, key, on);
      (outside(document.activeElement) ? document.activeElement : el).dispatchEvent(new KeyboardEvent('keyup', all));
    }
    function press(id) {
      if (now().click) play('click');
      if (HELD[id]) { if (!held.delete(id)) held.add(id); draw(); return; }
      if (id === 'caps') { caps = !caps; draw(); return; } if (id === 'num') { num = !num; draw(); return; }
      if (id.startsWith('n') && id.length === 2 && !num && PAD[id[1]]) id = PAD[id[1]];
      if (id === 'ins') { over = !over; draw(); os.announce(over ? 'Overtype on' : 'Overtype off'); return; }
      if (id === 'win') os.startMenu.toggle();
      else if (id === 'menu') { const el = outside(document.activeElement) ? document.activeElement : target; if (!el?.isConnected) { tell(); return; } if (field(el)) textMenu(el); else { const at = el.querySelector?.('[aria-selected="true"]') || el, r = at.getBoundingClientRect(); at.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + Math.min(20, r.width / 2), clientY: r.top + Math.min(16, r.height / 2) })); } }
      else if (KEYS[id]) send(KEYS[id][2], KEYS[id][3] || KEYS[id][2]);
      else if (id === 'nenter') send('Enter', 'NumpadEnter');
      else if (id.length === 2) send(id[1], `Numpad${{ '.': 'Decimal', '/': 'Divide', '*': 'Multiply', '-': 'Subtract', '+': 'Add' }[id[1]] || id[1]}`);
      else send(face(id), codeOf(id));
      if (held.size) { held.clear(); draw(); }
    }

    const key = (id, size = 1) => {
      const pad = id.length === 2 && id[0] === 'n', d = KEYS[id === 'nenter' ? 'enter' : id], off = pad && !num && KEYS[PAD[id[1]]], down = HELD[id] ? held.has(id) : { caps, num, ins: over }[id];
      return h('button', { type: 'button', tabIndex: -1, class: d || off ? 'word' : null, dataset: { k: id }, style: { flexGrow: now().block ? 1 : size }, 'aria-label': pad ? `Numeric pad ${off ? off[1] : id[1]}` : id === 'nenter' ? 'Numeric pad Enter' : d ? d[1] : null, 'aria-pressed': down === undefined ? undefined : String(down) }, off ? off[0] : pad ? id[1] : d ? d[0] : face(id));
    };
    const row = (...keys) => h('div', { class: 'osk-row' }, keys.flat()), chars = (i) => [...LETTERS[i]].map((k) => key(k)), gap = () => h('i');
    function draw() {
      const { enhanced, block, size, mode } = now(), small = os.wm.compact, wide = enhanced && !small, had = board.contains(document.activeElement) ? document.activeElement.dataset.k : null, f = (a) => [0, 1, 2, 3].map((i) => key(`F${a + i}`));
      board.className = `osk size-${size}${wide ? ' wide' : ''}${block ? ' block' : ''}${mode === 'hover' ? ' hover' : ''}`; board.style.setProperty('--wait', `${now().wait}ms`);
      const main = [small ? null : row(key('esc'), gap(), f(1), gap(), f(5), gap(), f(9)), row(chars(0), key('back', 1.7)), row(small ? null : key('tab', 1.5), chars(1)), row(key('caps', 1.8), chars(2), key('enter', 1.8)), row(key('shift', 2.3), chars(3), key('shift', 1.7)),
        wide ? row(key('ctrl', 1.4), key('win', 1.2), key('alt', 1.2), key('space', 6), key('alt', 1.2), key('win', 1.2), key('menu', 1.4), key('ctrl', 1.4)) : small ? row(key('esc', 1.2), key('ctrl', 1.2), key('alt', 1.2), key('space', 4), ['left', 'up', 'down', 'right'].map((k) => key(k))) : row(key('ctrl', 1.3), key('win', 1.2), key('alt', 1.2), key('space', 5), key('menu', 1.4), key('del', 1.2), ['left', 'up', 'down', 'right'].map((k) => key(k)))].filter(Boolean);
      const cells = (ids) => ids.map((k) => (k ? key(k) : gap()));
      board.replaceChildren(h('div', { class: 'osk-main' }, main), ...(wide ? [h('div', { class: 'osk-nav' }, cells(['ins', 'home', 'pgup', 'del', 'end', 'pgdn', '', '', '', '', 'up', '', 'left', 'down', 'right'])), h('div', { class: 'osk-pad' }, cells(['num', 'n/', 'n*', 'n-', 'n7', 'n8', 'n9', 'n+', 'n4', 'n5', 'n6', 'n1', 'n2', 'n3', 'nenter', 'n0', 'n.']))] : []));
      const all = [...board.querySelectorAll('button')]; (had && all.find((b) => b.dataset.k === had))?.focus(); (all.find((b) => b === document.activeElement) || all[0]).tabIndex = 0;
      const width = wide ? 660 : 480; if (win.preferred.w !== width) { win.preferred.w = width; win.auto = true; win.refit(); }
      light();
    }

    // Everything on the board, by the line it is on.
    const lines = () => { const out = new Map(); for (const b of board.querySelectorAll('button')) { const y = Math.round(b.getBoundingClientRect().top / 8); out.set(y, [...(out.get(y) || []), b]); } return [...out].sort((a, b) => a[0] - b[0]).map((l) => l[1]); };
    const light = () => { for (const b of board.querySelectorAll('.lit')) b.classList.remove('lit'); if (now().mode !== 'scan') return; const l = lines()[scan.row]; for (const b of scan.key < 0 ? l || [] : [l?.[scan.key]]) b?.classList.add('lit'); };
    function stepScan() {
      const l = lines(); if (scan.key < 0) scan.row = (scan.row + 1) % l.length; else if (++scan.key >= l[scan.row].length) { scan.key = 0; if (++scan.laps > 1) scan = { row: scan.row, key: -1, laps: 0 }; }
      light();
    }
    function rescan() { scanning?.(); scanning = null; scan = { row: 0, key: -1, laps: 0 }; if (now().mode === 'scan') scanning = s.interval(stepScan, now().wait); light(); }
    s.on(window, 'keydown', (e) => {
      if (now().mode !== 'scan' || !e.isTrusted || e.code !== now().scanKey || win.minimized || [...win.children].some((c) => !c.closed)) return;
      e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
      const b = lines()[scan.row]?.[scan.key]; if (!b) { scan = { ...scan, key: 0, laps: 0 }; light(); } else { const id = b.dataset.k; rescan(); press(id); }
      scanning?.(); scanning = s.interval(stepScan, now().wait);
    }, true);

    const cancel = () => { dwell && dwell(); dwell = 0; board.querySelector('.dwell')?.classList.remove('dwell'); };
    s.on(board, 'pointerover', (e) => { const b = e.target.closest('button'); if (now().mode !== 'hover' || e.pointerType === 'touch' || b?.classList.contains('dwell')) return; cancel(); if (!b) return; b.classList.add('dwell'); dwell = s.timeout(() => { dwell = 0; b.classList.remove('dwell'); press(b.dataset.k); }, now().wait); });
    s.on(board, 'pointerleave', cancel);
    s.on(board, 'click', (e) => { const b = e.target.closest('button'); if (b) { cancel(); press(b.dataset.k); } });
    // With the real keyboard the arrow keys go from key to key.
    s.on(board, 'keydown', (e) => {
      if (!e.key.startsWith('Arrow') || !e.isTrusted) return; e.preventDefault(); const l = lines(), y = l.findIndex((r) => r.includes(document.activeElement)), x = l[y]?.indexOf(document.activeElement); if (y < 0) return;
      const mid = (b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; }, near = (r) => r && [...r].sort((a, b) => Math.abs(mid(a) - mid(document.activeElement)) - Math.abs(mid(b) - mid(document.activeElement)))[0];
      const to = { ArrowLeft: l[y][x - 1], ArrowRight: l[y][x + 1], ArrowUp: near(l[y - 1]), ArrowDown: near(l[y + 1]) }[e.key]; if (to) { document.activeElement.tabIndex = -1; to.tabIndex = 0; to.focus(); }
    });

    const typing = () => os.dialogs.modal({ title: 'Typing Mode', owner: win, width: 330, build(d, done) {
      const v = { ...now() }, name = `osk-mode-${d.id}`, pick = (list, k, label) => { const el = h('select', { class: 'field', 'aria-label': label }, list.map(([x, t]) => h('option', { value: x, selected: x === v[k] }, t))); el.addEventListener('change', () => { v[k] = k === 'wait' ? +el.value : el.value; hover.value = scanWait.value = v.wait; }); return el; };
      const waits = WAITS.map((ms) => [ms, `${ms / 1000} sec.`]), hover = pick(waits, 'wait', 'Minimum time to hover'), scanWait = pick(waits, 'wait', 'Scan interval'), by = pick(SCAN_KEYS, 'scanKey', 'Key to select');
      const fit = () => { hover.disabled = v.mode !== 'hover'; scanWait.disabled = by.disabled = v.mode !== 'scan'; };
      const mode = (id, text) => { const r = h('input', { type: 'radio', name, checked: v.mode === id }); r.addEventListener('change', () => { v.mode = id; fit(); }); return h('label', { class: 'check-row' }, r, ` ${text}`); };
      d.body.append(h('form', { class: 'osk-modes', onsubmit: (e) => { e.preventDefault(); done(true); put({ mode: v.mode, wait: v.wait, scanKey: v.scanKey }); } }, mode('click', 'Click to select'), mode('hover', 'Hover to select'), h('div', { class: 'osk-sub' }, h('span', null, 'Minimum time to hover:'), hover), mode('scan', 'Joystick or key to select'), h('div', { class: 'osk-sub' }, h('span', null, 'Scan interval:'), scanWait, h('span', null, 'Key to select:'), by),
        h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel')))); fit();
    } });
    win.setMenu(() => { const c = now(), small = os.wm.compact; return [
      { label: '&File', items: [{ label: 'E&xit', action: () => win.close() }] },
      { label: '&Keyboard', items: [{ label: '&Enhanced Keyboard', radio: c.enhanced && !small, disabled: small, action: () => put({ enhanced: true }) }, { label: '&Standard Keyboard', radio: !c.enhanced || small, disabled: small, action: () => put({ enhanced: false }) }, { sep: true }, { label: '&Regular Layout', radio: !c.block, action: () => put({ block: false }) }, { label: '&Block Layout', radio: c.block, action: () => put({ block: true }) }] },
      { label: '&Settings', items: [{ label: '&Always on Top', checked: c.top, action: () => put({ top: !c.top }) }, { label: '&Use Click Sound', checked: c.click, action: () => put({ click: !c.click }) }, { sep: true }, { label: '&Typing Mode...', action: typing }, { label: '&Font', items: SIZES.map(([id, label]) => ({ label, radio: c.size === id, action: () => put({ size: id }) })) }] },
      { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'access' }) }, { sep: true }, { label: '&About On-Screen Keyboard', icon: 'osk', action: () => os.dialogs.alert({ title: 'On-Screen Keyboard', owner: win, text: 'Shift, Ctrl and Alt stay down for the next key. Keys go to whatever you used last: a text box, a game, or an open menu.' }) }] },
    ]; });
    let mode = now().mode + now().wait;
    s.on(settings, 'osk', () => { const c = now(); if (win.topmost !== c.top) { win.topmost = c.top; os.wm.activate(win); } draw(); tell(); if (mode !== c.mode + c.wait) { mode = c.mode + c.wait; cancel(); rescan(); } });
    let compact = os.wm.compact; win.on('resize', () => { if (compact !== os.wm.compact) { compact = os.wm.compact; draw(); } });
    const was = document.activeElement; if (field(was) && outside(was)) target = was;
    win.body.append(board, status); draw(); tell(); rescan();
    queueMicrotask(() => { if (!win.closed) win.setRect({ y: Math.max(0, os.wm.area().h - win.el.offsetHeight - 6) }); }); // low, so the text being typed stays in view
  },
});
