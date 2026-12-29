// The commands of the Recovery Console. It keeps no page: run() gives back the
// lines to show, or a question to ask first.
import { isText } from './pictures.js';
import { dateText, timeText } from './region.js';
import { SERVICES } from './services.js';
import { wildcard } from './console-lang.js';
import { ROOT, TRASH } from './vfs.js';

export const HELP = [
  ['ATTRIB', 'Changes the attributes of a file.', 'ATTRIB +R | -R | +H | -H filename'], ['BOOTCFG', 'Shows how Windows starts.', 'BOOTCFG /LIST'], ['CD', 'Shows the name of the current directory or changes it.', 'CD [path] | [..]'], ['CHKDSK', 'Checks a disk and displays a status report.', 'CHKDSK'], ['CLS', 'Clears the screen.', 'CLS'],
  ['COPY', 'Copies a single file to another location.', 'COPY source [destination]'], ['DELETE', 'Moves one file to the Recycle Bin.', 'DELETE filename'], ['DIR', 'Displays a list of files and subdirectories.', 'DIR [path][filename]'], ['DISABLE', 'Disables a Windows service.', 'DISABLE servicename'], ['ENABLE', 'Enables a Windows service.', 'ENABLE servicename [SERVICE_AUTO_START | SERVICE_DEMAND_START]'],
  ['EXIT', 'Quits the Recovery Console and restarts the computer.', 'EXIT'], ['FIXBOOT', 'Writes a new boot sector, so that Windows starts in the normal way.', 'FIXBOOT'], ['HELP', 'Displays the commands you can use here.', 'HELP [command]'], ['LISTSVC', 'Lists all the services on the computer.', 'LISTSVC'], ['MAP', 'Lists the drives of the computer.', 'MAP'],
  ['MD', 'Creates a directory.', 'MD path'], ['RD', 'Moves an empty directory to the Recycle Bin.', 'RD path'], ['REN', 'Renames a single file.', 'REN oldname newname'], ['SYSTEMROOT', 'Goes back to the first directory.', 'SYSTEMROOT'], ['TYPE', 'Displays a text file.', 'TYPE filename'],
];
const SAME = { CHDIR: 'CD', MKDIR: 'MD', RMDIR: 'RD', DEL: 'DELETE', RENAME: 'REN', MORE: 'TYPE' };
const KINDS = { auto: 'SERVICE_AUTO_START', manual: 'SERVICE_DEMAND_START', disabled: 'SERVICE_DISABLED' }, SHORT = { auto: 'Auto', manual: 'Manual', disabled: 'Disabled' };
const stop = (t) => { throw new Error(t); }, NOFILE = 'The system cannot find the file or directory specified.', BAD = 'The parameter is not valid. Try HELP for a list of commands.';
export const words = (line) => [...line.matchAll(/"([^"]*)"?|\S+/g)].map((m) => m[1] ?? m[0]);

/** `flags` is { get(), clear() } for the startup switches that FIXBOOT takes away. */
export function recoveryConsole({ vfs, services, flags }) {
  let cwd = ROOT;
  const need = (p) => vfs.resolve(p, cwd) || stop(NOFILE), one = (a, n = 1) => { if (a.length !== n) stop(BAD); if (/[*?]/.test(a.join(''))) stop('Wildcards cannot be used with this command.'); return a; };
  const tally = (id, t = { files: 0, folders: 0, bytes: 0 }) => { for (const n of vfs.children(id)) if (n.type === 'folder') { t.folders++; tally(n.id, t); } else { t.files++; t.bytes += vfs.size(n.id); } return t; };
  const service = (name) => (name ? services.named(name) || stop(`The registry entry for the ${name} service cannot be located.\nCheck that the name of the service is specified correctly.`) : stop(BAD));
  const change = (s, type) => {
    const was = services.startup(s.id), head = [`The registry entry for the ${s.key} service was found.`, `The service currently has start_type ${KINDS[was]}.`]; if (s.fixed && type !== was) return [...head, 'Windows cannot do without this service, so it stays as it is.'];
    if (was === type) return [...head, 'The service is set that way already.']; services.setStartup(s.id, type); return [...head, 'Please record this value.', '', `The new start_type for the service has been set to ${KINDS[type]}.`, '', 'The computer must now be restarted for the changes to take effect.', 'Type EXIT if you want to restart the computer now.'];
  };
  const cmds = {
    HELP: (a) => { if (!a.length) return ['The following commands are available. HELP and a name tells more.', '', ...HELP.map(([k, t]) => `${k.padEnd(12)}${t}`)]; const k = a[0].toUpperCase(), c = HELP.find(([n]) => n === (SAME[k] || k)) || stop(`There is no help for ${a[0]}.`); return [c[1], '', c[2]]; },
    ATTRIB: (a) => { const marks = a.filter((x) => /^[+-][rh]+$/i.test(x)), [p] = one(a.filter((x) => !marks.includes(x))); if (!marks.length) stop(BAD); vfs.setAttrs(need(p).id, Object.fromEntries(marks.flatMap((m) => [...m.slice(1).toLowerCase()].map((c) => [c === 'r' ? 'readOnly' : 'hidden', m[0] === '+'])))); return []; },
    BOOTCFG: (a) => { if (!/^\/list$/i.test(a[0] || '')) stop('Type BOOTCFG /LIST to see how Windows starts.'); const f = flags.get(); return ['Total entries in the boot list: 1', '', '[1] Microsoft Windows XP', `    OS Load Options: ${['/fastdetect', ...f].join(' ')}`, '    OS Location: C:\\']; },
    CD: (a) => { if (!a.length) return [vfs.path(cwd)]; const n = need(a.join(' ')); if (n.type !== 'folder' || vfs.isInside(n.id, TRASH)) stop(NOFILE); cwd = n.id; return []; },
    CHKDSK: () => { const t = tally(ROOT); return ['CHKDSK is checking the volume...', 'The volume appears to be in good condition.', '', `${t.bytes.toLocaleString('en-US').padStart(12)} bytes in ${t.files} files`, `${String(t.folders).padStart(12)} directories`]; },
    CLS: () => ({ clear: true }), EXIT: () => ({ exit: true }), SYSTEMROOT: () => { cwd = ROOT; return []; }, MAP: () => ['C: NTFS        \\Device\\Harddisk0\\Partition1', 'D:             \\Device\\CdRom0'],
    COPY: (a) => {
      const [p, q = '.'] = a.length === 1 ? one(a) : one(a, 2), src = need(p); if (src.type === 'folder') stop('This command copies one file, not a directory.'); const to = vfs.resolve(q, cwd), into = to?.type === 'folder' ? { parent: to, name: src.name } : vfs.resolveParent(q, cwd), old = vfs.childNamed(into.parent.id, into.name); if (old?.id === src.id) stop('The file cannot be copied onto itself.');
      const go = () => { if (old) vfs.update(old.id, src.content); else { const n = vfs.copy(src.id, into.parent.id); if (n.name !== into.name) vfs.rename(n.id, into.name); } return ['        1 file(s) copied.']; }; return old ? { ask: `Overwrite ${old.name}? (Yes/No/All): `, yes: () => attempt(go) } : go();
    },
    DELETE: (a) => { const n = need(one(a)[0]); if (n.type === 'folder') stop('That is a directory. Use RD.'); vfs.trash(n.id); return []; },
    DIR: (a) => {
      const p = a.join(' ') || '.'; let f = vfs.resolve(p, cwd), list; if (f?.type === 'folder') list = vfs.children(f.id); else { const at = vfs.resolveParent(p, cwd), re = wildcard(at.name === '*.*' ? '*' : at.name); f = at.parent; list = vfs.children(f.id).filter((n) => re.test(n.name.normalize('NFC').toLowerCase())); if (!list.length) stop(NOFILE); }
      const fixed = { month: '2-digit', day: '2-digit', year: '2-digit' }, bytes = list.reduce((t, n) => t + (n.type === 'folder' ? 0 : vfs.size(n.id)), 0);
      return [' The volume in drive C is Windows', '', ` Directory of ${vfs.path(f.id)}`, '', ...list.map((n) => `${dateText(n.modified, fixed)}  ${timeText(n.modified, { hour: '2-digit', minute: '2-digit' }).padStart(8)} ${n.type === 'folder' ? 'd' : '-'}${n.readOnly ? 'r' : '-'}${n.hidden ? 'h' : '-'}${n.system ? 's' : '-'} ${String(n.type === 'folder' ? 0 : vfs.size(n.id)).padStart(9)} ${n.name}`), `${String(list.length).padStart(9)} file(s) ${bytes.toLocaleString('en-US')} bytes`];
    },
    DISABLE: (a) => change(service(a.join(' ')), 'disabled'),
    ENABLE: (a) => { const type = { SERVICE_AUTO_START: 'auto', SERVICE_DEMAND_START: 'manual' }[(a.at(-1) || '').toUpperCase()]; return change(service((type ? a.slice(0, -1) : a).join(' ')), type || 'auto'); },
    FIXBOOT: () => ({ ask: 'The target partition is C:.\nAre you sure you want to write a new boot sector to the partition C:? ', yes: () => { flags.clear(); return ['The file system on the startup partition is NTFS.', '', 'FIXBOOT is writing a new boot sector.', '', 'The new boot sector was successfully written. Windows starts in the normal way.']; } }),
    LISTSVC: () => SERVICES.map((s) => `${s.key.padEnd(12)}${SHORT[services.startup(s.id)].padEnd(10)}${s.name}`),
    MD: (a) => { const p = one([a.join(' ')])[0] || stop(BAD), at = vfs.resolveParent(p, cwd); if (vfs.childNamed(at.parent.id, at.name)) stop('A directory or file with that name already exists.'); vfs.mkdir(at.parent.id, at.name); return []; },
    RD: (a) => { const n = need(one([a.join(' ')])[0]); if (n.type !== 'folder') stop('That is not a directory.'); if (vfs.isInside(cwd, n.id)) stop('You are in that directory. Leave it first.'); if (vfs.children(n.id).length) stop('The directory is not empty.'); vfs.trash(n.id); return []; },
    REN: (a) => { const [p, to] = one(a, 2); if (/[\\/]/.test(to)) stop(BAD); vfs.rename(need(p).id, to); return []; },
    TYPE: (a) => { const n = need(one([a.join(' ')])[0]); if (n.type === 'folder' || !isText(n.content || '')) stop('The file is not a text file.'); return (n.content || '').replace(/\n$/, '').split('\n'); },
  };
  return {
    prompt: () => `${vfs.path(cwd)}>`,
    run(line) {
      const [c = '', ...a] = words(line.trim().replace(/^cd(?=[.\\])/i, 'CD ')), k = c.toUpperCase(), name = SAME[k] || k; if (!c) return [];
      if (!Object.hasOwn(cmds, name)) return ['The command is not recognized. Type HELP for a list of supported commands.'];
      return attempt(() => (a[0] === '/?' ? cmds.HELP([name]) : cmds[name](a)));
    },
  };
}
const attempt = (fn) => { try { return fn(); } catch (err) { return err.message.split('\n'); } };
