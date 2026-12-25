// Pictures in the file system are either whole (a data: address) or one of the
// site's own pictures, written "asset:<bytes>:<path>" so the disk stays small.
const ASSET = /^asset:(\d+):(assets\/[\w./-]+)$/;
export const resolveAsset = (path) => globalThis.XP_ASSETS?.[path] || path; // filled in by the single-file preview
/** An address an <img> can show, or null when the file is not a picture. */
export function pictureSrc(content = '') {
  if (content.startsWith('data:image/')) return content;
  const m = ASSET.exec(content);
  return m ? resolveAsset(m[2]) : null;
}
export const isText = (content = '') => !content.startsWith('data:') && !ASSET.test(content);
export const assetSize = (content = '') => { const m = ASSET.exec(content); return m ? +m[1] : null; };
