import { isText } from '../core/pictures.js';
import { register, launch, allApps, getApp } from '../core/registry.js';
import { h, isEditable } from '../core/util.js';
import { parseLine, wildcard, completionTarget } from '../core/console-lang.js';
import { ROOT, TRASH } from '../core/vfs.js';
import { person } from '../content.js';
import { runCommand } from './system.js';

const COLORS = ['#0c0c0c', '#1d3f9e', '#1c8a2c', '#2a8a94', '#a02318', '#7d3a8f', '#a47c12', '#c9cdd6', '#767b87', '#6d9dff', '#6fdc63', '#79dfe8', '#ff7a68', '#d08bff', '#ffe27a', '#ffffff'];
const HELP = [['CALL', ''], ['CD', 'Shows or changes the current folder.'], ['CLS', 'Clears the screen.'], ['COLOR', 'Sets text and background colors, as in COLOR 0A.'], ['COPY', 'Copies a file.'], ['DATE', 'Shows the date.'], ['DEL', 'Moves files to the Recycle Bin.'], ['DIR', 'Lists files and folders.'], ['ECHO', 'Shows text, or writes it to a file with > or >>.'], ['EXIT', 'Closes this window.'], ['FIND', 'Finds text in a file: FIND "text" file.'], ['HELP', 'Shows this list.'], ['MD', 'Makes a folder.'], ['MOVE', 'Moves a file or folder.'], ['RD', 'Removes a folder.  RD /S removes one that is not empty.'], ['REN', 'Renames a file or folder.'], ['START', 'Opens a program, file, folder or site.'], ['TASKKILL', 'Ends a program by number: TASKKILL 3.'], ['TASKLIST', 'Lists running programs.'], ['TIME', 'Shows the time.'], ['TITLE', 'Sets the window title.'], ['TREE', 'Draws the folder tree.'], ['TYPE', 'Shows a text file.'], ['VER', 'Shows the version.'], ['WHOAMI', 'Shows who this desktop belongs to.']].slice(1);

register({
  id: 'cmd', name: 'Command Prompt', icon: 'cmd', category: 'Accessories', width: 640, height: 400, minWidth: 280, minHeight: 180, keywords: 'terminal shell console dos',
  open(win, args, os) {
    const { vfs } = os;
    let cwd = vfs.has('home') ? 'home' : ROOT;
    const hist = [];
    let at = 0, draft = '';
    const out = h('div', { class: 'cmd-out selectable', role: 'log', 'aria-live': 'polite', 'aria-label': 'Output' });
    const promptEl = h('span', { class: 'cmd-prompt' });
    const input = h('input', { type: 'text', class: 'cmd-input', 'aria-label': 'Command', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'data-autofocus': '' });
    const box = h('div', { class: 'cmd scroll' }, out, h('div', { class: 'cmd-line' }, promptEl, input));
    const prompt = () => `${vfs.path(cwd)}>`;
    const print = (text = '') => { out.append(h('div', null, text === '' ? '\u200b' : text)); while (out.childElementCount > 1500) out.firstChild.remove(); };
    const scroll = () => { box.scrollTop = box.scrollHeight; };
    const paint = () => { promptEl.textContent = prompt(); };
    const need = (p) => { const n = vfs.resolve(p, cwd); if (!n) throw new Error('The system cannot find the file specified.'); return n; };
    const usage = () => { throw new Error('The syntax of the command is incorrect.'); };
    const pad = (s, n) => String(s).padStart(n);
    const stamp = (ms) => { const d = new Date(ms); return `${d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })}  ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`; };
    /** Expands *.txt style patterns to nodes. */
    const match = (p) => {
      if (!/[*?]/.test(p)) return [need(p)];
      const { parent, name } = vfs.resolveParent(p, cwd);
      const re = wildcard(name === '*.*' ? '*' : name);
      const hits = vfs.children(parent.id).filter((n) => n.type === 'file' && re.test(n.name.normalize('NFC').toLowerCase()));
      if (!hits.length) throw new Error('The system cannot find the file specified.');
      return hits;
    };
    const flags = (a) => [a.filter((x) => /^\/[a-z?]$/i.test(x)).map((x) => x.toLowerCase()), a.filter((x) => !/^\/[a-z?]$/i.test(x))];
    const target = (dest, name) => { const d = vfs.resolve(dest, cwd); if (d?.type === 'folder') return { parent: d.id, name }; const r = vfs.resolveParent(dest, cwd); return { parent: r.parent.id, name: r.name || name }; };

    const cmds = {
      help: () => HELP.map(([k, v]) => `${k.padEnd(10)}${v}`),
      ver: () => ['', 'Microsoft Windows XP [Version 5.1.2600]'],
      cls: () => { out.replaceChildren(); return []; },
      exit: () => { win.close(); return []; },
      whoami: () => [`windows-xp\\${person.name.split(' ')[0].toLowerCase()}`, `${person.name}, ${person.title}, ${person.company}`],
      date: () => [`The current date is: ${new Date().toLocaleDateString('en-US', { weekday: 'short', month: '2-digit', day: '2-digit', year: 'numeric' })}`],
      time: () => [`The current time is: ${new Date().toLocaleTimeString()}`],
      title: (a, rest) => { win.setTitle(rest.trim() || 'Command Prompt'); return []; },
      echo: (a, rest) => [rest],
      cd: (a, rest) => {
        const p = rest.trim().replace(/"/g, '').replace(/^\/d\s+/i, '');
        if (!p) return [vfs.path(cwd)];
        const n = vfs.resolve(p, cwd);
        if (!n) throw new Error('The system cannot find the path specified.');
        if (n.type !== 'folder') throw new Error('The directory name is invalid.');
        cwd = n.id;
        return [];
      },
      dir: (a) => {
        const [f, paths] = flags(a);
        const p = paths[0] || '.';
        let folder = vfs.resolve(p, cwd), list;
        if (folder?.type === 'folder') list = vfs.children(folder.id);
        else { list = match(p); folder = vfs.get(list[0].parent); }
        if (f.includes('/b')) return list.map((n) => n.name);
        const filesN = list.filter((n) => n.type === 'file'), size = filesN.reduce((t, n) => t + vfs.size(n.id), 0);
        return [' Volume in drive C is Windows', '', ` Directory of ${vfs.path(folder.id)}`, '', ...list.map((n) => `${stamp(n.modified)}  ${n.type === 'folder' ? '  <DIR>         ' : pad(vfs.size(n.id).toLocaleString('en-US'), 16)} ${n.name}`), `${pad(filesN.length, 16)} File(s) ${pad(size.toLocaleString('en-US'), 14)} bytes`, `${pad(list.length - filesN.length, 16)} Dir(s)`];
      },
      md: (a) => { if (!a.length) usage(); for (const p of a) { let parent = cwd; const parts = p.replace(/\//g, '\\').split('\\').filter(Boolean); if (/^([a-z]:)?\\/i.test(p.replace(/\//g, '\\'))) { parent = ROOT; if (/^[a-z]:$/i.test(parts[0])) parts.shift(); } parts.forEach((part, i) => { const n = part === '..' || part === '.' ? vfs.resolve(part, parent) : vfs.childNamed(parent, part); if (n && i === parts.length - 1) throw new Error(`A subdirectory or file ${p} already exists.`); parent = (n || vfs.mkdir(parent, part)).id; }); } return []; },
      rd: async (a) => { const [f, p] = flags(a); if (p.length !== 1) usage(); const n = need(p[0]); if (n.type !== 'folder') throw new Error('The directory name is invalid.'); if (vfs.isInside(cwd, n.id)) throw new Error('The process cannot access the folder because it is in use.'); if (vfs.children(n.id).length && !f.includes('/s')) throw new Error('The directory is not empty.'); vfs.trash(n.id); return []; },
      type: (a) => { if (!a.length) usage(); return a.flatMap((p) => match(p)).flatMap((n) => { if (n.type === 'folder') throw new Error('Access is denied.'); return !isText(n.content) ? [`${n.name} is not a text file.`] : n.content.replace(/\n$/, '').split('\n'); }); },
      del: (a) => { const [, p] = flags(a); if (!p.length) usage(); const list = p.flatMap(match); for (const n of list) { if (n.type === 'folder') throw new Error(`${n.name} is a folder. Use RD to remove it.`); vfs.trash(n.id); } os.play('recycle'); return list.length > 1 ? [`${list.length} files moved to the Recycle Bin.`] : []; },
      copy: (a) => { const [, p] = flags(a); if (p.length < 1 || p.length > 2) usage(); const list = match(p[0]); let n = 0; for (const src of list) { if (src.type === 'folder') throw new Error('COPY works on files. Use File Explorer to copy a folder.'); const t = target(p[1] || '.', src.name); const clash = vfs.childNamed(t.parent, t.name); if (clash?.id === src.id) throw new Error('The file cannot be copied onto itself.'); if (clash) vfs.update(clash.id, src.content); else { const made = vfs.copy(src.id, t.parent); if (made.name !== t.name) vfs.rename(made.id, t.name); } n++; } return [`${pad(n, 9)} file(s) copied.`]; },
      move: (a) => { const [, p] = flags(a); if (p.length !== 2) usage(); const list = match(p[0]); for (const src of list) { const t = target(p[1], src.name); const clash = vfs.childNamed(t.parent, t.name); if (clash && clash.id !== src.id) throw new Error(`${t.name} already exists.`); if (vfs.isInside(cwd, src.id)) throw new Error('The process cannot access the folder because it is in use.'); vfs.move(src.id, t.parent); if (vfs.get(src.id).name !== t.name) vfs.rename(src.id, t.name); } return [`${pad(list.length, 9)} item(s) moved.`]; },
      ren: (a) => { if (a.length !== 2) usage(); if (/[\\/]/.test(a[1])) usage(); vfs.rename(need(a[0]).id, a[1]); return []; },
      find: (a) => { if (a.length < 2) usage(); return a.slice(1).flatMap(match).flatMap((n) => ['', `---------- ${n.name.toUpperCase()}`, ...(n.content || '').split('\n').filter((l) => isText(n.content) && l.includes(a[0]))]); },
      tree: (a) => { const n = a[0] ? need(a[0]) : vfs.get(cwd); if (n.type !== 'folder') throw new Error('Invalid path.'); const lines = [vfs.path(n.id)]; const walk = (id, pre) => { const k = vfs.children(id).filter((x) => x.type === 'folder'); k.forEach((x, i) => { const last = i === k.length - 1; lines.push(`${pre}${last ? '└───' : '├───'}${x.name}`); walk(x.id, pre + (last ? '    ' : '│   ')); }); }; walk(n.id, ''); if (lines.length === 1) lines.push('No subfolders exist'); return lines; },
      start: (a, rest) => { const q = rest.trim(); if (!q) { launch('cmd', {}, { force: true }); return []; } const n = vfs.resolve(q.replace(/"/g, ''), cwd); if (n) os.files.open(n); else if (!runCommand(os, q)) throw new Error(`The system cannot find ${q}.`); return []; },
      tasklist: () => ['', `${'Program'.padEnd(36)}Number`, `${'='.repeat(35)} ======`, ...os.wm.topLevel().map((w) => `${w.title.slice(0, 34).padEnd(36)}${pad(w.id, 6)}`)],
      taskkill: (a) => { const id = Number(a.at(-1)); const w = os.wm.topLevel().find((x) => x.id === id); if (!a.length) usage(); if (!w) throw new Error(`The program "${a.at(-1)}" was not found.`); const t = w.title; w.destroy(); return [`Ended "${t}".`]; },
      color: (a) => { const c = a[0] || '07'; if (!/^[0-9a-f]{1,2}$/i.test(c)) usage(); const [b, f] = c.length === 2 ? c : ['0', c]; if (b === f) throw new Error('Text and background cannot be the same color.'); box.style.setProperty('--cmd-bg', COLORS[parseInt(b, 16)]); box.style.setProperty('--cmd-fg', COLORS[parseInt(f, 16)]); return []; },
    };
    Object.assign(cmds, { chdir: cmds.cd, mkdir: cmds.md, rmdir: cmds.rd, erase: cmds.del, rename: cmds.ren, ls: cmds.dir, cat: cmds.type, clear: cmds.cls, '?': cmds.help });

    let busy = false;
    async function exec(line) {
      const { cmd, args: a, rest, redirect, error } = parseLine(line);
      if (!cmd && !error) return;
      try {
        if (error) throw new Error(error);
        let lines;
        if (Object.hasOwn(cmds, cmd)) lines = await cmds[cmd](a, rest);
        else {
          const n = vfs.resolve(cmd, cwd);
          const app = getApp(cmd) || allApps().find((x) => x.name.toLowerCase().replace(/\s/g, '') === cmd.replace(/\.exe$/, ''));
          if (n && n.type === 'file') { os.files.open(n); lines = []; } else if (app) { launch(app.id); lines = []; } else throw new Error(`'${cmd}' is not recognized as a command, program or file.\nType HELP for a list of commands.`);
        }
        if (win.closed) return;
        if (redirect) {
          const { parent, name } = vfs.resolveParent(redirect.file, cwd);
          const old = vfs.childNamed(parent.id, name);
          vfs.write(parent.id, name, (redirect.append && old?.type === 'file' ? old.content : '') + lines.map((l) => `${l}\n`).join(''));
        } else for (const l of lines) print(l);
      } catch (err) { for (const l of err.message.split('\n')) print(l); }
    }
    async function submit() {
      if (busy) return;
      busy = true;
      const line = input.value;
      input.value = '';
      print(prompt() + line);
      if (line.trim()) { if (hist.at(-1) !== line) hist.push(line); if (hist.length > 100) hist.shift(); }
      at = hist.length;
      draft = '';
      await exec(line);
      busy = false;
      if (win.closed) return;
      if (line.trim() && !/^\s*cls/i.test(line)) print();
      if (!vfs.has(cwd) || vfs.isInside(cwd, TRASH)) cwd = ROOT;
      paint();
      scroll();
    }
    let tab = null;
    function complete(back) {
      if (!tab) {
        const t = completionTarget(input.value);
        const dir = t.dir ? vfs.resolve(t.dir, cwd) : vfs.get(cwd);
        const list = dir?.type === 'folder' ? vfs.children(dir.id).filter((n) => n.name.toLowerCase().startsWith(t.stem.toLowerCase())) : [];
        if (!list.length) return;
        tab = { ...t, base: input.value.slice(0, t.start), list, i: back ? 0 : -1 };
      }
      tab.i = (tab.i + (back ? -1 : 1) + tab.list.length) % tab.list.length;
      const p = tab.dir + tab.list[tab.i].name;
      input.value = tab.base + (/\s/.test(p) ? `"${p}"` : p);
    }
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' && e.key !== 'Shift') tab = null;
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (at === hist.length) draft = input.value; if (at > 0) input.value = hist[--at]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (at < hist.length) { at++; input.value = at === hist.length ? draft : hist[at]; } }
      else if (e.key === 'Tab' && !e.shiftKey && input.value) { e.preventDefault(); complete(false); } // an empty line lets Tab move focus out
      else if (e.key === 'Tab' && e.shiftKey && tab) { e.preventDefault(); complete(true); }
      else if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; }
      else if (e.key.toLowerCase() === 'c' && e.ctrlKey && input.selectionStart === input.selectionEnd && getSelection().isCollapsed) { e.preventDefault(); print(`${prompt()}${input.value}^C`); input.value = ''; scroll(); }
    });
    box.addEventListener('click', (e) => { if (!isEditable(e.target) && getSelection().isCollapsed) input.focus({ preventScroll: true }); });
    win.scope.on(vfs, 'change', () => { if (!vfs.has(cwd)) cwd = ROOT; paint(); });
    win.body.append(box);
    print('Microsoft Windows XP [Version 5.1.2600]');
    print('(C) Copyright 1985-2001 Microsoft Corp.');
    print();
    paint();
  },
});
