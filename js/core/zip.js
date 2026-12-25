// Real .zip files, read and written by hand. No DOM. An entry is
// { path, dir, method, crc, packed, size, modified, raw }, and `raw` holds the
// bytes as they lie in the file, so changing one entry leaves the rest alone.
export const LIMITS = { bytes: 4_000_000, entries: 1000 };
export class ZipError extends Error { constructor(message) { super(message); this.name = 'ZipError'; } }
const DAMAGED = 'The Compressed (zipped) Folder is invalid or corrupted.';

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function crc32(bytes) { let c = 0xffffffff; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

const toDos = (ms) => { const d = new Date(ms), y = Math.min(2107, Math.max(1980, d.getFullYear())); return [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()]; };
const fromDos = (time, date) => new Date(1980 + (date >> 9), Math.max(0, ((date >> 5) & 15) - 1), Math.max(1, date & 31), time >> 11, (time >> 5) & 63, (time & 31) * 2).getTime();

/** Runs bytes through a stream, giving up once more than `limit` come out. */
async function through(stream, bytes, limit = Infinity) {
  const w = stream.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {});
  const r = stream.readable.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > limit) { r.cancel().catch(() => {}); throw new ZipError(DAMAGED); } parts.push(value); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Packs one file, or a folder when `bytes` is null. */
export async function pack(path, bytes, modified = Date.now()) {
  if (!bytes) return { path: path.replace(/\/*$/, '/'), dir: true, method: 0, crc: 0, packed: 0, size: 0, modified, raw: new Uint8Array() };
  let raw = bytes, method = 0;
  if (typeof CompressionStream === 'function' && bytes.length > 20) { try { const small = await through(new CompressionStream('deflate-raw'), bytes); if (small.length < bytes.length) { raw = small; method = 8; } } catch { /* an older browser: stored as it is */ } }
  return { path, dir: false, method, crc: crc32(bytes), packed: raw.length, size: bytes.length, modified, raw };
}

/** The bytes of an entry, checked against the size and sum the file gives. */
export async function unpack(e) {
  if (e.locked) throw new ZipError('This file is protected by a password, which is not supported here.');
  if (e.size > LIMITS.bytes) throw new ZipError(`"${e.path}" is too large to extract here.`);
  let out;
  if (e.method === 0) out = e.raw;
  else if (e.method === 8) {
    if (typeof DecompressionStream !== 'function') throw new ZipError('This browser cannot read compressed files.');
    try { out = await through(new DecompressionStream('deflate-raw'), e.raw, e.size); } catch { throw new ZipError(DAMAGED); }
  } else throw new ZipError('This file was compressed in a way that Windows cannot read.');
  if (out.length !== e.size || crc32(out) !== e.crc) throw new ZipError(DAMAGED);
  return out;
}

/** The whole .zip file. */
export function writeZip(entries) {
  const enc = new TextEncoder(), all = entries.map((e) => ({ ...e, name: enc.encode(e.path) }));
  const size = all.reduce((n, e) => n + 76 + e.name.length * 2 + e.raw.length, 22), out = new Uint8Array(size), v = new DataView(out.buffer); let at = 0;
  const w2 = (x) => { v.setUint16(at, x, true); at += 2; }, w4 = (x) => { v.setUint32(at, x, true); at += 4; }, bytes = (b) => { out.set(b, at); at += b.length; };
  const common = (e) => { const [t, d] = toDos(e.modified); w2(20); w2(0x800 | (e.locked ? 1 : 0)); w2(e.method); w2(t); w2(d); w4(e.crc); w4(e.raw.length); w4(e.size); w2(e.name.length); w2(0); };
  for (const e of all) { e.at = at; w4(0x04034b50); common(e); bytes(e.name); bytes(e.raw); }
  const start = at;
  for (const e of all) { w4(0x02014b50); w2(20); common(e); w2(0); w2(0); w2(0); w4(e.dir ? 16 : 0); w4(e.at); bytes(e.name); }
  const length = at - start; w4(0x06054b50); w2(0); w2(0); w2(all.length); w2(all.length); w4(length); w4(start); w2(0);
  return out;
}

/** A path that cannot leave the folder it is extracted to, or null. */
export function safePath(path) {
  const parts = path.replace(/\\/g, '/').split('/').filter((p) => p && p !== '.');
  return !parts.length || parts.includes('..') || /^[a-z]:$/i.test(parts[0]) ? null : parts.join('/');
}

export function readZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), u2 = (i) => v.getUint16(i, true), u4 = (i) => v.getUint32(i, true);
  try {
    let end = bytes.length - 22; const stop = Math.max(0, end - 65535);
    while (end >= stop && u4(end) !== 0x06054b50) end--;
    if (end < stop) throw new ZipError(DAMAGED);
    const count = u2(end + 10); let at = u4(end + 16);
    if (count > LIMITS.entries) throw new ZipError(`This Compressed Folder holds more than ${LIMITS.entries} items, which is too many to open here.`);
    const out = [], seen = new Set();
    for (let i = 0; i < count; i++) {
      if (u4(at) !== 0x02014b50) throw new ZipError(DAMAGED);
      const flags = u2(at + 8), nameAt = at + 46, name = bytes.subarray(nameAt, nameAt + u2(at + 28)), packed = u4(at + 20), head = u4(at + 42);
      const text = new TextDecoder(flags & 0x800 || !name.some((b) => b > 127) ? 'utf-8' : 'windows-1252').decode(name), path = safePath(text), dir = /[\\/]$/.test(text);
      if (u4(head) !== 0x04034b50) throw new ZipError(DAMAGED);
      const from = head + 30 + u2(head + 26) + u2(head + 28);
      if (from + packed > bytes.length) throw new ZipError(DAMAGED);
      if (path && !seen.has(path.toLowerCase())) { seen.add(path.toLowerCase()); out.push({ path: dir ? `${path}/` : path, dir, method: u2(at + 10), crc: u4(at + 16), packed, size: u4(at + 24), modified: fromDos(u2(at + 12), u2(at + 14)), locked: !!(flags & 1), raw: bytes.slice(from, from + packed) }); }
      at = nameAt + u2(at + 28) + u2(at + 30) + u2(at + 32);
    }
    return out;
  } catch (err) { if (err instanceof ZipError) throw err; throw new ZipError(DAMAGED); }
}

/** What a folder inside the zip shows: folders first, those only implied by a path included. `at` is '' or ends in a slash. */
export function listZip(entries, at = '') {
  const dirs = new Map(), files = [];
  for (const e of entries) {
    if (!e.path.startsWith(at) || e.path === at) continue;
    const rest = e.path.slice(at.length), cut = rest.indexOf('/');
    if (cut < 0) files.push({ name: rest, path: e.path, dir: false, entry: e });
    else { const name = rest.slice(0, cut), full = `${at}${name}/`, had = dirs.get(full); if (!had || e.path === full) dirs.set(full, { name, path: full, dir: true, entry: e.path === full ? e : null }); }
  }
  const by = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  return [...[...dirs.values()].sort(by), ...files.sort(by)];
}
/** Percent saved, the way XP's Ratio column gives it. */
export const ratio = (e) => (e.size ? Math.max(0, Math.round((1 - e.packed / e.size) * 100)) : 0);
