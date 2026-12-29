// MS-DOS Editor (edit.com): the blue editor in text letters that EDIT opens in
// the Command Prompt. Up to nine files, two windows, and colors of your choice.
import { h } from '../core/util.js';
import { launch } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { isText } from '../core/pictures.js';
import { ROOT, TRASH } from '../core/vfs.js';
import { find as findIn, tabTo, replaceAll } from '../core/dos-text.js';

/** The sixteen colors of a text screen, in the order DOS numbers them. */
const PALETTE = ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#aaaaaa', '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff', '#ffff55', '#ffffff'];
const NAMES = ['Black', 'Blue', 'Green', 'Cyan', 'Red', 'Magenta', 'Brown', 'White', 'Gray', 'BrightBlue', 'BrightGreen', 'BrightCyan', 'BrightRed', 'Pink', 'Yellow', 'BrightWhite'];
const PARTS = [['text', 'Normal Text'], ['pick', 'Selected Text'], ['menu', 'Menus and Dialogs'], ['here', 'Selected Item'], ['status', 'Status Line']];
export const COLORS = { text: [7, 1], pick: [1, 7], menu: [0, 7], here: [7, 0], status: [0, 3] };

export const app = {
  open(win, args, os) {
    const { vfs, dialogs } = os; let docs = [], panes = [], cur = null, cwd = vfs.get(args.folder)?.type === 'folder' ? args.folder : 'documents', fresh = 0, over = false, leave = false;
    let query = { text: '', word: false, exact: false }, swap = '';
    win.el.classList.add('dos-win'); win.menuClass = 'dos-menu';
    const desk = h('div', { class: 'de-desk' }), where = h('span', { class: 'de-at' }), status = h('div', { class: 'de-status' }, h('button', { type: 'button', onclick: () => help() }, 'F1=Help'), where);
    const look = () => { const c = { ...COLORS, ...settings.get('dosEdit').colors }; const el = document.documentElement; for (const [k] of PARTS) { el.style.setProperty(`--de-${k}`, PALETTE[c[k][0]]); el.style.setProperty(`--de-${k}-bg`, PALETTE[c[k][1]]); } desk.style.setProperty('--de-tab', settings.get('dosEdit').tab); };
    const dirty = (d) => d.text !== d.saved, title = (d) => { const n = d.fileId && vfs.get(d.fileId); return n ? vfs.path(n.id) : d.want ? `${vfs.path(d.want.parent)}\\${d.want.name}`.replace('\\\\', '\\') : d.name; };

    // ---- Dialogs drawn in letters ----
    const dos = (name, build, width = 400) => dialogs.modal({ title: name, owner: win, width, className: 'dos', build });
    const buttons = (w, list) => h('div', { class: 'button-row' }, list.map(([label, fn, first]) => (first === 'submit' ? h('button', { type: 'submit', class: 'btn default' }, label) : dialogs.button(label, fn, first ? { 'data-autofocus': '' } : {}))));
    const say = (text, name = 'Edit') => dos(name, (w, done) => { w.el.setAttribute('role', 'alertdialog'); w.body.append(h('p', { class: 'de-say' }, text), buttons(w, [['OK', () => done(true), true]])); });
    const ask = (text, name, options = [['&Yes', true], ['&No', false]], cancel = false) => dialogs.modal({ title: name, owner: win, width: 400, className: 'dos', cancel, build: (w, done) => { w.el.setAttribute('role', 'alertdialog'); w.body.append(h('p', { class: 'de-say' }, text), buttons(w, options.map(([l, v], i) => [l, () => done(v), !i]))); } });

    /** Open and Save As: a name or a pattern above two lists. Resolves to { parent, name, node }. */
    const choose = (save, name) => dos(save ? 'Save As' : 'Open', (w, done) => {
      let at = cwd, glob = save ? '*.*' : '*.TXT'; const id = `de-${w.id}`, said = h('p', { class: 'de-path', 'aria-live': 'polite' }), input = h('input', { type: 'text', class: 'field', id, value: name || glob, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'data-autofocus': '' });
      const files = h('select', { size: 8, id: `${id}-f` }), dirs = h('select', { size: 8, id: `${id}-d` }), readOnly = h('input', { type: 'checkbox' });
      const draw = () => {
        const re = new RegExp(`^${glob === '*.*' ? '.*' : glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, 'i'), all = vfs.children(at).sort((a, b) => a.name.localeCompare(b.name));
        said.textContent = vfs.path(at); files.replaceChildren(...all.filter((n) => n.type === 'file' && !n.app && re.test(n.name)).map((n) => h('option', { value: n.id }, n.name))); dirs.replaceChildren(...(at === ROOT ? [] : [h('option', { value: vfs.get(at).parent || ROOT }, '..')]), ...all.filter((n) => n.type === 'folder').map((n) => h('option', { value: n.id }, n.name)));
      };
      const enter = (folder) => { at = folder; draw(); if (!save) input.value = glob; };
      const ok = async () => {
        const v = input.value.trim(); if (!v) return;
        try {
          if (/[*?]/.test(v)) { const cut = Math.max(v.lastIndexOf('\\'), v.lastIndexOf('/')); if (cut >= 0) { const f = vfs.resolve(v.slice(0, cut + 1), at); if (f?.type !== 'folder') throw new Error('Path not found'); at = f.id; } glob = v.slice(cut + 1); draw(); input.value = glob; input.select(); return; }
          const n = vfs.resolve(v, at); if (n?.type === 'folder') { enter(n.id); input.select(); return; }
          const to = vfs.resolveParent(v, at); if (save && n && !(await ask(`${n.name} already exists. Do you want to replace it?`, 'Save As'))) return;
          cwd = at; done({ parent: to.parent.id, name: to.name, node: n, readOnly: readOnly.checked });
        } catch (err) { await say(err.message); input.focus(); }
      };
      files.addEventListener('change', () => { input.value = files.selectedOptions[0]?.textContent || ''; }); for (const [el, fn] of [[files, () => files.value && ok()], [dirs, () => dirs.value && enter(dirs.value)]]) { el.addEventListener('dblclick', fn); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); fn(); } }); }
      w.body.append(h('form', { class: 'de-form', onsubmit: (e) => { e.preventDefault(); ok(); } }, h('div', { class: 'de-line' }, h('label', { for: id }, 'File Name:'), input), said,
        h('div', { class: 'de-lists' }, h('div', null, h('label', { for: files.id }, 'Files:'), files), h('div', null, h('label', { for: dirs.id }, 'Directories:'), dirs, dialogs.button('&Go To', () => dirs.value && enter(dirs.value)))), save ? null : h('label', { class: 'de-check' }, readOnly, ' Open Read Only'),
        buttons(w, [['OK', null, 'submit'], ['Cancel', () => done(null)]]))); draw();
    }, 470);

    // ---- Files ----
    const use = (p, d) => { keep(p); p.doc = d; p.area.value = d.text; p.area.readOnly = !!d.readOnly; p.area.setSelectionRange(...(d.at || [0, 0])); p.area.scrollTop = d.top || 0; paint(); };
    const keep = (p) => { if (p.doc) { p.doc.at = [p.area.selectionStart, p.area.selectionEnd]; p.doc.top = p.area.scrollTop; } };
    const add = (d) => { docs.push(d); use(cur, d); for (const p of panes) if (!docs.includes(p.doc)) use(p, d); cur.area.focus(); return d; }, blank = (more = {}) => add({ name: `UNTITLED${++fresh}`, text: '', saved: '', ...more });
    const full = () => { if (docs.length < 9) return false; say('Nine files are open. Close one first.'); return true; };
    function load(n, readOnly = false) {
      const old = docs.find((d) => d.fileId === n.id); if (old) { use(cur, old); return; } if (!isText(n.content || '')) { say(`${n.name} is not a text file.`); return; }
      const first = docs.length === 1 && !docs[0].fileId && !docs[0].want && !dirty(docs[0]) && !docs[0].text ? docs[0] : null; if (!first && full()) return;
      const text = (n.content || '').replace(/\r\n?/g, '\n'), d = { fileId: n.id, name: n.name, text, saved: text, readOnly }; if (first) { docs = []; fresh = 0; } add(d);
    }
    /** What EDIT was given: a file, a pattern of a name that is not there yet, or nothing. */
    function start(a) {
      if (a.folder && vfs.get(a.folder)?.type === 'folder') cwd = a.folder; const n = a.file && vfs.get(a.file); if (n) { load(n, a.readOnly); return; }
      for (const p of a.paths || []) try { const f = vfs.resolve(p, cwd); if (f?.type === 'file') { load(f, a.readOnly); continue; } if (f) throw new Error(`${p} is a directory`); const to = vfs.resolveParent(p, cwd); if (full()) break; if (docs.length === 1 && !docs[0].fileId && !docs[0].want && !docs[0].text) { docs = []; fresh = 0; } add({ name: to.name, want: { parent: to.parent.id, name: to.name }, text: '', saved: '' }); } catch (err) { say(err.message); }
    }
    const openFile = async () => { const r = await choose(false); if (!r || win.closed) return; if (r.node) load(r.node, r.readOnly); else if (!full()) blank({ want: { parent: r.parent, name: r.name }, name: r.name }); };
    async function save(d = cur.doc) {
      const n = d.fileId && vfs.get(d.fileId); if (d.want && !n) return write(d, d.want); if (!n || vfs.isInside(n.id, TRASH)) return saveAs(d); if (d.readOnly || n.system) { await say(`${n.name} is read only. Save it under another name.`); return saveAs(d); }
      try { vfs.update(n.id, d.text); d.saved = d.text; paint(); return true; } catch (err) { await say(err.message); return false; }
    }
    const saveAs = async (d = cur.doc) => { const r = await choose(true, d.fileId || d.want ? d.name : ''); return r && !win.closed ? write(d, r) : false; };
    async function write(d, to) { try { const n = vfs.write(to.parent, to.name, d.text); Object.assign(d, { fileId: n.id, name: n.name, saved: d.text, want: null, readOnly: false }); for (const p of panes) if (p.doc === d) p.area.readOnly = false; paint(); return true; } catch (err) { await say(err.message); return false; } }
    async function settle(d) { if (!dirty(d)) return true; const a = await ask(`${title(d)} has not been saved yet. Save it now?`, 'Save File', [['&Yes', 'yes'], ['&No', 'no'], ['Cancel', 'cancel']], 'cancel'); return a === 'yes' ? save(d) : a === 'no'; }
    async function shut() { const d = cur.doc; if (!(await settle(d)) || win.closed) return; docs = docs.filter((x) => x !== d); if (!docs.length) fresh = 0; for (const p of panes) if (p.doc === d) { p.doc = null; if (docs.length) use(p, docs[docs.length - 1]); else { const was = cur; cur = p; blank(); cur = was; } } cur.area.focus(); }

    // ---- Windows of text ----
    function pane() {
      const area = h('textarea', { class: 'de-text', spellcheck: false, autocomplete: 'off', autocapitalize: 'off', wrap: 'off' }), name = h('span'), el = h('div', { class: 'de-pane' }, h('div', { class: 'de-name' }, name), area), p = { el, area, name, doc: null };
      area.addEventListener('focus', () => { if (cur !== p) { cur = p; paint(); } }); area.addEventListener('input', () => { p.doc.text = area.value; for (const q of panes) if (q !== p && q.doc === p.doc) q.area.value = area.value; paint(); });
      for (const t of ['keyup', 'click', 'select']) area.addEventListener(t, tell);
      area.addEventListener('beforeinput', (e) => { const at = area.selectionStart; if (over && e.inputType === 'insertText' && at === area.selectionEnd && at < area.value.length && area.value[at] !== '\n') area.setSelectionRange(at, at + 1); });
      area.addEventListener('keydown', (e) => { // Esc and then Tab leaves the text, for people who move by keyboard
        if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && !leave) { e.preventDefault(); const line = area.value.slice(area.value.lastIndexOf('\n', area.selectionStart - 1) + 1, area.selectionStart); type(' '.repeat(tabTo(line, settings.get('dosEdit').tab))); } leave = e.key === 'Escape';
      });
      panes.push(p); desk.append(el); return p;
    }
    const type = (text) => { const { area } = cur; if (area.readOnly) return; area.focus(); const was = area.value; if (!document.execCommand('insertText', false, text) || (area.value === was && text)) { area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end'); area.dispatchEvent(new Event('input')); } };
    const split = () => { if (panes.length > 1) return; const d = cur.doc; keep(cur); const p = pane(); p.doc = null; use(p, d); p.area.focus(); }, join = () => { if (panes.length < 2) return; const gone = cur; keep(gone); panes = panes.filter((p) => p !== gone); gone.el.remove(); cur = panes[0]; cur.area.focus(); paint(); }, other = () => { if (panes.length > 1) panes.find((p) => p !== cur).area.focus(); };
    function tell() { const b = cur.area.value.slice(0, cur.area.selectionStart).split('\n'); where.textContent = `Line:${b.length}  Col:${b.at(-1).length + 1}${over ? '  OVR' : ''}`; }
    function paint() { for (const p of panes) { if (!p.doc) continue; const t = title(p.doc); p.name.textContent = t; p.area.setAttribute('aria-label', `Text of ${t}`); p.el.classList.toggle('here', p === cur); } win.setTitle(`${cur.doc.name} - Edit`); win.unsaved = () => docs.some(dirty); tell(); }

    // ---- Search ----
    const seek = async () => {
      const { area } = cur, i = findIn(area.value, query, area.selectionEnd); if (i < 0) { await say('Match not found', 'Find'); return false; } area.focus(); area.setSelectionRange(i, i + query.text.length); const lh = parseFloat(getComputedStyle(area).lineHeight), y = (area.value.slice(0, i).split('\n').length - 1) * lh; if (y < area.scrollTop || y > area.scrollTop + area.clientHeight - 2 * lh) area.scrollTop = y - area.clientHeight / 2; tell(); return true;
    };
    function search(replace) {
      const sel = cur.area.value.slice(cur.area.selectionStart, cur.area.selectionEnd); if (sel && !sel.includes('\n')) query.text = sel;
      return dos(replace ? 'Replace' : 'Find', (w, done) => {
        const what = h('input', { type: 'text', class: 'field', id: `de-${w.id}`, value: query.text, autocomplete: 'off', 'data-autofocus': '' }), into = h('input', { type: 'text', class: 'field', id: `de-${w.id}-r`, value: swap, autocomplete: 'off' }), word = h('input', { type: 'checkbox', checked: query.word }), exact = h('input', { type: 'checkbox', checked: query.exact });
        const take = () => { query = { text: what.value, word: word.checked, exact: exact.checked }; swap = into.value; return !!query.text; };
        const every = async () => { if (!take()) return; const { text, count } = replaceAll(cur.area.value, query, swap); done(null); if (count) { cur.area.focus(); cur.area.select(); type(text); cur.area.setSelectionRange(0, 0); tell(); } say(count ? `Replaced ${count} time${count === 1 ? '' : 's'}` : 'Match not found', 'Replace'); };
        w.body.append(h('form', { class: 'de-form', onsubmit: (e) => { e.preventDefault(); if (take()) done(replace ? 'step' : 'find'); } }, h('div', { class: 'de-line' }, h('label', { for: what.id }, 'Find What:'), what), replace ? h('div', { class: 'de-line' }, h('label', { for: into.id }, 'Replace With:'), into) : null, h('label', { class: 'de-check' }, word, ' Match Whole Word Only'), h('label', { class: 'de-check' }, exact, ' Match Upper/Lowercase'),
          buttons(w, [[replace ? 'Replace' : 'OK', null, 'submit'], ...(replace ? [['Replace &All', every]] : []), ['Cancel', () => done(null)]])));
      }).then(async (go) => { if (win.closed || !go) return; if (go === 'find') { seek(); return; }
        while (!win.closed && await seek()) { const a = await ask('Replace this one?', 'Replace', [['&Replace', 'yes'], ['&Skip', 'no'], ['Cancel', 'stop']], 'stop'); if (a === 'stop') break; if (a === 'yes') type(swap); } });
    }

    // ---- Options and Help ----
    const setup = () => dos('Settings', (w, done) => { const n = h('input', { type: 'number', min: 1, max: 16, class: 'field', id: `de-${w.id}`, value: settings.get('dosEdit').tab, 'data-autofocus': '' }); w.body.append(h('form', { class: 'de-form', onsubmit: (e) => { e.preventDefault(); const v = Math.round(+n.value); if (!(v >= 1 && v <= 16)) { say('Type a number from 1 to 16.'); return; } settings.set('dosEdit', { ...settings.get('dosEdit'), tab: v }); done(true); } }, h('div', { class: 'de-line' }, h('label', { for: n.id }, 'Tab Stops:'), n), buttons(w, [['OK', null, 'submit'], ['Cancel', () => done(null)]]))); }, 300);
    const colors = () => dos('Colors', (w, done) => {
      const draft = structuredClone({ ...COLORS, ...settings.get('dosEdit').colors }), id = `de-${w.id}`, sample = h('div', { class: 'de-sample' }, 'Sample Text'); const list = (key, label, options) => { const s = h('select', { size: 8, id: `${id}-${key}` }, options.map(([v, t]) => h('option', { value: v }, t))); return [h('div', null, h('label', { for: s.id }, label), s), s]; };
      const shades = NAMES.map((n, i) => [i, n]), [a, part] = list('part', 'Item:', PARTS), [b, fore] = list('fore', 'Foreground:', shades), [c, back] = list('back', 'Background:', shades); part.value = 'text'; part.dataset.autofocus = '';
      const show = () => { const [f, g] = draft[part.value]; fore.value = f; back.value = g; sample.style.color = PALETTE[f]; sample.style.background = PALETTE[g]; }; part.addEventListener('change', show); fore.addEventListener('change', () => { draft[part.value][0] = +fore.value; show(); }); back.addEventListener('change', () => { draft[part.value][1] = +back.value; show(); });
      w.body.append(h('div', { class: 'de-form' }, h('div', { class: 'de-lists three' }, a, b, c), sample, buttons(w, [['OK', () => { if (PARTS.some(([k]) => draft[k][0] === draft[k][1])) { say('Text in the color of its background cannot be read. Choose two colors.'); return; } settings.set('dosEdit', { ...settings.get('dosEdit'), colors: draft }); done(true); }], ['&Default', () => { Object.assign(draft, structuredClone(COLORS)); show(); }], ['Cancel', () => done(null)]]))); show();
    }, 520);
    const help = () => dos('Help: Commands', (w, done) => { w.body.append(h('dl', { class: 'de-help', tabIndex: 0, 'aria-label': 'Commands' }, [['Menus', 'Alt and the first letter'], ['F3', 'Repeat the last search'], ['Insert', 'Insert or type over'], ['Tab', 'Move to the next tab stop'], ['Esc, then Tab', 'Leave the text'], ['F6', 'Go to the other window'], ['Ctrl+F6', 'Split the window'], ['Ctrl+F4', 'Close the second window'], ['Alt+1 to Alt+9', 'Go to an open file']].flatMap(([k, t]) => [h('dt', null, k), h('dd', null, t)])), buttons(w, [['OK', () => done(true), true]])); }, 420);
    const print = () => os.print(h('article', { class: 'print-text' }, h('pre', { style: { font: '10pt/1.300 "Courier New", monospace' } }, cur.doc.text)), cur.doc.name);
    const picked = () => cur.area.value.slice(cur.area.selectionStart, cur.area.selectionEnd), copy = async (cut) => { const t = picked(); if (!t) return; try { await navigator.clipboard.writeText(t); if (cut) clear(); } catch { cur.area.focus(); document.execCommand(cut ? 'cut' : 'copy'); } }, clear = () => { cur.area.focus(); if (!cur.area.readOnly && picked()) document.execCommand('delete'); };
    const paste = async () => { try { type((await navigator.clipboard.readText()).replace(/\r\n?/g, '\n')); } catch { say('This browser does not let pages read the clipboard from a menu. Press Ctrl+V or Command+V to paste.'); } }, exit = () => win.close();

    win.setMenu(() => { const sel = !!cur && !!picked(), ro = !!cur?.doc.readOnly; return [
      { label: '&File', items: [{ label: '&New', action: () => { if (!full()) blank(); } }, { label: '&Open...', shortcut: 'Ctrl+O', action: openFile }, { label: '&Save', shortcut: 'Ctrl+S', action: () => save() }, { label: 'Save &As...', action: () => saveAs() }, { label: '&Close', action: shut }, { sep: true }, { label: '&Print...', disabled: !cur?.doc.text, action: print }, { sep: true }, { label: 'E&xit', action: exit }] },
      { label: '&Edit', items: [{ label: 'Cu&t', shortcut: 'Ctrl+X', disabled: !sel || ro, action: () => copy(true) }, { label: '&Copy', shortcut: 'Ctrl+C', disabled: !sel, action: () => copy(false) }, { label: '&Paste', shortcut: 'Ctrl+V', disabled: ro, action: paste }, { label: 'Cl&ear', shortcut: 'Del', disabled: !sel || ro, action: clear }] },
      { label: '&Search', items: [{ label: '&Find...', action: () => search(false) }, { label: '&Repeat Last Find', shortcut: 'F3', disabled: !query.text, action: seek }, { label: 'R&eplace...', disabled: ro, action: () => search(true) }] },
      { label: '&View', items: () => [{ label: '&Split Window', shortcut: 'Ctrl+F6', disabled: panes.length > 1, action: split }, { label: '&Close Window', shortcut: 'Ctrl+F4', disabled: panes.length < 2, action: join }, { sep: true }, ...docs.map((d, i) => ({ label: `&${i + 1} ${title(d).replace(/&/g, '&&')}${dirty(d) ? ' *' : ''}`, shortcut: `Alt+${i + 1}`, radio: d === cur.doc, action: () => { use(cur, d); cur.area.focus(); } }))] },
      { label: '&Options', items: [{ label: '&Settings...', action: setup }, { label: '&Colors...', action: colors }] },
      { label: '&Help', items: [{ label: '&Commands...', shortcut: 'F1', action: help }, { sep: true }, { label: '&Help and Support', action: () => launch('help', { topic: 'edit' }) }, { label: '&About...', action: () => say('MS-DOS Editor\n\nThe editor of the Command Prompt, drawn in letters.', 'About') }] },
    ]; });
    win.keys({ 'Mod+S': () => { save(); }, 'Mod+O': () => { openFile(); }, 'Mod+F': () => { search(false); }, F1: () => { help(); }, F3: () => { if (query.text) seek(); else search(false); }, F6: other, 'Mod+F6': split, 'Mod+F4': join, Insert: () => { over = !over; tell(); }, ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`Alt+${i + 1}`, () => { if (docs[i]) { use(cur, docs[i]); cur.area.focus(); } }])) });
    win.scope.on(settings, 'dosEdit', look); look(); win.scope.on(vfs, 'change', () => { for (const d of docs) { const n = d.fileId && vfs.get(d.fileId); if (n) d.name = n.name; } paint(); });
    win.resume = () => (cur.doc.fileId ? { file: cur.doc.fileId } : {}); win.ownsF6 = () => panes.length > 1; win.beforeClose = async () => { for (const d of [...docs]) if (!(await settle(d))) return false; return true; }; win.on('args', start);
    win.body.append(desk, status); cur = pane(); cur.area.dataset.autofocus = ''; blank(); start(args);
  },
};
