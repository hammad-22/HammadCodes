// Playlists as .m3u files: a list of paths on this disk, one a line, with the
// length and title of each above it.
const HEAD = '#EXTM3U';
export const MAX_SONGS = 200;

/** songs: [{ path, title, length }], with the length in seconds. */
export const toM3u = (songs) => `${[HEAD, ...songs.slice(0, MAX_SONGS).flatMap((s) => [`#EXTINF:${Math.round(s.length) || -1},${String(s.title).replace(/[\r\n]+/g, ' ')}`, s.path])].join('\n')}\n`;

/** Reads any .m3u, with or without the extra lines. Songs that are web addresses are left to the caller. */
export function fromM3u(text) {
  const out = []; let info = null;
  for (const raw of String(text).replace(/^\ufeff/, '').split(/\r\n?|\n/)) {
    const line = raw.trim(), m = /^#EXTINF:\s*(-?[\d.]+)[^,]*,(.*)$/i.exec(line);
    if (m) info = { length: Math.max(0, Number(m[1]) || 0), title: m[2].trim() };
    else if (line && !line.startsWith('#')) { out.push({ path: line, title: info?.title || line.split(/[\\/]/).pop().replace(/\.[^.]+$/, ''), length: info?.length || 0 }); info = null; if (out.length === MAX_SONGS) break; }
  }
  return out;
}
