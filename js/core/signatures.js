// Checks this site's own files against the list of fingerprints that was made
// with them (js/core/catalog.js). A file that came down broken, or was changed
// since, does not match.
import { CATALOG } from './catalog.js';

const LONG = 16; // how much of the SHA-256 the list keeps
const hex = async (buffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, LONG);
/** In the single-file preview only the pictures are still files of their own. */
export const inOneFile = () => !!globalThis.XP_ASSETS;
export const systemFiles = () => { const only = globalThis.XP_ASSETS; return Object.entries(CATALOG).filter(([p]) => !only || Object.hasOwn(only, p)).map(([path, hash]) => ({ path, hash })); };

/** 'signed', 'unsigned', or 'unscanned' when the file cannot be read. fresh skips what the browser kept. */
export async function verify({ path, hash }, { fresh = false, get = fetch } = {}) {
  try {
    if (!globalThis.crypto?.subtle) return { path, state: 'unscanned' };
    const r = await get(globalThis.XP_ASSETS?.[path] || path, fresh ? { cache: 'reload' } : {}); if (!r.ok) return { path, state: 'unscanned' };
    const data = await r.arrayBuffer(); return { path, state: (await hex(data)) === hash ? 'signed' : 'unsigned', size: data.byteLength, modified: Date.parse(r.headers.get('last-modified')) || null };
  } catch { return { path, state: 'unscanned' }; }
}
/** Checks files a few at a time. step(result, done, total) is told of each; stopped() ends it early. */
export async function scan(files, { step = () => {}, stopped = () => false, fresh, get } = {}) {
  const out = []; let next = 0; const work = async () => { while (next < files.length && !stopped()) { const r = await verify(files[next++], { fresh, get }); if (stopped()) return; out.push(r); step(r, out.length, files.length); } };
  await Promise.all(Array.from({ length: 6 }, work)); return out.sort((a, b) => a.path.localeCompare(b.path));
}
