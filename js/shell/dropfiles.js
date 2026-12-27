// Files dragged in from the visitor's own computer land on the desktop, in an
// open folder, or in a .zip. They are read here and kept in this browser only.
import { TRASH, ROOT } from '../core/vfs.js';
import { cleanName, contentOf } from '../core/zip-files.js';
import { h, loadImage } from '../core/util.js';

const EACH = 2_000_000, ALL = 3_000_000, COUNT = 200, SIDE = 1600;

/** A photo that is too big to keep is made smaller, as a JPEG. */
export async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url), k = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight)), c = h('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) }), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((done) => c.toBlob(done, 'image/jpeg', 0.85));
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}

/** Everything dropped, folders walked, as [path parts, File]. */
async function gather(data) {
  const out = [], entries = [...data.items].filter((i) => i.kind === 'file').map((i) => i.webkitGetAsEntry?.() || i.getAsFile());
  const walk = async (e, dir) => {
    if (!e || out.length >= COUNT) return;
    if (e instanceof File) { out.push([[...dir, e.name], e]); return; }
    if (e.isFile) { const f = await new Promise((ok, no) => e.file(ok, no)).catch(() => null); if (f) out.push([[...dir, e.name], f]); return; }
    out.push([[...dir, e.name], null]); const reader = e.createReader();
    for (;;) { const some = await new Promise((ok, no) => reader.readEntries(ok, no)).catch(() => []); if (!some.length) return; for (const k of some) await walk(k, [...dir, e.name]); }
  };
  for (const e of entries) await walk(e, []);
  return out;
}

export function installFileDrop(os) {
  const { vfs, files, dialogs } = os; let mark = null;
  const show = (el) => { if (el === mark) return; mark?.classList.remove('drop-target'); mark = el; mark?.classList.add('drop-target'); };
  const holds = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  const spot = (e) => { if (os.shell.state !== 'desktop' || e.target.closest?.('.window-shade')) return null; const el = e.target.closest?.('[data-drop]'); return el && vfs.has(el.dataset.drop) && !vfs.isInside(el.dataset.drop, TRASH) ? el : null; };
  addEventListener('dragover', (e) => { if (!holds(e)) return; const el = spot(e); show(el); if (el) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) show(null); });
  addEventListener('drop', async (e) => {
    const el = holds(e) && spot(e); show(null); if (!el) return;
    e.preventDefault();
    const into = el.dataset.drop, zip = vfs.get(into).type === 'file', list = await gather(e.dataTransfer), left = [], made = []; let total = 0, smaller = 0;
    if (!list.length) return;
    // A .zip takes files through a folder that is gone again afterwards.
    const home = zip ? vfs.mkdir(ROOT, 'Temp', { unique: true }).id : into, tops = new Map();
    try {
      for (const [path, file] of list) {
        let at = home, name = cleanName(path.at(-1)), blob = file;
        for (const p of path.slice(0, -1)) at = tops.get(`${at}/${p}`) || at;
        if (!file) { const f = vfs.mkdir(at, name, { unique: true }); tops.set(`${at}/${path.at(-1)}`, f.id); if (at === home) made.push(f.id); continue; }
        if (blob.size > 700_000 && /^image\/(jpeg|png|webp|bmp)$/.test(blob.type)) { const less = await shrink(blob); if (less && less.size < blob.size) { blob = less; name = `${name.replace(/\.\w+$/, '')}.jpg`; smaller++; } }
        if (blob.size > EACH || total + blob.size > ALL) { left.push(path.at(-1)); continue; }
        total += blob.size;
        const n = vfs.create(at, { name, content: contentOf(name, new Uint8Array(await blob.arrayBuffer())) }, { unique: true }); if (at === home) made.push(n.id);
      }
      if (zip && made.length) await files.addToZip(made, into);
    } catch (err) { if (err.name !== 'VfsError') throw err; await dialogs.error(err.message, 'Copy'); } finally { if (zip) vfs.remove(home); }
    if (made.length) os.announce(`${made.length} item${made.length === 1 ? '' : 's'} copied from your computer.`);
    if (smaller) os.notify({ title: 'Pictures made smaller', icon: 'image', text: `${smaller === 1 ? 'One picture was' : `${smaller} pictures were`} too large to keep in this browser, so a smaller copy was made.` });
    if (left.length) await dialogs.error(`There is not enough room in this browser for:\n\n${left.slice(0, 8).join('\n')}${left.length > 8 ? `\nand ${left.length - 8} more` : ''}\n\nFiles can be up to 2 MB, and 3 MB at a time.`, 'Copy');
  });
}
