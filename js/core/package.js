// Self-extracting packages, as IExpress makes them: a .zip with a note inside that
// says what to ask and what to run. And the .sed file that describes a package.
import { VfsError } from './vfs.js';
import { ZipError, pack, unpack, writeZip } from './zip.js';
import { asData, openZip, packNodes } from './zip-files.js';

const NOTE = '_package.json', str = (v, n = 500) => (typeof v === 'string' ? v.slice(0, n) : '');
export const FRESH = { run: true, title: '', prompt: '', license: '', files: [], launch: '', post: '', show: 'default', finish: '', target: '', quiet: false, reboot: false };
/** The settings a package carries, whatever was in the file. */
export const cleanNote = (o) => ({ run: o?.run === true, title: str(o?.title, 100).trim() || 'Setup', prompt: str(o?.prompt), license: str(o?.license, 50000), launch: str(o?.launch, 200), post: str(o?.post, 200), show: ['minimized', 'maximized'].includes(o?.show) ? o.show : 'default', finish: str(o?.finish), quiet: o?.quiet === true, reboot: o?.reboot === true });

/** Makes the content of the .exe. `told` hears how far it is, from 0 to 1. */
export async function buildPackage(vfs, plan, told = () => {}) {
  const nodes = plan.files.map((p) => { const n = vfs.resolve(p); if (n?.type !== 'file' || n.app) throw new VfsError('NOFILE', `The file ${p} cannot be found.`); return n; }), names = new Set(); if (!nodes.length) throw new VfsError('NOFILE', 'There are no files to put in the package.');
  for (const n of nodes) { const k = n.name.toLowerCase(); if (names.has(k)) throw new VfsError('EXISTS', `Two of the files are named ${n.name}. Each name can be in a package only once.`); if (k === NOTE) throw new VfsError('RESERVED', `A file cannot be named ${NOTE} here.`); names.add(k); }
  let license = ''; if (plan.license) { const l = vfs.resolve(plan.license); if (l?.type !== 'file') throw new VfsError('NOFILE', `The license file ${plan.license} cannot be found.`); license = l.content; }
  if (plan.run && !names.has(plan.launch.toLowerCase())) throw new VfsError('NOFILE', 'Choose which of the files to run.');
  const entries = []; for (const [i, n] of nodes.entries()) { try { entries.push(...(await packNodes(vfs, [n.id])).entries); } catch (e) { if (e instanceof ZipError) throw new ZipError('Those files are too large for one package here.'); throw e; } told((i + 1) / (nodes.length + 1)); }
  if (entries.reduce((s, e) => s + e.size, 0) > 4_000_000) throw new ZipError('Those files are too large for one package here.');
  entries.push(await pack(NOTE, new TextEncoder().encode(JSON.stringify(cleanNote({ ...plan, license }))))); told(1); return asData('application/x-iexpress', writeZip(entries));
}
/** Reads a .exe: { note, entries }. Anything that is not a package from here is refused in the words Windows has for it. */
export async function readPackage(node) {
  try { const all = openZip(node), at = all.find((e) => e.path === NOTE); if (!at) throw new ZipError(''); return { note: cleanNote(JSON.parse(new TextDecoder().decode(await unpack(at)))), entries: all.filter((e) => e !== at && !e.dir && !e.path.includes('/')) }; } catch { throw new VfsError('NOTEXE', `${node?.name || 'This'} is not a valid Win32 application.`); }
}

const KEYS = [['InstallPrompt', 'prompt'], ['DisplayLicense', 'license'], ['FinishMessage', 'finish'], ['TargetName', 'target'], ['FriendlyName', 'title'], ['AppLaunched', 'launch'], ['PostInstallCmd', 'post']], one = (v) => v.replace(/[\r\n]+/g, ' ').trim();
/** The Self Extraction Directive file, which looks like XP's. */
export const writeSed = (p) => ['[Version]', 'Class=IEXPRESS', 'SEDVersion=3', '[Options]', `PackagePurpose=${p.run ? 'InstallApp' : 'ExtractOnly'}`, `ShowInstallProgramWindow=${{ default: 0, minimized: 2, maximized: 3 }[p.show]}`, `HideExtractAnimation=${p.quiet ? 1 : 0}`, `RebootMode=${p.reboot ? 'A' : 'N'}`, ...KEYS.map(([k, f]) => `${k}=${one(p[f])}`), '[SourceFiles]', ...p.files.map((f, i) => `FILE${i}=${f}`), ''].join('\r\n');
export function readSed(text) {
  if (!/^\s*\[version\][^[]*class\s*=\s*iexpress/i.test(text)) throw new VfsError('NOTSED', 'This is not a valid Self Extraction Directive file.');
  const v = {}, files = []; let part = ''; for (const line of text.split(/\r?\n/)) { const s = /^\s*\[(.+)\]\s*$/.exec(line), m = /^\s*([^=;]+?)\s*=(.*)$/.exec(line); if (s) part = s[1].toLowerCase(); else if (m && part === 'options') v[m[1].toLowerCase()] = m[2].trim(); else if (m && part === 'sourcefiles' && /^file\d+$/i.test(m[1])) files.push(m[2].trim()); }
  return { ...FRESH, ...Object.fromEntries(KEYS.map(([k, f]) => [f, v[k.toLowerCase()] || ''])), run: v.packagepurpose?.toLowerCase() !== 'extractonly', show: { 2: 'minimized', 3: 'maximized' }[v.showinstallprogramwindow] || 'default', quiet: v.hideextractanimation === '1', reboot: v.rebootmode?.toUpperCase() === 'A', files: files.slice(0, 200) };
}
