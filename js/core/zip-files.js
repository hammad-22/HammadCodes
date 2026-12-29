// Between this disk's files, whose content is text, and the bytes in a .zip.
import { resolveAsset, assetSize } from './pictures.js';
import { assetBytes } from './util.js';
import { TRASH, ROOT, VfsError, checkName, extOf, splitName } from './vfs.js';
import { fromBase64, toBase64 } from './wav.js';
import { LIMITS, ZipError, pack, readZip, unpack, writeZip } from './zip.js';

const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', m4a: 'audio/mp4', flac: 'audio/flac', zip: 'application/zip' };
export const asData = (type, bytes) => `data:${type};base64,${toBase64(bytes)}`;

export async function bytesOf(content) {
  if (assetSize(content) !== null) return new Uint8Array(await assetBytes(resolveAsset(content.split(':').slice(2).join(':'))));
  const m = /^data:([^,]*),/.exec(content.slice(0, 200));
  if (!m) return new TextEncoder().encode(content);
  const rest = content.slice(m[0].length);
  return /;base64$/i.test(m[1]) ? fromBase64(rest) : new TextEncoder().encode(decodeURIComponent(rest));
}
/** Text stays text; anything else is kept whole as data. */
export function contentOf(name, bytes) {
  const type = MIME[extOf(name)];
  if (!type) { try { const t = new TextDecoder('utf-8', { fatal: true }).decode(bytes); if (!t.includes('\0') && !/^(data|asset):/.test(t)) return t; } catch { /* not text */ } }
  return asData(type || 'application/octet-stream', bytes);
}
export const zipContent = (entries) => asData('application/zip', writeZip(entries));
export function openZip(node) {
  if (!node || node.type !== 'file') throw new ZipError('The Compressed (zipped) Folder cannot be found.');
  const m = /^data:[^,]*;base64,/.exec(node.content.slice(0, 200)); let bytes;
  try { bytes = m ? fromBase64(node.content.slice(m[0].length)) : new TextEncoder().encode(node.content); } catch { bytes = new Uint8Array(); }
  return readZip(bytes);
}

/** Packs files and folders. Shortcuts are left out: they mean nothing on another computer. */
export async function packNodes(vfs, ids, at = '') {
  const out = []; let left = 0, total = 0;
  const walk = async (n, dir) => {
    if (n.app) { left++; return; }
    if (n.type === 'folder') { out.push(await pack(`${dir}${n.name}`, null, n.modified)); for (const k of vfs.children(n.id)) await walk(k, `${dir}${n.name}/`); return; }
    total += vfs.size(n.id); if (total > LIMITS.bytes) throw new ZipError('Those files are too large for a Compressed (zipped) Folder here.');
    out.push(await pack(`${dir}${n.name}`, await bytesOf(n.content), n.modified));
    if (out.length > LIMITS.entries) throw new ZipError('There are too many files for one Compressed (zipped) Folder here.');
  };
  for (const id of ids) { const n = vfs.get(id); if (n) await walk(n, at); }
  return { entries: out, left };
}

/** A name this disk accepts, as close to the given one as it can be. */
export function cleanName(raw) {
  const plain = raw.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').slice(0, 190);
  for (const n of [raw, plain]) { try { return checkName(n); } catch { /* try the next */ } }
  return checkName(`${plain}_`); // empty, or a reserved name such as CON
}
/** Finds or makes the folder at a path such as C:\Hammad\Desktop\Pictures. */
export function makePath(vfs, path) {
  const m = /^c:(?:\\|$)(.*)$/i.exec(path.trim().replace(/\//g, '\\')); if (!m) throw new VfsError('NOPATH', 'Type a full path that begins with C:\\');
  let at = ROOT;
  for (const part of m[1].split('\\').filter(Boolean)) { const next = vfs.childNamed(at, part); if (next && next.type !== 'folder') throw new VfsError('NOTDIR', `"${next.name}" is a file, not a folder.`); at = (next || vfs.mkdir(at, part)).id; }
  return at;
}
/** Unpacks entries into a folder. `base` is the part of each path to leave off. Everything is read before anything is written. */
export async function extractTo(vfs, entries, folder, { base = '', replace = () => true, fresh = false } = {}) {
  if (vfs.isInside(folder, TRASH)) throw new VfsError('TRASH', 'You cannot extract files into the Recycle Bin.');
  if (entries.reduce((n, e) => n + e.size, 0) > LIMITS.bytes) throw new ZipError('These files are too large to extract here.');
  const ready = []; for (const e of entries) ready.push([e, e.dir ? null : await unpack(e)]);
  const made = new Set(); let files = 0;
  for (const [e, bytes] of ready) {
    const parts = e.path.slice(base.length).split('/').filter(Boolean).map(cleanName), name = e.dir ? null : parts.pop(); let at = folder;
    for (const p of parts) { const next = vfs.childNamed(at, p); if (next && next.type !== 'folder') throw new VfsError('NOTDIR', `"${next.name}" is a file, not a folder.`); const id = (next || vfs.mkdir(at, p)).id; if (at === folder) made.add(id); at = id; }
    if (!name) continue;
    const old = vfs.childNamed(at, name); if (old && !fresh && !(await replace(old))) continue;
    const n = old && (fresh || old.type === 'folder') ? vfs.create(at, { name, content: contentOf(name, bytes) }, { unique: true }) : vfs.write(at, name, contentOf(name, bytes));
    if (at === folder) made.add(n.id); files++;
  }
  return { ids: [...made], files };
}
export const zipName = (vfs, ids) => `${(() => { const n = vfs.get(ids[0]); return n.type === 'folder' ? n.name : splitName(n.name)[0]; })().slice(0, 190)}.zip`;
