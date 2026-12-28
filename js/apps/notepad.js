import { dateTimeText } from '../core/region.js';
import { isText } from '../core/pictures.js';
import { register, launch } from '../core/registry.js';
import { h, download, pickFiles } from '../core/util.js';
import { settings } from '../core/settings.js';
import { TRASH } from '../core/vfs.js';
import { withInstalled } from '../core/user-fonts.js';
import { pageSetup, chooseFont } from '../shell/paper.js';

const FILTERS = [{ label: 'Text Documents (*.txt)', exts: ['txt'] }, { label: 'All Files', exts: null }];

register({
  id: 'notepad', name: 'Notepad', icon: 'notepad', category: 'Accessories', width: 560, height: 420, minWidth: 240, minHeight: 160, exts: ['txt', 'md', 'log', 'csv', 'json', 'js', 'css', 'ini'], keywords: 'text editor write',
  open(win, args, os) {
    const { vfs, dialogs } = os;
    let fileId = null, name = 'Untitled', saved = '';
    let find = { text: '', matchCase: false, up: false };
    const area = h('textarea', { class: 'notepad-area scroll', 'aria-label': 'Text editor', spellcheck: false, 'data-autofocus': '', autocomplete: 'off' });
    const status = h('div', { class: 'statusbar', hidden: true }, h('span'), h('span'));
    let showStatus = false;
    const dirty = () => area.value !== saved;
    win.unsaved = dirty;
    const title = () => { const t = `${name} - Notepad`; if (win.title !== t) win.setTitle(t); };
    const FAMILIES = ['Arial', 'Comic Sans MS', 'Courier New', 'Georgia', 'Lucida Console', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
    const fontCss = () => { const f = settings.get('notepadFont'); return `${f.italic ? 'italic ' : ''}${f.bold ? 700 : 400} ${f.points}pt/1.4 "${f.family}", "XP Private", ${/Console|Courier/.test(f.family) ? 'var(--font-mono)' : 'sans-serif'}`; };
    const dress = () => { area.style.font = fontCss(); };
    const print = () => os.print(h('article', { class: 'print-text' }, h('pre', { style: { font: fontCss() } }, area.value)), name);
    const fonts = async () => { const f = await chooseFont(os, win, settings.get('notepadFont'), withInstalled(FAMILIES)); if (f) settings.set('notepadFont', f); };
    const goTo = async () => {
      const lines = area.value.split('\n');
      const n = await dialogs.prompt({ title: 'Go To Line', owner: win, text: 'Line number:', value: String(area.value.slice(0, area.selectionStart).split('\n').length), validate: (v) => (!/^\d+$/.test(v.trim()) || +v < 1 ? 'Type a line number.' : +v > lines.length ? `The last line is ${lines.length}.` : null) });
      if (!n || win.closed) return;
      const at = lines.slice(0, +n - 1).reduce((t, l) => t + l.length + 1, 0), lh = parseFloat(getComputedStyle(area).lineHeight) || 16;
      area.focus(); area.setSelectionRange(at, at); if (!settings.get('notepadWrap')) area.scrollTop = (+n - 3) * lh; caret();
    };
    const wrap = () => { area.wrap = settings.get('notepadWrap') ? 'soft' : 'off'; };
    const caret = () => { const before = area.value.slice(0, area.selectionStart).split('\n'); status.lastChild.textContent = `Ln ${before.length}, Col ${before.at(-1).length + 1}`; };
    const now = () => dateTimeText(Date.now(), { hour: 'numeric', minute: '2-digit', year: 'numeric', month: 'numeric', day: 'numeric' });
    const load = (n) => {
      if (!isText(n.content)) { dialogs.error(`"${n.name}" is not a text file.`, 'Notepad', win); return; }
      fileId = n.id; name = n.name; area.value = n.content; saved = area.value; area.setSelectionRange(0, 0); area.scrollTop = 0; title(); caret();
      // A file that starts with .LOG is a diary: each time it opens, the time goes on a new last line.
      if (/^\.LOG(\r?\n|$)/.test(n.content) && !n.system) { area.value = `${n.content.replace(/\n?$/, '\n')}${now()}\n`; area.setSelectionRange(area.value.length, area.value.length); area.scrollTop = area.scrollHeight; title(); caret(); }
    };
    /** Resolves false when the user cancels. */
    async function settle() {
      if (!dirty()) return true;
      win.focus();
      const a = await dialogs.saveChanges({ name, title: 'Notepad', owner: win });
      return a === 'cancel' ? false : a === 'save' ? save() : true;
    }
    async function save() {
      const n = fileId && vfs.get(fileId);
      if (!n || vfs.isInside(fileId, TRASH)) return saveAs();
      if (n.system) { await dialogs.error(`"${n.name}" is a system file and cannot be changed.`, 'Notepad', win); return saveAs(); }
      try { vfs.update(fileId, area.value); saved = area.value; title(); return true; } catch (err) { await dialogs.error(err.message, 'Notepad', win); return false; }
    }
    async function saveAs() {
      const r = await dialogs.file({ mode: 'save', owner: win, name: name === 'Untitled' ? '' : name, folder: vfs.get(fileId)?.parent, filters: FILTERS, defaultExt: 'txt' });
      if (!r || win.closed) return false;
      try { const n = vfs.write(r.parent, r.name, area.value); fileId = n.id; name = n.name; saved = area.value; title(); return true; } catch (err) { await dialogs.error(err.message, 'Notepad', win); return false; }
    }
    const fresh = async () => { if (await settle()) { fileId = null; name = 'Untitled'; area.value = saved = ''; title(); caret(); } };
    const open = async () => { if (!(await settle())) return; const r = await dialogs.file({ mode: 'open', owner: win, filters: FILTERS }); if (r && !win.closed) load(r.node); };
    const upload = async () => { if (!(await settle())) return; const [f] = await pickFiles('text/*,.txt,.md,.csv,.json,.log'); if (!f || win.closed) return; if (f.size > 1_000_000) { dialogs.error('That file is larger than 1 MB, which is too big for Notepad.', 'Notepad', win); return; } fileId = null; name = f.name; area.value = await f.text(); saved = ''; title(); caret(); };

    const missing = () => dialogs.alert({ title: 'Notepad', icon: 'info', text: `Cannot find "${find.text}"`, owner: box && !box.closed ? box : win });
    function findNext(back = false) {
      if (!find.text) { openFind(); return false; }
      const norm = (t) => (find.matchCase ? t : t.toLowerCase());
      const hay = norm(area.value), q = norm(find.text);
      let i = back ? hay.lastIndexOf(q, area.selectionStart - 1) : hay.indexOf(q, area.selectionEnd);
      if (back && area.selectionStart === 0) i = -1;
      if (i < 0) { missing(); return false; }
      if (!box?.el.contains(document.activeElement)) area.focus();
      area.setSelectionRange(i, i + q.length);
      const line = area.value.slice(0, i).split('\n').length, lh = parseFloat(getComputedStyle(area).lineHeight) || 16;
      if (line * lh < area.scrollTop || line * lh > area.scrollTop + area.clientHeight - lh) area.scrollTop = line * lh - area.clientHeight / 2;
      caret();
      return true;
    }
    // Find and Replace are windows of their own beside the text, which stays usable.
    let box = null, swap = '';
    function openFind(replace = false) {
      if (box && !box.closed) { if (box.replaces === replace) { box.focus(); return; } box.destroy(); }
      const sel = area.value.slice(area.selectionStart, area.selectionEnd); if (sel && !sel.includes('\n')) find.text = sel;
      dialogs.modal({ title: replace ? 'Replace' : 'Find', owner: win, width: replace ? 370 : 390, modeless: true, className: 'np-find', build(w, done) {
        box = w; w.replaces = replace;
        const what = h('input', { class: 'field', type: 'text', id: `nf-${w.id}`, value: find.text, autocomplete: 'off', 'data-autofocus': '' }), into = h('input', { class: 'field', type: 'text', id: `nr-${w.id}`, value: swap, autocomplete: 'off' });
        const mind = h('input', { type: 'checkbox', checked: find.matchCase }), way = (up, t) => h('label', null, h('input', { type: 'radio', name: `nd-${w.id}`, checked: find.up === up, onchange: () => { find.up = up; } }), ` ${t}`);
        const take = () => { find.text = what.value; find.matchCase = mind.checked; swap = into.value; for (const b of go) b.disabled = !find.text; };
        const same = () => { const cur = area.value.slice(area.selectionStart, area.selectionEnd); return find.matchCase ? cur === find.text : cur.toLowerCase() === find.text.toLowerCase(); };
        const next = h('button', { type: 'submit', class: 'btn default' }, 'Find Next');
        const one = dialogs.button('&Replace', () => { if (same()) edit(swap); findNext(false); one.focus(); }), all = dialogs.button('Replace &All', () => {
          let n = 0; const text = area.value.replace(new RegExp(find.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), find.matchCase ? 'g' : 'gi'), () => { n++; return swap; });
          if (n) { area.focus(); area.setSelectionRange(0, area.value.length); edit(text); area.setSelectionRange(0, 0); all.focus(); } else missing();
        });
        const go = replace ? [next, one, all] : [next], close = dialogs.button('Cancel', () => { done(null); area.focus(); });
        for (const el of [what, into, mind]) el.addEventListener('input', take);
        w.body.append(h('form', { class: 'np-find-main', onsubmit: (e) => { e.preventDefault(); take(); if (find.text) findNext(!replace && find.up); } },
          h('div', null, h('div', { class: 'np-find-grid' }, h('label', { for: what.id }, 'Find what:'), what, replace ? [h('label', { for: into.id }, 'Replace with:'), into] : null),
            h('div', { class: 'np-find-row' }, h('label', null, mind, ' Match case'), replace ? null : h('fieldset', null, h('legend', null, 'Direction'), way(true, 'Up'), way(false, 'Down')))),
          h('div', { class: 'np-find-side' }, go, close)));
        take(); w.scope.add(() => { box = null; });
      } });
    }

    // execCommand keeps the browser's own undo history working.
    const edit = (text) => { area.focus(); if (!document.execCommand('insertText', false, text)) area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end'); title(); caret(); };
    const exec = (cmd) => { area.focus(); document.execCommand(cmd); title(); };
    const copy = async (cut) => { const t = area.value.slice(area.selectionStart, area.selectionEnd); if (!t) return; try { await navigator.clipboard.writeText(t); if (cut) exec('delete'); } catch { exec(cut ? 'cut' : 'copy'); } };
    const paste = async () => { try { edit(await navigator.clipboard.readText()); } catch { dialogs.alert({ title: 'Notepad', text: 'This browser does not let pages read the clipboard from a menu. Press Ctrl+V or Command+V to paste.', owner: win }); } };
    const stamp = () => edit(now());

    win.setMenu(() => {
      const sel = area.selectionStart !== area.selectionEnd, any = area.value.length > 0;
      return [
        { label: '&File', items: [{ label: '&New', shortcut: 'Ctrl+Alt+N', action: fresh }, { label: '&Open...', shortcut: 'Ctrl+O', action: open }, { label: '&Save', shortcut: 'Ctrl+S', action: save }, { label: 'Save &As...', shortcut: 'Ctrl+Shift+S', action: saveAs }, { sep: true },
          { label: 'Open from this &computer...', action: upload }, { label: '&Download a copy', disabled: !any, action: () => download(/\.\w+$/.test(name) ? name : `${name}.txt`, new Blob([area.value], { type: 'text/plain' })) }, { sep: true }, { label: 'Page Set&up...', action: () => pageSetup(os, win) }, { label: '&Print...', shortcut: 'Ctrl+P', disabled: !any, action: print }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
        { label: '&Edit', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', action: () => exec('undo') }, { label: '&Redo', shortcut: 'Ctrl+Y', action: () => exec('redo') }, { sep: true }, { label: 'Cu&t', icon: 'cut', shortcut: 'Ctrl+X', disabled: !sel, action: () => copy(true) }, { label: '&Copy', icon: 'copy', shortcut: 'Ctrl+C', disabled: !sel, action: () => copy(false) }, { label: '&Paste', icon: 'paste', shortcut: 'Ctrl+V', action: paste }, { label: 'De&lete', shortcut: 'Del', disabled: !sel, action: () => exec('delete') }, { sep: true },
          { label: '&Find...', shortcut: 'Ctrl+F', action: () => openFind() }, { label: 'Find &Next', shortcut: 'F3', disabled: !find.text, action: () => findNext(find.up) }, { label: 'R&eplace...', shortcut: 'Ctrl+H', action: () => openFind(true) }, { label: '&Go To...', shortcut: 'Ctrl+G', disabled: settings.get('notepadWrap'), action: goTo }, { sep: true }, { label: 'Select &All', shortcut: 'Ctrl+A', disabled: !any, action: () => { area.focus(); area.select(); } }, { label: 'Time/&Date', shortcut: 'F5', action: stamp }] },
        { label: 'F&ormat', items: [{ label: '&Word Wrap', checked: settings.get('notepadWrap'), action: () => settings.set('notepadWrap', !settings.get('notepadWrap')) }, { label: '&Font...', action: fonts }] },
        { label: '&View', items: [{ label: '&Status Bar', checked: showStatus, action: () => { showStatus = !showStatus; status.hidden = !showStatus; caret(); } }] },
        { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
      ];
    });
    win.keys({ 'Mod+S': save, 'Mod+Shift+S': saveAs, 'Mod+O': open, 'Mod+Alt+N': fresh, 'Mod+F': () => openFind(), 'Mod+H': () => openFind(true), 'Mod+P': print, 'Mod+G': () => { if (!settings.get('notepadWrap')) goTo(); }, F3: () => { findNext(find.up); }, 'Shift+F3': () => { findNext(!find.up); }, F5: stamp });
    area.addEventListener('input', () => { title(); caret(); });
    for (const t of ['keyup', 'click', 'select']) area.addEventListener(t, caret);
    area.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); edit('\t'); } });
    win.scope.on(settings, 'notepadWrap', wrap); win.scope.on(settings, 'notepadFont', dress);
    win.scope.on(vfs, 'change', () => { const n = fileId && vfs.get(fileId); if (n && n.name !== name) { name = n.name; title(); } });
    win.resume = () => (fileId ? { file: fileId } : {});
    win.beforeClose = settle;
    win.body.append(area, status);
    wrap(); dress();
    if (args.file && vfs.get(args.file)) load(vfs.get(args.file)); else title();
  },
});
