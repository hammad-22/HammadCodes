// HyperTerminal: calls the bulletin board that lives in this page, or talks to
// a real device on a serial port where the browser allows it.
import { register, launch } from '../core/registry.js';
import { download, h, pickFiles, reducedMotion } from '../core/util.js';
import { icon } from '../core/icons.js';
import { play } from '../core/sound.js';
import { settings } from '../core/settings.js';
import { splitName } from '../core/vfs.js';
import { Screen } from '../core/ansi.js';
import { Bbs } from '../core/bbs.js';
import { dateTimeText } from '../core/region.js';
import { links, person, projects, resumeText } from '../content.js';

const NAME = 'HyperTerminal', SPEEDS = [300, 1200, 2400, 9600, 19200, 38400, 57600, 115200], ICONS = ['hyperterm', 'network', 'computer', 'browser', 'chat', 'code', 'film', 'orbit'];
const USUAL = { name: '', icon: 'hyperterm', via: 'bbs', speed: 9600, bits: 8, parity: 'none', stop: 1, flow: 'none', echo: false, feed: false, emulation: 'ansi' };
const KEYS = { Enter: '\r', Backspace: '\b', Tab: '\t', Escape: '\x1b', ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D', Home: '\x1b[H', End: '\x1b[F', Delete: '\x7f', PageUp: '\x1b[5~', PageDown: '\x1b[6~' };
/** Reads a saved connection, and leaves out whatever does not fit. */
function parse(text) {
  let d; try { d = JSON.parse(text); } catch { return null; } if (d?.kind !== 'windows-xp-terminal' || typeof d.name !== 'string' || !d.name.trim()) return null;
  const among = (k, list) => (list.includes(d[k]) ? d[k] : USUAL[k]);
  return { name: d.name.trim().slice(0, 60), icon: among('icon', ICONS), via: among('via', ['bbs', 'serial']), speed: among('speed', SPEEDS), bits: among('bits', [7, 8]), parity: among('parity', ['none', 'even', 'odd']), stop: among('stop', [1, 2]), flow: among('flow', ['none', 'hardware']), echo: d.echo === true, feed: d.feed === true, emulation: among('emulation', ['ansi', 'tty']) };
}
const btn = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const canSerial = () => !!navigator.serial?.requestPort;

/** New Connection, and the same page again from Properties. Resolves the connection or null. */
function describe(os, owner, was) {
  const v = { ...was };
  return os.dialogs.modal({ title: was.name ? `${was.name} Properties` : 'Connection Description', owner, width: 400, build(d, done) {
    const id = `ht-${d.id}`, name = h('input', { class: 'field', id: `${id}-n`, type: 'text', maxLength: 60, autocomplete: 'off', value: v.name, 'data-autofocus': '' }), said = h('p', { role: 'alert', class: 'hint' });
    const pics = h('div', { class: 'ht-icons', role: 'radiogroup', 'aria-label': 'Icon' }, ICONS.map((ic, i) => { const r = h('input', { type: 'radio', name: `${id}-i`, value: ic, checked: ic === v.icon, 'aria-label': `Icon ${i + 1}` }); r.addEventListener('change', () => { v.icon = ic; }); return h('label', null, r, icon(ic, 32)); }));
    const pick = (label, k, list) => { const el = h('select', { class: 'field', id: `${id}-${k}` }, list.map(([x, t]) => h('option', { value: x, selected: x === v[k], disabled: x === 'serial' && !canSerial() }, t))); el.addEventListener('change', () => { v[k] = typeof USUAL[k] === 'number' ? +el.value : el.value; fit(); }); return [h('label', { for: el.id }, label), el]; };
    const via = pick('Connect using:', 'via', [['bbs', 'TCP/IP (the bulletin board in this page)'], ['serial', canSerial() ? 'COM1 (a device on your computer)' : 'COM1 (this browser has no serial ports)']]), speed = pick('Bits per second:', 'speed', SPEEDS.map((x) => [x, String(x)]));
    const port = [...pick('Data bits:', 'bits', [[7, '7'], [8, '8']]), ...pick('Parity:', 'parity', [['none', 'None'], ['even', 'Even'], ['odd', 'Odd']]), ...pick('Stop bits:', 'stop', [[1, '1'], [2, '2']]), ...pick('Flow control:', 'flow', [['none', 'None'], ['hardware', 'Hardware']])];
    const tick = (k, label) => { const c = h('input', { type: 'checkbox', checked: v[k] }); c.addEventListener('change', () => { v[k] = c.checked; }); return h('label', { class: 'check-row' }, c, ` ${label}`); }, fit = () => { for (const el of port) el.hidden = v.via !== 'serial'; };
    d.body.append(h('form', { class: 'ht-form', onsubmit: (e) => { e.preventDefault(); v.name = name.value.trim(); if (!v.name || /[\\/:*?"<>|]/.test(v.name)) { said.textContent = v.name ? 'A name cannot contain any of these: \\ / : * ? " < > |' : 'Type a name for the connection.'; name.focus(); return; } done(v); } },
      h('p', null, 'Enter a name and choose an icon for the connection:'), h('div', { class: 'bk-form' }, h('label', { for: name.id }, 'Name:'), name), h('span', null, 'Icon:'), pics, h('div', { class: 'bk-form' }, via, speed, port, pick('Emulation:', 'emulation', [['ansi', 'ANSI'], ['tty', 'TTY']])), tick('echo', 'Echo typed characters locally'), tick('feed', 'Append line feeds to incoming line ends'), said,
      h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, 'OK'), btn('Cancel', () => done(null))))); fit();
  } });
}

register({
  id: 'hyperterm', name: NAME, icon: 'hyperterm', category: 'Accessories', width: 660, height: 512, minWidth: 300, minHeight: 300, exts: ['ht'], keywords: 'terminal modem bbs telnet serial com port hypertrm bulletin board',
  open(win, args, os) {
    const s = win.scope, { vfs, dialogs } = os; let conn = { ...USUAL }, file = null, clean = true, link = null, began = 0, queue = '', capture = null, due = 0, shown = 0;
    const small = () => os.wm.compact, term = new Screen(small() ? 40 : 80, 24);
    const out = h('div', { class: 'ht-lines' }), keys = h('textarea', { class: 'ht-keys', 'aria-label': 'Terminal', autocapitalize: 'off', autocomplete: 'off', spellcheck: false, 'data-autofocus': '' }), stage = h('div', { class: 'ht-stage scroll' }, out, keys), status = h('div', { class: 'statusbar', role: 'status' }, ['', '', ''].map(() => h('span')));
    const heard = h('div', { class: 'visually-hidden', role: 'log' });
    const tell = () => { const t = Math.floor((Date.now() - began) / 1000), [a, b, c] = status.children, put = (el, x) => { if (el.textContent !== x) el.textContent = x; }; put(a, link ? `Connected ${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` : 'Disconnected'); put(b, conn.emulation.toUpperCase()); put(c, `${conn.via === 'serial' ? `${conn.speed} ${conn.bits}-${conn.parity[0].toUpperCase()}-${conn.stop}` : `TCP/IP ${conn.speed}`}${capture ? ' Capture' : ''}`); };
    const title = () => win.setTitle(`${conn.name || 'New Connection'} - ${NAME}`);

    const runs = (line, y) => { const at = y === term.y && link ? term.x : -1, el = h('div'); let n = 0; for (const r of Screen.runs(at < 0 ? line : line.map((c, i) => (i === at ? { ...c, bg: c.bg || -1 } : c)))) { el.append(h('span', { class: `f${r.fg}${r.bg > 0 ? ` b${r.bg}` : r.bg < 0 ? ' cur' : ''}` }, r.text)); n += r.text.length; } if (!n) el.append('\u200b'); return el; };
    function draw() {
      due = 0; const near = stage.scrollHeight - stage.scrollTop - stage.clientHeight < 40;
      for (; shown < term.scrolled; shown++) { const past = term.history.length - (term.scrolled - shown); if (past >= 0) out.insertBefore(runs(term.history[past], -1), out.children[out.children.length - term.rows] || null); }
      while (out.children.length > term.history.length + term.rows) out.firstChild.remove(); while (out.children.length < term.history.length + term.rows) out.append(h('div', null, '\u200b'));
      const base = out.children.length - term.rows; for (let y = 0; y < term.rows; y++) if (term.dirty.has(y) || y === term.y || y === last) out.children[base + y].replaceWith(runs(term.lines[y], y)); last = term.y; term.dirty.clear();
      if (near) stage.scrollTop = stage.scrollHeight; if (term.bell) { term.bell = false; play('ding'); }
    }
    let last = 0, said = 0; const soon = () => { due ||= requestAnimationFrame(draw); }; s.add(() => cancelAnimationFrame(due));
    const speak = () => { said?.call?.(); said = s.timeout(() => { heard.textContent = term.lines.map((l) => l.map((c) => c.ch).join('').trim()).filter((l) => /[A-Za-z0-9]/.test(l)).join('. '); }, 700); };
    function show(text) { const t = conn.feed ? text.replace(/\r(?!\n)/g, '\r\n') : text; term.write(t); if (capture) capture.text = (capture.text + t.replace(/\x1b\[[?0-9;]*[@-~]/g, '').replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f]/g, '')).slice(-200000); soon(); speak(); }
    // The board answers at the speed of the line. A real port sets its own pace.
    s.interval(() => { if (!queue) return; const n = reducedMotion() ? queue.length : Math.max(1, Math.round(conn.speed / 10 / 30)); let cut = Math.min(n, queue.length); const esc = queue.lastIndexOf('\x1b', cut - 1); if (esc >= 0 && cut - esc < 12) { const m = /^\x1b\[[?0-9;]*[@-~]/.exec(queue.slice(esc, esc + 16)); if (m) cut = Math.max(cut, esc + m[0].length); } const part = queue.slice(0, cut); queue = queue.slice(cut); show(part); if (!queue && link?.board?.closed) hangUp(false); }, 33);
    s.interval(tell, 1000);

    function transmit(text) { if (!link || !text) return; if (conn.echo) show(text.replace(/\r(?!\n)/g, '\r\n')); link.send(text); }
    async function hangUp(say = true) { const l = link; if (!l) return; link = null; if (say) { queue = ''; show('\r\n'); } tell(); soon(); os.announce('Disconnected'); await l.close?.(); }
    async function call() {
      if (link || busy) return; if (!conn.name) { await fresh(); return; }
      if (conn.via === 'bbs') {
        const board = new Bbs({ cols: term.cols, rows: term.rows, site: { person, links, projects, resume: resumeText() }, box: { get: () => settings.get('bbs'), set: (v) => settings.set('bbs', v) }, when: (t) => dateTimeText(t, { month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) });
        link = { board, send: (t) => { queue += board.input(t); } }; began = Date.now(); queue += `CONNECT ${conn.speed}\r\n${board.connect()}`; tell(); return;
      }
      if (!canSerial()) { dialogs.alert({ title: NAME, owner: win, icon: 'warning', text: 'This browser does not let a page use serial ports. Chrome and Edge on a computer do.' }); return; }
      busy = true; let port;
      try {
        port = await navigator.serial.requestPort(); await port.open({ baudRate: conn.speed, dataBits: conn.bits, stopBits: conn.stop, parity: conn.parity, flowControl: conn.flow });
      } catch (e) { busy = false; if (e.name !== 'NotFoundError' && !win.closed) dialogs.error('Windows could not open the port. Another program may be using it.', NAME, win); return; }
      busy = false; if (win.closed) { port.close(); return; }
      const reader = port.readable.getReader(), writer = port.writable.getWriter(), dec = new TextDecoder(), enc = new TextEncoder(); let open = true;
      const me = { send: (t) => { writer.write(enc.encode(t)).catch(() => hangUp()); }, async close() { if (!open) return; open = false; try { await reader.cancel(); } catch { /* already gone */ } try { reader.releaseLock(); writer.releaseLock(); await port.close(); } catch { /* it was pulled out */ } } };
      link = me; began = Date.now(); tell();
      (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; if (!win.closed) show(dec.decode(value, { stream: true })); } } catch { /* the device went away */ } if (link === me && !win.closed) hangUp(); })();
    }
    let busy = false; s.add(() => { link?.close?.(); link = null; });

    async function settle() { if (clean || !conn.name) return true; const a = await dialogs.confirm({ title: NAME, owner: win, icon: 'question', text: `Do you want to save the connection named "${conn.name}"?`, buttons: [{ label: '&Yes', value: 'yes' }, { label: '&No', value: 'no' }, { label: 'Cancel', value: null }], cancel: null }); return a === 'yes' ? save() : a === 'no'; }
    async function leave() { if (link && !(await dialogs.confirm({ title: NAME, owner: win, icon: 'question', text: 'You are currently connected. Are you sure you want to disconnect now?' }))) return false; if (link) await hangUp(); return settle(); }
    const use = (c, id = null, saved = false) => { conn = c; file = id; clean = saved; term.plain = c.emulation === 'tty'; title(); tell(); };
    async function fresh() { if (!(await leave()) || win.closed) return; const c = await describe(os, win, { ...USUAL }); if (!c || win.closed) return; wipe(); use(c); call(); keys.focus(); }
    async function properties() { if (link) { dialogs.alert({ title: NAME, owner: win, icon: 'info', text: 'Disconnect first. Then you can change the connection.' }); return; } const c = await describe(os, win, conn); if (c && !win.closed) { use(c, file); win.setIcon?.(c.icon); } }
    const body = () => JSON.stringify({ kind: 'windows-xp-terminal', ...conn });
    async function save(as = false) {
      if (!conn.name) return false;
      try { if (!as && file && vfs.has(file) && !vfs.isInside(file, 'trash')) vfs.update(file, body()); else { const r = await dialogs.file({ mode: 'save', owner: win, name: `${conn.name}.ht`, filters: [{ label: 'Session files (*.ht)', exts: ['ht'] }], defaultExt: 'ht' }); if (!r || win.closed) return false; conn.name = splitName(r.name)[0]; file = vfs.write(r.parent, r.name, body()).id; title(); } clean = true; return true; } catch (e) { dialogs.error(e.message, NAME, win); return false; }
    }
    function load(n) { const c = n && parse(n.content); if (!c) { dialogs.error(`"${n?.name}" is not a HyperTerminal connection, or it is damaged.`, NAME, win); return; } wipe(); use(c, n.id, true); call(); }
    async function open() { if (!(await leave()) || win.closed) return; const r = await dialogs.file({ mode: 'open', owner: win, filters: [{ label: 'Session files (*.ht)', exts: ['ht'] }] }); if (r && !win.closed) load(r.node); keys.focus(); }
    function wipe() { queue = ''; term.reset(); shown = 0; out.replaceChildren(); soon(); }

    const picked = () => { const g = getSelection(); return !g.isCollapsed && out.contains(g.anchorNode) ? g.toString().replace(/\u200b/g, '') : ''; };
    const copy = async (t = picked()) => { if (!t) return; try { await navigator.clipboard.writeText(t); os.announce('Copied'); } catch { dialogs.prompt({ title: 'Copy', owner: win, text: 'Press Ctrl+C or Command+C to copy:', value: t }); } };
    const paste = async () => { try { transmit((await navigator.clipboard.readText()).replace(/\r?\n/g, '\r')); } catch { const t = await dialogs.prompt({ title: 'Paste to Host', owner: win, text: 'The browser does not let Windows read the clipboard. Paste the text here:' }); if (t) transmit(t); } keys.focus(); };
    async function record() {
      if (capture) { const c = capture; capture = null; tell(); try { const n = vfs.write('documents', c.name, c.text); os.notify({ title: 'Capture Text', icon: 'hyperterm', text: `Saved as ${n.name} in My Documents. Click here to open it.`, action: () => launch('notepad', { file: n.id }) }); } catch (e) { dialogs.error(e.message, NAME, win); } return; }
      capture = { name: vfs.uniqueName('documents', 'CAPTURE.TXT'), text: '' }; tell();
    }
    const sendFile = async () => { const [f] = await pickFiles('.txt,.csv,.log,text/plain'); if (f && !win.closed && f.size < 200000) transmit((await f.text()).replace(/\r?\n/g, '\r')); keys.focus(); };

    keys.addEventListener('keydown', (e) => {
      if (e.isComposing || e.altKey || e.metaKey) return;
      if (e.ctrlKey) { if (/^[a-z]$/i.test(e.key) && !e.shiftKey && link && !(e.key.toLowerCase() === 'c' && picked())) { if (e.key.toLowerCase() === 'v') return; e.preventDefault(); e.stopPropagation(); transmit(String.fromCharCode(e.key.toUpperCase().charCodeAt(0) - 64)); } return; }
      if (e.shiftKey && (e.key === 'PageUp' || e.key === 'PageDown')) { e.preventDefault(); stage.scrollTop += (e.key === 'PageUp' ? -1 : 1) * stage.clientHeight * 0.9; return; }
      if (e.key === 'Tab' && (e.shiftKey || !link)) return; const k = KEYS[e.key]; if (k && link) { e.preventDefault(); stage.scrollTop = stage.scrollHeight; transmit(k); }
    });
    keys.addEventListener('input', () => { const t = keys.value; keys.value = ''; transmit(t.replace(/\r?\n/g, '\r')); });
    s.on(stage, 'pointerup', () => { if (!picked()) keys.focus({ preventScroll: true }); });
    s.on(stage, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); os.menu(edits(), { x: e.clientX, y: e.clientY }, { label: 'Terminal' }); });
    const edits = () => [{ label: '&Copy', icon: 'copy', disabled: !picked(), action: () => copy() }, { label: '&Paste to Host', icon: 'paste', disabled: !link, action: paste }, { label: 'Copy &All', disabled: !term.text(), action: () => copy(term.text()) }, { sep: true }, { label: 'C&lear Screen', action: () => { const x = term.x, line = term.lines[term.y]; term.write('\x1b[2J\x1b[H'); term.lines[0] = line; term.x = x; soon(); } }, { label: 'Clear &Backscroll', disabled: !term.history.length, action: () => { term.history = []; soon(); } }];
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Connection', icon: 'hyperterm', action: fresh }, { label: '&Open...', action: open }, { label: '&Save', disabled: !conn.name, action: () => save() }, { label: 'Save &As...', disabled: !conn.name, action: () => save(true) }, { sep: true }, { label: '&Download screen as text', disabled: !term.text(), action: () => download(`${conn.name || 'Terminal'}.txt`, new Blob([term.text()], { type: 'text/plain' })) }, { label: '&Print...', icon: 'print', disabled: !term.text(), action: () => os.printText(conn.name || NAME, term.text()) }, { sep: true }, { label: 'P&roperties', disabled: !conn.name, action: properties }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: edits() },
      { label: '&Call', items: [{ label: '&Call', disabled: !!link || !conn.name, action: call }, { label: '&Disconnect', disabled: !link, action: () => hangUp() }] },
      { label: '&Transfer', items: [{ label: capture ? 'Stop &Capture' : '&Capture Text', checked: !!capture, action: record }, { label: 'Send &Text File...', disabled: !link, action: sendFile }] },
      { label: '&Help', items: [{ label: '&Help Topics', icon: 'help', action: () => launch('help', { topic: 'hyperterm' }) }, { sep: true }, { label: '&About HyperTerminal', icon: 'hyperterm', action: () => dialogs.alert({ title: NAME, owner: win, text: 'The bulletin board runs inside this page, and nothing you type to it leaves your computer. A serial port connects to a real device, if your browser has them and you choose one.' }) }] },
    ]);
    const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: () => { fn(); keys.focus(); } }, icon(ic, 20));
    win.beforeClose = leave;
    win.body.append(h('div', { class: 'toolbar ht-bar', role: 'toolbar', 'aria-label': NAME }, tool('New connection', 'file', fresh), tool('Open connection', 'folder', open), h('span', { class: 'tool-sep' }), tool('Call', 'network', call), tool('Disconnect', 'offline', () => hangUp()), h('span', { class: 'tool-sep' }), tool('Properties', 'settings', () => conn.name && properties())), stage, heard, status);
    /** 80 columns fit the width, down to a size that can still be read. */
    const fit = () => { const w = stage.clientWidth - 22, size = Math.max(9, Math.min(18, Math.floor(Math.min(w / term.cols / 0.602, (stage.clientHeight - 12) / term.rows / 1.25) * 4) / 4)); stage.style.fontSize = `${size}px`; stage.scrollTop = stage.scrollHeight; };
    const ro = new ResizeObserver(fit); ro.observe(stage); s.add(() => ro.disconnect());
    title(); tell(); soon();
    if (args.file && vfs.has(args.file)) load(vfs.get(args.file)); else { use({ ...USUAL, name: 'Darkroom BBS' }, null, true); call(); }
  },
});
