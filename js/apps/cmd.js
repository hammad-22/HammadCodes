import { dateText, timeText } from '../core/region.js';
import { isText } from '../core/pictures.js';
import { launch, allApps, getApp, appForFile, knownTypes, openers } from '../core/registry.js';
import { h, isEditable, formatBytes } from '../core/util.js';
import { COLORS, consoleProps, face, saved } from './cmd-props.js';
import { fullScreenOf } from '../shell/fullscreen.js';
import { wildcard, completionTarget, differences } from '../core/console-lang.js';
import { createScript } from '../core/shell-script.js';
import { ROOT, TRASH, extOf } from '../core/vfs.js';
import { settings } from '../core/settings.js';
import { associate } from '../shell/openwith.js';
import { person } from '../content.js';
import { services, SERVICES } from '../core/services.js';
import { badShareName, canShare, serving, setShare, shareNamed, shares, uses } from '../core/shares.js';
import { neighbors } from '../core/neighbors.js';
import { showMessage } from '../shell/workgroup.js';
import { runCommand, findTarget } from './system.js';
import { isOwner, shortName } from '../core/account.js';
import { allVars } from '../core/environment.js';

const HELP = [['ASSOC', 'Shows or changes which program opens a kind of file: ASSOC .txt=WordPad.'], ['ATTRIB', 'Shows or changes file attributes: ATTRIB +R -H file.'], ['CALL', 'Runs a batch file, or a label inside one, and comes back.'], ['CD', 'Shows or changes the current folder.'], ['CHKDSK', 'Checks the disk and shows how full it is.'], ['CLS', 'Clears the screen.'], ['COLOR', 'Sets text and background colors, as in COLOR 0A.'], ['COPY', 'Copies a file.'], ['DOSKEY', 'Lists the commands you typed: DOSKEY /HISTORY. F7 shows them in a box.'], ['FC', 'Compares two text files and shows where they differ. /C ignores capitals.'], ['DATE', 'Shows the date.'], ['DEL', 'Moves files to the Recycle Bin.'], ['DIR', 'Lists files and folders.'], ['ECHO', 'Shows text, or writes it to a file with > or >>.'], ['EDIT', 'Opens the MS-DOS Editor: EDIT file. /R opens it read only.'], ['EXIT', 'Closes this window. EXIT /B ends a batch file.'], ['FIND', 'Finds text in a file: FIND "text" file.'], ['FOR', 'Repeats a command: FOR %i IN (*.txt) DO TYPE "%i".'], ['GOTO', 'Goes to a :label in a batch file.'], ['HELP', 'Shows this list. HELP DIR tells about one command.'], ['HOSTNAME', 'Shows the name of this computer.'], ['IF', 'Runs a command when something is true: IF EXIST a.txt DEL a.txt.'], ['IPCONFIG', 'Shows the network connection.'], ['MD', 'Makes a folder.'], ['MORE', 'Shows text one screen at a time.'], ['MOVE', 'Moves a file or folder.'], ['NET', 'Lists, starts and stops services: NET START, NET STOP name. NET SEND name text shows a message. NET VIEW, NET SESSION, NET FILE and NET CONFIG WORKSTATION tell about the workgroup. NET SHARE name=folder shares a folder, and NET SHARE name /DELETE stops it.'], ['PATH', 'Shows where Windows looks for programs.'], ['PAUSE', 'Waits for a key.'], ['PROMPT', 'Changes the prompt: PROMPT $T $P$G.'], ['RD', 'Removes a folder.  RD /S removes one that is not empty.'], ['REM', 'Starts a note in a batch file.'], ['REN', 'Renames a file or folder.'], ['SFC', 'Checks the files of Windows and fetches broken ones again: SFC /SCANNOW.'], ['SET', 'Shows or sets variables: SET X=1, SET /A X+=1, SET /P NAME=Who? '], ['SHUTDOWN', 'Turns Windows off with -s, restarts it with -r, logs off with -l or hibernates with -h.'], ['SORT', 'Puts lines in order: DIR /B | SORT.'], ['START', 'Opens a program, file, folder or site.'], ['SYSTEMINFO', 'Shows facts about this computer.'], ['TASKKILL', 'Ends a program by number: TASKKILL 3.'], ['TASKLIST', 'Lists running programs.'], ['TIME', 'Shows the time.'], ['TITLE', 'Sets the window title.'], ['TREE', 'Draws the folder tree.'], ['TYPE', 'Shows a text file.'], ['VER', 'Shows the version.'], ['VOL', 'Shows the name of the disk.'], ['XCOPY', 'Copies files and whole folders: XCOPY folder new /S. /E takes empty folders too, /Y does not ask.'], ['WHOAMI', 'Shows who this desktop belongs to.']];

export const app = {
  open(win, args, os) {
    const { vfs } = os;
    win.resume = () => (vfs.has(cwd) ? { folder: cwd } : {}); // a batch file does not run a second time
    let cwd = vfs.get(args.folder)?.type === 'folder' ? args.folder : vfs.has('home') ? 'home' : ROOT;
    const hist = [];
    let at = 0, draft = '';
    const out = h('div', { class: 'cmd-out selectable', role: 'log', 'aria-live': 'polite', 'aria-label': 'Output' });
    const promptEl = h('span', { class: 'cmd-prompt' });
    const input = h('input', { type: 'text', class: 'cmd-input', 'aria-label': 'Command', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'data-autofocus': '' });
    let busy = false;
    const cursor = h('i', { class: 'cmd-cursor', 'aria-hidden': 'true' }), box = h('div', { class: 'cmd scroll' }, out, h('div', { class: 'cmd-line' }, promptEl, h('div', { class: 'cmd-type' }, input, cursor)));
    let look = saved(), insert = look.insert; const ruler = document.createElement('canvas').getContext('2d');
    /** The block or line that blinks where the next letter goes. */
    const place = () => {
      const st = getComputedStyle(input), here = input.selectionStart; ruler.font = `${st.fontSize} ${st.fontFamily}`; const x = ruler.measureText(input.value.slice(0, here)).width - input.scrollLeft, wide = ruler.measureText(input.value[here] || '0').width;
      cursor.hidden = input.selectionEnd !== here || x < 0 || x > input.clientWidth; cursor.style.left = `${x}px`; cursor.style.width = `${wide}px`;
    };
    /** The window's size in letters, and the other way. */
    const letters = () => { const st = getComputedStyle(box); ruler.font = `${st.fontSize} ${st.fontFamily}`; return { w: ruler.measureText('0').width, h: parseFloat(st.lineHeight) || look.size * 1.35 }; };
    const sizeNow = () => { const l = letters(); return [Math.max(20, Math.min(250, Math.floor((box.clientWidth - 16) / l.w))), Math.max(5, Math.min(100, Math.floor((box.clientHeight - 12) / l.h)))]; };
    const dressUp = () => {
      const st = box.style; st.setProperty('--cmd-bg', COLORS[look.back]); st.setProperty('--cmd-fg', COLORS[look.text]); st.setProperty('--pop-bg', COLORS[look.popBack]); st.setProperty('--pop-fg', COLORS[look.popText]); st.fontSize = `${look.size}px`; st.fontFamily = face(look); box.dataset.cursor = insert ? look.cursor : look.cursor === 'large' ? 'medium' : 'large';
      if ((look.cols || look.rows) && !win.maximized && !os.wm.compact) { const l = letters(), bar = box.offsetWidth - box.clientWidth, edge = [win.el.offsetWidth - box.offsetWidth, win.el.offsetHeight - box.offsetHeight], r = {}; if (look.cols) r.w = Math.min(innerWidth, Math.ceil(look.cols * l.w + 16 + bar + edge[0])); if (look.rows) r.h = Math.min(innerHeight - 40, Math.ceil(look.rows * l.h + 12 + edge[1])); win.setRect(r); }
      place();
    };
    const HOST = settings.get('computerName'), vars = allVars(vfs);
    const prompt = () => (script.get('PROMPT') || '$P$G').replace(/\$(.)/g, (all, c) => ({ p: vfs.path(cwd), g: '>', l: '<', b: '|', d: dateText(Date.now()), t: timeText(Date.now()), n: 'C:', q: '=', s: ' ', v: 'Microsoft Windows XP [Version 5.1.2600]', _: '\n', $: '$', a: '&', c: '(', f: ')' }[c.toLowerCase()] ?? ''));
    const print = (text = '') => { out.append(h('div', null, text === '' ? '\u200b' : text)); while (out.childElementCount > look.buffer) out.firstChild.remove(); };
    const scroll = () => { box.scrollTop = box.scrollHeight; };
    let asked = null; // what a running command waits for: a line or a key
    const paint = () => { promptEl.textContent = asked ? asked.text : busy ? '' : prompt(); };
    const need = (p) => { const n = vfs.resolve(p, cwd); if (!n) throw new Error('The system cannot find the file specified.'); return n; };
    const usage = () => { throw new Error('The syntax of the command is incorrect.'); };
    const pad = (s, n) => String(s).padStart(n);
    const stamp = (ms) => { const d = new Date(ms); return `${dateText(d, { month: '2-digit', day: '2-digit', year: 'numeric' })}  ${timeText(d, { hour: '2-digit', minute: '2-digit' })}`; };
    /** Expands *.txt style patterns to nodes. */
    const match = (p) => {
      if (!/[*?]/.test(p)) return [need(p)];
      const { parent, name } = vfs.resolveParent(p, cwd);
      const re = wildcard(name === '*.*' ? '*' : name);
      const hits = vfs.children(parent.id).filter((n) => n.type === 'file' && re.test(n.name.normalize('NFC').toLowerCase()));
      if (!hits.length) throw new Error('The system cannot find the file specified.');
      return hits;
    };
    const text = (p) => p.flatMap(match).flatMap((n) => { if (n.type === 'folder' || !isText(n.content)) throw new Error(`${n.name} is not a text file.`); return n.content.replace(/\n$/, '').split('\n'); });
    const flags = (a) => [a.filter((x) => /^\/[a-z?]$/i.test(x)).map((x) => x.toLowerCase()), a.filter((x) => !/^\/[a-z?]$/i.test(x))];
    const target = (dest, name) => { const d = vfs.resolve(dest, cwd); if (d?.type === 'folder') return { parent: d.id, name }; const r = vfs.resolveParent(dest, cwd); return { parent: r.parent.id, name: r.name || name }; };

    const cmds = {
      help: (a) => { if (!a.length) return HELP.map(([k, v]) => `${k.padEnd(12)}${v}`); const one = HELP.find(([k]) => k === a[0].toUpperCase()); if (!one) throw new Error(`This command is not supported by the help utility.  Try "${a[0]} /?".`); return [one[1]]; },
      hostname: () => [HOST],
      assoc: (a, rest) => {
        const types = settings.get('fileTypes'), says = (e) => `.${e}=${appForFile(`x.${e}`)?.name || ''}`, line = rest.trim();
        if (!line) return [...new Set([...knownTypes(), ...Object.keys(types)])].sort().map(says);
        const m = /^\.([a-z0-9]{1,12})\s*(=?)\s*(.*)$/i.exec(line); if (!m) usage(); const e = m[1].toLowerCase(), to = m[3].replace(/"/g, '').trim().toLowerCase();
        if (!m[2]) { if (m[3]) usage(); if (!appForFile(`x.${e}`)) throw new Error(`File association not found for extension .${e}`); return [says(e)]; }
        if (!to) { settings.set('fileTypes', associate(types, e, null)); return appForFile(`x.${e}`) ? [says(e)] : []; }
        const app = openers(`x.${e}`, 'x').find((x) => [x.id, x.name.toLowerCase()].includes(to)); if (!app) throw new Error(`${m[3].trim()} cannot open .${e} files.`);
        settings.set('fileTypes', associate(types, e, app.id)); return [says(e)];
      },
      vol: () => [' Volume in drive C is Windows'],
      path: (a, rest) => { if (rest.trim()) { script.put('PATH', rest.trim().replace(/^=/, '')); return []; } return [`PATH=${script.get('PATH') || ''}`]; },
      prompt: (a, rest) => { script.put('PROMPT', rest.trim() || '$P$G'); return []; },
      attrib: (a) => {
        const marks = a.filter((x) => /^[+-][rh]$/i.test(x)), p = a.filter((x) => !/^[+-][rh]$/i.test(x)), list = p.length ? p.flatMap(match) : vfs.children(cwd).filter((n) => n.type === 'file');
        if (!marks.length) return list.map((n) => `${n.system ? 'S' : ' '} ${n.hidden ? 'H' : ' '} ${n.readOnly ? 'R' : ' '}     ${vfs.path(n.id)}`);
        if (!p.length) usage(); for (const n of list) vfs.setAttrs(n.id, Object.fromEntries(marks.map((m) => [m[1].toLowerCase() === 'r' ? 'readOnly' : 'hidden', m[0] === '+']))); return [];
      },
      sort: (a, rest, input) => { const [f, p] = flags(a), l = p.length ? text(p) : input; if (!l) usage(); const s = [...l].sort((x, y) => x.localeCompare(y, undefined, { sensitivity: 'base' })); return f.includes('/r') ? s.reverse() : s; },
      more: async (a, rest, input) => {
        const l = a.length ? text(a) : input; if (!l) usage(); const page = Math.max(4, Math.floor(box.clientHeight / 18) - 2);
        for (let i = 0; i < l.length; i++) { print(l[i]); if ((i + 1) % page === 0 && i < l.length - 1) { print(`-- More (${Math.round((i + 1) / l.length * 100)}%) --`); await key(); out.lastChild.remove(); if (aborted) break; } }
        return [];
      },
      ipconfig: () => ['', 'Windows IP Configuration', '', 'Ethernet adapter Local Area Connection:', '', ...(navigator.onLine === false ? ['   Media State . . . . . . . . . : Media disconnected'] : ['   Media State . . . . . . . . . : Connected', `   This page comes from  . . . . : ${location.protocol === 'file:' ? 'a file' : location.host}`, '   IP Address. . . . . . . . . . : Browsers do not tell pages this'])],
      shutdown: (a) => { const how = { '-s': 'shutDown', '-r': 'restart', '-l': 'logOff', '-h': 'hibernate' }[(a[0] || '').replace('/', '-').toLowerCase()]; if (!how || (how === 'hibernate' && !settings.get('hibernation'))) usage(); win.scope.timeout(() => os.shell[how](), 0); return []; },
      net: async (a, rest) => {
        const all = neighbors(), verb = (a[0] || '').toLowerCase(), name = rest.trim().replace(/^\S+\s*/, '').replace(/"/g, ''), s = name && services.named(name);
        if (verb === 'start' && !name) return ['These Windows services are started:', '', ...SERVICES.filter((x) => services.running(x.id)).map((x) => `   ${x.name}`), '', 'The command completed successfully.'];
        if ((verb === 'start' || verb === 'stop') && name) {
          if (!s) throw new Error('The service name is invalid.');
          if (services.running(s.id) === (verb === 'start')) throw new Error(verb === 'start' ? 'The requested service has already been started.' : `The ${s.name} service is not started.`);
          services[verb](s.id); return [`The ${s.name} service was ${verb === 'start' ? 'started' : 'stopped'} successfully.`];
        }
        const kb = 'The command completed successfully.', line = '-------------------------------------------------------------------------------';
        if (verb === 'view' && a.length > 1) {
          const c = a[1].replace(/^\\\\/, '').toUpperCase(), me = [all.name, 'LOCALHOST'].includes(c), o = all.list().find((x) => x.name === c); if (!me && !o) throw new Error('System error 53 has occurred.\n\nThe network path was not found.'); if (me ? !serving() : !(await all.ask(o.id))) throw new Error('System error 5 has occurred.\n\nAccess is denied. File sharing may be turned off there, or somebody else may be signed in.');
          const l = shares(vfs); return l.length ? [`Shared resources at \\\\${c}`, '', 'Share name            Type   Comment', '', line, ...l.map((x) => `${x.name.padEnd(21)} Disk   ${x.note}`.trimEnd()), kb] : ['There are no entries in the list.'];
        }
        if (verb === 'view') return ['Server Name            Remark', '', '-------------------------------------------------------------------------------', ...[[all.name, settings.get('computerNote')], ...all.list().map((o) => [o.name, 'Another window of this Windows']), ['WIN98', 'The Windows 98 edition of this site']].map(([n, t]) => `\\\\${n.padEnd(20)} ${t}`.trimEnd()), 'The command completed successfully.'];
        if (verb === 'share' && a.length === 1) return ['Share name   Resource                        Remark', '', line, ...(serving() ? shares(vfs).map((x) => `${x.name.padEnd(12)} ${x.path.padEnd(31)} ${x.note}`.trimEnd()) : []), kb];
        if (verb === 'share') { // NET SHARE name, name=folder /REMARK:"text", or name /DELETE
          const on = rest.trim().replace(/^share\s+/i, ''), flag = (k) => new RegExp(`\\s/${k}(?::(?:"([^"]*)"|(\\S*)))?(?=\\s|$)`, 'i').exec(on), note = flag('remark'), off = flag('delete'), all_ = flag('grant'), what = on.replace(/\s\/[a-z]+(?::(?:"[^"]*"|\S*))?(?=\s|$)/gi, '').trim().replace(/"/g, ''), [nm, ...at] = what.split('='), now = shareNamed(vfs, nm);
          if (at.length) { const f = vfs.resolve(at.join('=').trim(), cwd); if (f?.type !== 'folder') throw new Error('The device or directory does not exist.'); if (!canShare(vfs, f.id)) throw new Error('That folder cannot be shared.'); if (now) throw new Error('The name has already been shared.'); const bad = badShareName(vfs, nm); if (bad) throw new Error(bad); setShare(vfs, f.id, { name: nm, note: note?.[1] ?? note?.[2] ?? '', change: /change|full/i.test(all_?.[1] ?? all_?.[2] ?? '') }); return [`${nm.trim()} was shared successfully.`]; }
          if (!now) throw new Error('This shared resource does not exist.');
          if (off) { setShare(vfs, now.id, null); return [`${now.name} was deleted successfully.`]; }
          const users = uses().list().filter((u) => u.share.toLowerCase() === now.name.toLowerCase()); return [['Share name', now.name], ['Path', now.path], ['Remark', now.note], ['Users', users.length ? [...new Set(users.map((u) => u.computer))].join(', ') : 'No one'], ['Permission', now.change ? 'Everyone, CHANGE' : 'Everyone, READ']].map(([k, v]) => `${k.padEnd(18)}${v}`.trimEnd()).concat(kb);
        }
        if (verb === 'session') { const l = uses().sessions(); if (!l.length) return ['There are no entries in the list.']; const time = (t) => new Date(Date.now() - t).toISOString().slice(11, 19); return ['Computer               User name            Opens Time', '', line, ...l.map((x) => `${`\\\\${x.computer}`.padEnd(22)} ${shortName.padEnd(20)} ${pad(x.open, 5)} ${time(x.at)}`), kb]; }
        if (verb === 'file' && a.length === 1) { const l = uses().list(); return l.length ? ['ID         Path                                    User name            # Locks', '', line, ...l.map((x, i) => `${String(i + 1).padEnd(10)} ${x.path.padEnd(39)} ${shortName.padEnd(20)} ${x.file && x.write ? 1 : 0}`), kb] : ['There are no entries in the list.']; }
        if (verb === 'config' && /^workstation$/i.test(a[1] || '')) return [['Computer name', `\\\\${all.name}`], ['Full Computer name', HOST], ['User name', shortName], ['Workstation domain', settings.get('workgroup')], ['Software version', 'Windows 2002']].map(([k, v]) => `${k.padEnd(37)}${v}`).concat('The command completed successfully.');
        if (verb === 'send' && a.length > 2) { // the workgroup is the other windows of this browser
          const text = name.replace(/^\S+\s*/, ''), to = a[1].toUpperCase(), others = to === '*' ? all.list() : all.list().filter((o) => o.name === to);
          if (others.length) { const got = await Promise.all(others.map((o) => all.send(o.id, text))); if (to !== '*' || !services.running('messenger')) { if (!got.includes(true)) throw new Error(`An error occurred while sending a message to ${to}.\n\nThe message alias could not be found on the network.`); return [`The message was successfully sent to ${to === '*' ? `the workgroup ${settings.get('workgroup')}` : to}.`]; } }
          if (![HOST, all.name, '*', 'LOCALHOST', script.get('USERNAME')?.toUpperCase()].includes(a[1].toUpperCase())) throw new Error(`An error occurred while sending a message to ${a[1].toUpperCase()}.\n\nThe message alias could not be found on the network.`);
          if (!services.running('messenger')) throw new Error('The Messenger service is not started.');
          showMessage(os, { from: all.name, to: to === '*' ? all.name : to, text }); return [`The message was successfully sent to ${to === '*' ? (others.length ? `the workgroup ${settings.get('workgroup')}` : all.name) : to}.`];
        }
        return usage();
      },
      ping: () => { throw new Error('A web page cannot send pings. IPCONFIG shows whether you are connected.'); },
      sfc: async (a) => {
        if (!a.length || a[0].toLowerCase() !== '/scannow') return ['Microsoft(R) Windows XP Windows File Checker Version 5.1', '', 'Scans the files of Windows and replaces broken ones with the right ones.', '', 'SFC [/SCANNOW]', '', '/SCANNOW        Scans all protected system files at once.'];
        const { inOneFile, scan, systemFiles } = await import('../core/signatures.js'), files = systemFiles(), stopped = () => aborted || win.closed; print('Please wait while Windows checks its files.'); if (inOneFile()) print('This copy is one single file, so only its pictures can be checked.'); print('0% complete.');
        const line = out.lastChild, first = await scan(files, { stopped, step: (r, n, all) => { line.textContent = `${Math.floor(n / all * 100)}% complete.`; } }); if (stopped()) return [];
        const bad = first.filter((f) => f.state !== 'signed'); if (!bad.length) return ['', `Windows checked ${first.length} files and found nothing wrong.`];
        print(`${bad.length} of ${first.length} files did not pass. Fetching them again...`); const again = await scan(files.filter((f) => bad.some((b) => b.path === f.path)), { stopped, fresh: true }); if (stopped()) return []; const left = again.filter((f) => f.state !== 'signed');
        return ['', ...again.map((f) => `${f.state === 'signed' ? 'Replaced      ' : 'Not replaced  '}${f.path}`), '', ...(left.length < again.length ? ['Restart Windows to use the files that were replaced.'] : []), ...(left.length ? ['Files that were not replaced may be offline, or Windows Update may have a newer version.'] : [])];
      },
      chkdsk: () => { let f = 0, d = 0; const walk = (id) => vfs.children(id).forEach((n) => { if (n.type === 'folder') { d++; walk(n.id); } else f++; }); walk(ROOT); return ['The type of the file system is browser storage.', '', 'Windows found no problems with the file system.', '', `${pad(vfs.size(ROOT).toLocaleString('en-US'), 12)} bytes in use.`, `${pad(f, 12)} files.`, `${pad(d, 12)} folders.`]; },
      systeminfo: () => [['Host Name', HOST], ['OS Name', 'Microsoft Windows XP (a tribute that runs in your browser)'], ['OS Version', '5.1.2600'], ['Registered Owner', person.name], ['System Up Time', `${Math.floor(performance.now() / 60000)} minutes`], ['Processor(s)', `${navigator.hardwareConcurrency || 1} logical`], ['Total Physical Memory', navigator.deviceMemory ? `${navigator.deviceMemory} GB or more` : 'Not reported'], ['Screen', `${screen.width} x ${screen.height}`], ['Disk in use', formatBytes(vfs.size(ROOT))]].map(([k, v]) => `${`${k}:`.padEnd(24)}${v}`),
      ver: () => ['', 'Microsoft Windows XP [Version 5.1.2600]'],
      cls: () => { out.replaceChildren(); return []; },
      exit: () => { win.close(); return []; },
      whoami: () => [`${HOST.toLowerCase()}\\${shortName.toLowerCase()}`, ...(!isOwner ? [] : [`${person.name}, ${person.title}, ${person.company}`])],
      date: () => [`The current date is: ${dateText(Date.now(), { weekday: 'short', month: '2-digit', day: '2-digit', year: 'numeric' })}`],
      time: () => [`The current time is: ${timeText(Date.now())}`],
      title: (a, rest) => { win.setTitle(rest.trim() || 'Command Prompt'); return []; },
      echo: (a, rest) => [rest],
      edit: (a) => { launch('edit', { paths: a.filter((x) => !x.startsWith('/')), folder: cwd, readOnly: a.some((x) => /^\/r$/i.test(x)) }); return []; },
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
      xcopy: async (a) => {
        const [f, p] = flags(a); if (p.length < 1 || p.length > 2) usage(); const deep = f.includes('/s') || f.includes('/e'), src = /[*?]/.test(p[0]) ? null : need(p[0]), whole = src?.type === 'folder';
        const list = whole ? vfs.children(src.id) : match(p[0]), said = []; let all = f.includes('/y'), n = 0, dest = vfs.resolve(p[1] || '.', cwd); if (dest && dest.type !== 'folder') throw new Error('Cannot perform a cyclic copy, or copy over a file. Name a folder.');
        if (dest && whole && (dest.id === src.id || (deep && vfs.isInside(dest.id, src.id)))) throw new Error('Cannot perform a cyclic copy');
        if (!dest) { const at = vfs.resolveParent(p[1], cwd); dest = vfs.create(at.parent.id, { type: 'folder', name: at.name }); }
        const walk = async (nodes, into, trail) => { for (const node of nodes) {
          if (aborted) return; const there = vfs.childNamed(into, node.name);
          if (node.type === 'folder') { if (!deep) continue; const kids = vfs.children(node.id); if (!kids.length && !f.includes('/e')) continue; await walk(kids, there?.id || vfs.create(into, { type: 'folder', name: node.name }).id, `${trail}${node.name}\\`); continue; }
          if (there && !all) { const v = (await wait('line', `Overwrite ${vfs.path(there.id)} (Yes/No/All)? `)).trim().toLowerCase(); print(`Overwrite ${vfs.path(there.id)} (Yes/No/All)? ${v}`); if (aborted || !/^[ya]/.test(v)) continue; all = v[0] === 'a'; }
          if (there?.id === node.id) throw new Error('File cannot be copied onto itself'); if (there) vfs.update(there.id, node.content); else vfs.copy(node.id, into); n++; said.push(trail + node.name);
        } };
        await walk(list, dest.id, whole ? `${p[0].replace(/[\\/]$/, '')}\\` : ''); return [...(f.includes('/q') ? [] : said), `${n} File(s) copied`];
      },
      fc: (a) => {
        const [f, p] = flags(a); if (p.length !== 2) usage(); const [x, y] = p.map((q) => text([q])), low = (l) => (f.includes('/c') ? l.map((t) => t.toLowerCase()) : l), names = p.map((q) => need(q).name.toUpperCase()), found = differences(low(x), low(y));
        return [`Comparing files ${names[0]} and ${names[1]}`, ...(found.length ? found.flatMap(([m, n]) => [`***** ${names[0]}`, ...m, `***** ${names[1]}`, ...n, '*****', '']) : ['FC: no differences encountered', ''])];
      },
      doskey: (a) => { if (a.length !== 1 || !/^\/(history|h|reinstall)$/i.test(a[0])) usage(); if (/reinstall/i.test(a[0])) { hist.length = 0; at = 0; return []; } return [...hist]; },
      move: (a) => { const [, p] = flags(a); if (p.length !== 2) usage(); const list = match(p[0]); for (const src of list) { const t = target(p[1], src.name); const clash = vfs.childNamed(t.parent, t.name); if (clash && clash.id !== src.id) throw new Error(`${t.name} already exists.`); if (vfs.isInside(cwd, src.id)) throw new Error('The process cannot access the folder because it is in use.'); vfs.move(src.id, t.parent); if (vfs.get(src.id).name !== t.name) vfs.rename(src.id, t.name); } return [`${pad(list.length, 9)} item(s) moved.`]; },
      ren: (a) => { if (a.length !== 2) usage(); if (/[\\/]/.test(a[1])) usage(); vfs.rename(need(a[0]).id, a[1]); return []; },
      find: (a, rest, input) => { const [f, q] = flags(a), has = f.includes('/i') ? (l) => l.toLowerCase().includes(q[0].toLowerCase()) : (l) => l.includes(q[0]); a = q; if (input && a.length === 1) return input.filter(has); if (a.length < 2) usage(); return a.slice(1).flatMap(match).flatMap((n) => ['', `---------- ${n.name.toUpperCase()}`, ...(n.content || '').split('\n').filter((l) => isText(n.content) && has(l))]); },
      tree: (a) => { const n = a[0] ? need(a[0]) : vfs.get(cwd); if (n.type !== 'folder') throw new Error('Invalid path.'); const lines = [vfs.path(n.id)]; const walk = (id, pre) => { const k = vfs.children(id).filter((x) => x.type === 'folder'); k.forEach((x, i) => { const last = i === k.length - 1; lines.push(`${pre}${last ? '└───' : '├───'}${x.name}`); walk(x.id, pre + (last ? '    ' : '│   ')); }); }; walk(n.id, ''); if (lines.length === 1) lines.push('No subfolders exist'); return lines; },
      start: (a, rest) => { const q = rest.trim(); if (!q) { launch('cmd', {}, { force: true }); return []; } const n = vfs.resolve(q.replace(/"/g, ''), cwd); if (n?.type === 'file' && /^(bat|cmd)$/.test(extOf(n.name))) launch('cmd', { file: n.id }, { force: true }); else if (n) os.files.open(n); else if (!runCommand(os, q)) throw new Error(`The system cannot find ${q}.`); return []; },
      tasklist: () => ['', `${'Program'.padEnd(36)}Number`, `${'='.repeat(35)} ======`, ...os.wm.topLevel().map((w) => `${w.title.slice(0, 34).padEnd(36)}${pad(w.id, 6)}`)],
      taskkill: (a) => { const id = Number(a.at(-1)); const w = os.wm.topLevel().find((x) => x.id === id); if (!a.length) usage(); if (!w) throw new Error(`The program "${a.at(-1)}" was not found.`); const t = w.title; w.destroy(); return [`Ended "${t}".`]; },
      color: (a) => { const c = a[0] || (saved().back.toString(16) + saved().text.toString(16)); if (!/^[0-9a-f]{1,2}$/i.test(c)) usage(); const [b, f] = c.length === 2 ? c : ['0', c]; if (b === f) throw new Error('Text and background cannot be the same color.'); look = { ...look, cols: 0, rows: 0, back: parseInt(b, 16), text: parseInt(f, 16) }; dressUp(); return []; },
    };
    Object.assign(cmds, { chdir: cmds.cd, mkdir: cmds.md, rmdir: cmds.rd, erase: cmds.del, rename: cmds.ren, ls: cmds.dir, cat: cmds.type, clear: cmds.cls, '?': cmds.help, findstr: cmds.find });

    let aborted = false;
    const wait = (kind, label = '') => new Promise((done) => { asked = { kind, text: label, done }; if (kind === 'line') input.value = ''; paint(); scroll(); });
    const answer = (v) => { const a = asked; asked = null; paint(); a.done(v); };
    const key = () => wait('key');
    const batchFile = (name) => { for (const n of /\.(bat|cmd)$/i.test(name) ? [name] : [`${name}.bat`, `${name}.cmd`]) { const f = name && vfs.resolve(n, cwd); if (f?.type === 'file' && !vfs.isInside(f.id, TRASH)) return f.content || ''; } return null; };
    const script = createScript({
      print, prompt, key, ask: async (label) => { const v = await wait('line', label); print(label + v); return v; },
      tick: () => new Promise((r) => { scroll(); win.scope.timeout(r, 0); }),
      read: (name) => (Object.hasOwn(cmds, name.toLowerCase()) ? null : batchFile(name)),
      exists: (p) => { try { return /[*?]/.test(p) ? match(p).length > 0 : !!vfs.resolve(p, cwd); } catch { return false; } },
      glob: (p) => { try { const at = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1; return match(p).map((n) => p.slice(0, at) + n.name); } catch { return []; } },
      dynamic: (n) => ({ CD: () => vfs.path(cwd), DATE: () => dateText(Date.now(), { weekday: 'short', month: '2-digit', day: '2-digit', year: 'numeric' }).replace(',', ''), TIME: () => new Date().toLocaleTimeString('en-GB'), RANDOM: () => String(Math.floor(Math.random() * 32768)) }[n]?.()),
      write(redirect, lines) {
        if (/^nul$/i.test(redirect.file)) return;
        const { parent, name } = vfs.resolveParent(redirect.file, cwd), old = vfs.childNamed(parent.id, name);
        vfs.write(parent.id, name, (redirect.append && old?.type === 'file' ? old.content : '') + lines.map((l) => `${l}\n`).join(''));
      },
      async command({ cmd, args: a, rest }, input) {
        if (a.includes('/?') && HELP.some(([k]) => k === cmd.toUpperCase())) return cmds.help([cmd]);
        if (Object.hasOwn(cmds, cmd)) return cmds[cmd](a, rest, input);
        const n = vfs.resolve(cmd, cwd), app = getApp(cmd) || allApps().find((x) => x.name.toLowerCase().replace(/\s/g, '') === cmd.replace(/\.exe$/, ''));
        if (n && n.type === 'file') os.files.open(n); else if (app) launch(app.id); else if (!/\s/.test(cmd) && findTarget(os, cmd)?.app) runCommand(os, cmd); else throw new Error(`'${cmd}' is not recognized as an internal or external command,\noperable program or batch file.`);
        return [];
      },
    }, vars);
    /** Runs something with the prompt out of the way, then brings it back. */
    async function work(run) {
      busy = true; aborted = false; paint();
      try { await run(); } catch (err) { print(err.message); }
      busy = false; if (win.closed) return;
      if (!vfs.has(cwd) || vfs.isInside(cwd, TRASH)) cwd = ROOT;
      paint(); scroll();
    }
    async function submit() {
      if (asked?.kind === 'line') { const v = input.value; input.value = ''; answer(v); return; }
      if (busy) return;
      const line = input.value;
      input.value = '';
      for (const l of (prompt() + line).split('\n')) print(l);
      if (line.trim()) { if (look.once) for (let i = hist.length - 1; i >= 0; i--) if (hist[i] === line) hist.splice(i, 1); if (hist.at(-1) !== line) hist.push(line); while (hist.length > look.history) hist.shift(); }
      at = hist.length;
      draft = '';
      await work(async () => { await script.run(line); if (!win.closed && line.trim() && !/^\s*cls/i.test(line)) print(); });
    }
    function cancel() { print(`${busy ? '' : prompt()}${input.value}^C`); input.value = ''; if (busy) { aborted = true; script.stop(); if (asked) answer(''); } scroll(); }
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
    // ---- Commands typed before: F3, F7, F8 and F9 ----
    let popup = null; const gone = () => { const p = popup; popup = null; p?.remove(); }, shut = () => { gone(); input.focus({ preventScroll: true }); }, put = (t) => { input.value = t; input.setSelectionRange(t.length, t.length); place(); };
    const show = (...kids) => { gone(); popup = h('div', { class: 'cmd-pop' }, ...kids); popup.addEventListener('focusout', (e) => { if (popup && !popup.contains(e.relatedTarget)) gone(); }); win.body.append(popup); };
    const past = () => {
      if (!hist.length) return; const pick = h('select', { size: Math.min(10, Math.max(4, hist.length)), 'aria-label': 'Command history' }, hist.map((c, i) => h('option', { value: i, selected: i === Math.min(at, hist.length - 1) }, `${i}: ${c}`)));
      const use = (go) => { at = +pick.value; const c = hist[at]; shut(); put(c); if (go) submit(); };
      pick.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); use(true); } else if (/^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); use(false); } else if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (e.key === 'F9') { e.preventDefault(); byNumber(); } }); pick.addEventListener('dblclick', () => use(true)); show(pick); pick.focus();
    };
    const byNumber = () => {
      if (!hist.length) return; const n = h('input', { type: 'text', inputMode: 'numeric', maxLength: 3, id: `cmd-n-${win.id}`, autocomplete: 'off' });
      n.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); const c = hist[+n.value]; if (n.value.trim() && c !== undefined) at = +n.value; shut(); if (c !== undefined) put(hist[at]); } else if (e.key === 'Escape') { e.preventDefault(); shut(); } }); show(h('label', { for: n.id }, 'Enter command number: '), n); n.focus();
    };
    /** F8: the last command that starts with what is before the cursor. */
    const seek = () => { const to = input.selectionStart, stem = input.value.slice(0, to).toLowerCase(), n = hist.length; for (let k = 1; k <= n; k++) { const i = (((at - k) % n) + n) % n; if (hist[i].toLowerCase().startsWith(stem)) { at = i; input.value = hist[i]; input.setSelectionRange(to, to); place(); return; } } };

    // ---- The Edit menu, which XP keeps under the window's icon ----
    const chosen = () => { const s = getSelection(); return document.activeElement === input && input.selectionStart !== input.selectionEnd ? input.value.slice(input.selectionStart, input.selectionEnd) : box.contains(s.anchorNode) && !s.isCollapsed ? String(s).replace(/\u200b/g, '') : ''; };
    const copy = async (t = chosen()) => { try { await navigator.clipboard.writeText(t); getSelection().removeAllRanges(); os.announce('Copied.'); } catch { os.dialogs.error('This browser did not allow copying.', win.title, win); } input.focus({ preventScroll: true }); };
    /** Each whole line of what is pasted runs, as in a real console. */
    const typeIn = async (t) => { const lines = t.replace(/\r\n?/g, '\n').split('\n'); input.focus({ preventScroll: true }); for (const [i, l] of lines.entries()) { if (win.closed) return; input.setRangeText(l, input.selectionStart, input.selectionEnd, 'end'); place(); if (i < lines.length - 1) await submit(); } };
    const paste = async () => { let t; try { t = await navigator.clipboard.readText(); } catch { os.dialogs.alert({ title: win.title, owner: win, text: 'This browser does not let pages read the clipboard from a menu. Press Ctrl+V or Command+V to paste.' }); return; } typeIn(t); };
    const all = () => { getSelection().selectAllChildren(out); };
    let sought = '';
    const find = async () => {
      const t = await os.dialogs.prompt({ title: 'Find', owner: win, text: 'Find what:', value: sought, ok: 'Find Next', validate: (v) => (v ? null : 'Type what to find.') }); if (!t || win.closed) return;
      const rows = [...out.children], s = getSelection(), from = sought === t && rows.findIndex((x) => x.contains(s.anchorNode)); sought = t; const start = from > 0 ? from : rows.length;
      for (let k = 1; k <= rows.length; k++) { const row = rows[(start - k + rows.length) % rows.length], i = row.textContent.toLowerCase().indexOf(t.toLowerCase()); if (i < 0) continue; const node = row.firstChild; s.setBaseAndExtent(node, i, node, i + t.length); row.scrollIntoView({ block: 'center' }); return; }
      os.dialogs.alert({ title: 'Find', owner: win, text: `Cannot find "${t}".` });
    };
    const editItems = () => [{ label: 'Cop&y', shortcut: 'Enter', disabled: !chosen(), action: () => copy() }, { label: '&Paste', action: paste }, { label: '&Select All', action: all }, { label: '&Find...', action: find }];
    const full = fullScreenOf(win, () => place()); const fill = (on) => full(on);
    const props = async (defaults) => {
      const got = await consoleProps(os, win, defaults ? saved() : look, { title: win.title, size: sizeNow(), full: !defaults && win.el.classList.contains('web-full'), defaults }); if (!got || win.closed) return;
      if (got.keep) settings.set('console', { ...got.look, cols: got.look.cols || saved().cols, rows: got.look.rows || saved().rows }); if (defaults) return;
      look = got.look; insert = look.insert; fill(got.full); dressUp(); look = { ...look, cols: 0, rows: 0 }; while (hist.length > look.history) hist.shift(); at = hist.length; while (out.childElementCount > look.buffer) out.firstChild.remove(); scroll();
    };
    win.extraItems = () => [{ sep: true }, { label: '&Edit', disabled: win.blocked, items: editItems() }, { label: '&Defaults', disabled: win.blocked, action: () => props(true) }, { label: '&Properties', disabled: win.blocked, action: () => props(false) }];
    box.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (look.quick) { if (chosen()) copy(); else paste(); } else os.menu(editItems(), { x: e.clientX, y: e.clientY }, { label: 'Edit' }); });
    win.keys({ 'Alt+Enter': () => fill(!win.el.classList.contains('web-full')) });
    for (const t of ['input', 'keyup', 'click', 'focus', 'select', 'scroll']) input.addEventListener(t, place);
    win.scope.on(document, 'selectionchange', () => { if (document.activeElement === input) place(); });
    input.addEventListener('paste', (e) => { const t = e.clipboardData.getData('text/plain'); if (/[\r\n]/.test(t)) { e.preventDefault(); typeIn(t); } });
    // Overtype: a letter takes the place of the next one.
    input.addEventListener('beforeinput', (e) => { const i = input.selectionStart; if (!insert && e.inputType === 'insertText' && i === input.selectionEnd && i < input.value.length) input.setSelectionRange(i, i + 1); });
    input.addEventListener('keydown', (e) => {
      const f = !asked && !busy && !e.ctrlKey && !e.metaKey && !e.shiftKey && { F3: () => { const last = hist.at(-1); if (last && last.length > input.value.length) put(input.value + last.slice(input.value.length)); }, F7: e.altKey ? () => { hist.length = 0; at = 0; } : past, F8: seek, F9: byNumber }[e.key];
      if (f) { e.preventDefault(); e.stopPropagation(); f(); return; }
      if (e.key === 'Insert' && !e.shiftKey && !e.ctrlKey) { e.preventDefault(); insert = !insert; dressUp(); return; }
      if (e.key === 'Enter' && e.altKey) return;
      if (e.key === 'Enter' && !getSelection().isCollapsed && chosen() && !input.value) { e.preventDefault(); copy(); return; }
      if (asked?.kind === 'key' && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key) && !(e.ctrlKey && e.key.toLowerCase() === 'c')) { e.preventDefault(); answer(''); return; }
      if (e.key !== 'Tab' && e.key !== 'Shift') tab = null;
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (at === hist.length) draft = input.value; if (at > 0) input.value = hist[--at]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (at < hist.length) { at++; input.value = at === hist.length ? draft : hist[at]; } }
      else if (e.key === 'Tab' && !e.shiftKey && input.value) { e.preventDefault(); complete(false); } // an empty line lets Tab move focus out
      else if (e.key === 'Tab' && e.shiftKey && tab) { e.preventDefault(); complete(true); }
      else if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; }
      else if (e.key.toLowerCase() === 'c' && e.ctrlKey && input.selectionStart === input.selectionEnd && getSelection().isCollapsed) { e.preventDefault(); cancel(); }
    });
    box.addEventListener('click', (e) => { if (!isEditable(e.target) && getSelection().isCollapsed) input.focus({ preventScroll: true }); });
    win.scope.on(vfs, 'change', () => { if (!vfs.has(cwd)) cwd = ROOT; paint(); });
    win.body.append(box);
    print('Microsoft Windows XP [Version 5.1.2600]');
    print('(C) Copyright 1985-2001 Microsoft Corp.');
    print();
    paint(); dressUp(); if (look.cols || look.rows) look = { ...look, cols: 0, rows: 0 };
    const start = args.file && vfs.get(args.file);
    if (start?.type === 'file') { cwd = start.parent; win.setTitle(`Command Prompt - ${start.name}`); work(() => script.file(start.content || '', [start.name])); }
  },
};
