// Pictures in the file system are either whole (a data: address) or one of the
// site's own pictures, written "asset:<bytes>:<path>" so the disk stays small.
const ASSET = /^asset:(\d+):(assets\/[\w./-]+)$/;
export const resolveAsset = (path) => globalThis.XP_ASSETS?.[path] || path; // filled in by the single-file preview
/** Whether this copy came with Hammad's own XP background. It is only in local copies, never in the public repository (see local/ in tools/bundle.mjs). */
export const BLISS = !!globalThis.XP_ASSETS?.['local/bliss-1920.webp'], HILL = BLISS ? 'bliss' : 'meadow';
/** An address an <img> can show, or null when the file is not a picture. */
export function pictureSrc(content = '') {
  if (content.startsWith('data:image/')) return content;
  const m = ASSET.exec(content);
  return m ? resolveAsset(m[2]) : null;
}
export const isText = (content = '') => !content.startsWith('data:') && !ASSET.test(content);
export const assetSize = (content = '') => { const m = ASSET.exec(content); return m ? +m[1] : null; };
