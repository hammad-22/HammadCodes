// What kind of folder a folder is (Properties, Customize): it decides how the
// folder first shows its files and which tasks it offers. Also the picture a
// person put on it. A folder keeps both as look: { kind, all, picture }.
import { pictureSrc } from './pictures.js';
import { TRASH } from './vfs.js';

/** [id, what the list says, the tasks it has, the view it starts in] */
export const KINDS = [
  ['documents', 'Documents (for any file type)', '', ''],
  ['pictures', 'Pictures (best for many files)', 'pictures', 'thumbnails'],
  ['album', 'Photo Album (best for fewer files)', 'pictures', 'filmstrip'],
  ['music', 'Music (best for audio files and playlists)', 'music', 'list'],
  ['artist', 'Music Artist (best for works by one artist)', 'music', 'thumbnails'],
  ['cd', 'Music Album (best for tracks from one album)', 'music', 'tiles'],
];
const known = (k) => KINDS.find(([id]) => id === k);
/** Only what makes sense, or null when nothing is left. */
export function cleanLook(look) {
  const out = {}; if (known(look?.kind)) { out.kind = look.kind; if (look.all) out.all = true; }
  if (typeof look?.picture === 'string' && look.picture) out.picture = look.picture;
  return Object.keys(out).length ? out : null;
}
/**
 * { id, tasks, view, chosen } of a folder. The folder's own choice comes first,
 * then the nearest folder above that chose for its subfolders too, or that is
 * My Pictures or My Music. `chosen` is false for those last two.
 */
export function folderKind(vfs, id) {
  for (let n = vfs.has(id) ? vfs.get(id) : null, own = true; n; n = n.parent && vfs.has(n.parent) ? vfs.get(n.parent) : null, own = false) {
    const k = known(n.look?.kind); if (k && (own || n.look.all)) return { id: k[0], tasks: k[2], view: k[3], chosen: true };
    if (n.id === 'pictures' || n.id === 'music') return { id: n.id, tasks: n.id, view: '', chosen: false };
  }
  return { id: 'documents', tasks: '', view: '', chosen: false };
}
/** The picture on a folder, or null when there is none or it was deleted. */
export function folderPicture(vfs, look) {
  const n = look?.picture && vfs.has(look.picture) ? vfs.get(look.picture) : null;
  return n?.type === 'file' && pictureSrc(n.content) && !vfs.isInside(n.id, TRASH) ? n : null;
}
/** What the thumbnail of a folder shows: its own picture, or up to four from inside. */
export function peek(vfs, n, look = n.look, shown = () => true) {
  const own = folderPicture(vfs, look); if (own) return [own];
  return vfs.children(n.id).filter((k) => k.type === 'file' && shown(k) && pictureSrc(k.content)).slice(0, 4);
}
/** Folders below that chose a kind of their own give it up for the one above. */
export function clearBelow(vfs, id) {
  const gone = []; for (const k of vfs.children(id)) if (k.type === 'folder') { if (k.look?.kind && !k.system) { vfs.setAttrs(k.id, { look: cleanLook({ picture: k.look.picture }) }); } gone.push(k.id, ...clearBelow(vfs, k.id)); }
  return gone;
}
