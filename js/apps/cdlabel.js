// CD Label Maker: a front cover, a back card and a disc label for a music CD,
// to print and cut out. The drawing is in js/core/cd-label.js.
import { register, launch } from '../core/registry.js';
import { h, formatTime, loadImage, pickFiles, readAsDataURL } from '../core/util.js';
import { settings } from '../core/settings.js';
import { pictureSrc } from '../core/pictures.js';
import { PAPERS } from '../core/paper.js';
import { fromM3u } from '../core/playlist.js';
import { track } from '../core/tracks.js';
import { TRACKS } from '../core/vfs-seed.js';
import { TRASH } from '../core/vfs.js';
import { DESIGNS, drawLabel, isLabel, KINDS, MAX_TRACKS, PALETTES } from '../core/cd-label.js';

const NAME = 'CD Label Maker', FILTERS = [{ label: 'CD Labels (*.cdl)', exts: ['cdl'] }], IMAGES = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'];
const withTime = (t, length) => `${t}${length ? ` (${formatTime(length)})` : ''}`.slice(0, 90);
const START = () => ({ title: 'My Mix', artist: '', tracks: TRACKS.map((t) => withTime(t.title, track(t.id).duration)), design: 'sunburst', colors: 'sunset', font: 'Tahoma', picture: '' });

register({
  id: 'cdlabel', name: NAME, icon: 'cdlabel', category: 'Accessories', width: 680, height: 500, minWidth: 300, minHeight: 360, exts: ['cdl'], keywords: 'plus digital media jewel case cover print disc music playlist',
  open(win, args, os) {
    const { vfs, dialogs } = os; let d = START(), kind = 'front', fileId = null, name = 'Untitled', saved = JSON.stringify(d), n = 0;
    const field = (label, props) => { const el = h('input', { type: 'text', class: 'field', id: `cd-${label}-${win.id}`, maxLength: 80, autocomplete: 'off', ...props }); return [h('label', { for: el.id }, `${label}:`), el]; };
    const pick = (label, list, k) => { const el = h('select', { class: 'field', id: `cd-${k}-${win.id}`, onchange: () => set({ [k]: el.value }) }, list.map(([v, t]) => h('option', { value: v }, t))); return [h('label', { for: el.id }, `${label}:`), el]; };
    const title = field('Title', { 'data-autofocus': '', oninput: () => set({ title: title[1].value }) }), artist = field('Artist', { oninput: () => set({ artist: artist[1].value }) });
    const songs = h('textarea', { class: 'field', id: `cd-t-${win.id}`, rows: 7, spellcheck: false, wrap: 'off', oninput: () => { const l = songs.value.split('\n').map((t) => t.trim().slice(0, 90)).filter(Boolean); note.textContent = l.length > MAX_TRACKS ? `Only the first ${MAX_TRACKS} tracks fit.` : ''; set({ tracks: l.slice(0, MAX_TRACKS) }); } }), note = h('small', { role: 'status' });
    const design = pick('Design', Object.entries(DESIGNS), 'design'), colors = pick('Colors', Object.keys(PALETTES).map((k) => [k, k[0].toUpperCase() + k.slice(1)]), 'colors'), font = pick('Font', ['Tahoma', 'Georgia', 'Impact', 'Courier New'].map((f) => [f, f]), 'font');
    const view = h('div', { class: 'cd-view' }), kinds = h('div', { class: 'cd-kinds', role: 'radiogroup', 'aria-label': 'Label' }, Object.entries(KINDS).map(([k, v]) => { const r = h('input', { type: 'radio', name: `cd-k-${win.id}`, value: k, checked: k === kind, onchange: () => { kind = k; draw(); } }); return h('label', null, r, ` ${v.name}`); }));
    const dirty = () => JSON.stringify(d) !== saved, heading = () => win.setTitle(`${name.replace(/\.cdl$/i, '')}${dirty() ? '*' : ''} - ${NAME}`);
    const art = (k, id = `cd${win.id}${k}`) => { const box = document.createElement('div'); box.innerHTML = drawLabel(k, d, id); return box.firstChild; }; // the text in it is escaped by drawLabel
    function draw() { view.replaceChildren(art(kind)); heading(); }
    function set(part) { d = { ...d, ...part }; if (part.design === 'picture' && !d.picture) choosePicture(); draw(); }
    function show(next) { d = next; title[1].value = d.title; artist[1].value = d.artist; songs.value = d.tracks.join('\n'); design[1].value = d.design; colors[1].value = d.colors; font[1].value = d.font; note.textContent = ''; draw(); }

    async function usePicture(src) {
      try { const img = await loadImage(src), k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), c = h('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); if (!win.closed) show({ ...d, design: 'picture', picture: c.toDataURL('image/jpeg', 0.84) }); } catch (err) { dialogs.error(err.message, NAME, win); }
    }
    async function choosePicture() { const r = await dialogs.file({ mode: 'open', title: 'Choose a Picture', owner: win, folder: 'pictures', filters: [{ label: 'Pictures', exts: IMAGES }] }); if (win.closed) return; const src = r && pictureSrc(r.node.content); if (src) await usePicture(src); else if (!d.picture && d.design === 'picture') show({ ...d, design: 'sunburst' }); }
    const fromComputer = async () => { const [f] = await pickFiles('image/*'); if (f && !win.closed) await usePicture(await readAsDataURL(f)); };
    async function fromPlaylist() {
      const r = await dialogs.file({ mode: 'open', title: 'Choose a Playlist', owner: win, folder: 'music', filters: [{ label: 'Playlists (*.m3u)', exts: ['m3u'] }] }); if (!r || win.closed) return;
      const l = fromM3u(r.node.content); if (!l.length) { dialogs.error(`"${r.node.name}" has no songs in it.`, NAME, win); return; } show({ ...d, title: r.node.name.replace(/\.m3u$/i, '').slice(0, 80), tracks: l.slice(0, MAX_TRACKS).map((s) => withTime(s.title, s.length)) }); if (l.length > MAX_TRACKS) note.textContent = `Only the first ${MAX_TRACKS} tracks fit.`;
    }

    async function save(as = false) {
      try {
        let to = !as && fileId && vfs.get(fileId); const body = JSON.stringify(d);
        if (to && !vfs.isInside(to.id, TRASH)) vfs.update(to.id, body); else { const r = await dialogs.file({ mode: 'save', owner: win, name: fileId ? name.replace(/\.cdl$/i, '') : d.title.replace(/[\\/:*?"<>|]/g, ' ').trim() || name, filters: FILTERS, defaultExt: 'cdl' }); if (!r || win.closed) return false; to = vfs.write(r.parent, r.name, body); }
        fileId = to.id; name = to.name; saved = body; heading(); return true;
      } catch (err) { dialogs.error(err.message, NAME, win); return false; }
    }
    async function settle() { if (!dirty()) return true; const a = await dialogs.saveChanges({ name, title: NAME, owner: win }); return a === 'cancel' ? false : a === 'save' ? save() : true; }
    function load(node) { let next = null; try { next = JSON.parse(node.content); } catch { /* said below */ } if (!isLabel(next)) { dialogs.error(`"${node.name}" is not a CD label, or it is damaged.`, NAME, win); return; } fileId = node.id; name = node.name; saved = JSON.stringify(next); show(next); }
    const open = async () => { if (!(await settle())) return; const r = await dialogs.file({ mode: 'open', owner: win, filters: FILTERS }); if (r && !win.closed) load(r.node); };
    const fresh = async () => { if (!(await settle())) return; fileId = null; name = 'Untitled'; d = START(); saved = JSON.stringify(d); show(d); title[1].focus(); };
    async function print() {
      const which = await dialogs.modal({ title: 'Print Labels', owner: win, width: 330, build(w, done) { const boxes = Object.entries(KINDS).map(([k, v]) => [k, h('input', { type: 'checkbox', checked: true, onchange: () => { ok.disabled = !boxes.some((b) => b[1].checked); } }), v.name]), ok = h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(boxes.filter((b) => b[1].checked).map((b) => b[0])) }, 'Print'); w.body.append(h('div', { class: 'tool-pad' }, h('p', null, 'Each label comes out in its real size. Print at 100 percent, then cut along the edge.'), boxes.map(([, b, t]) => h('label', { class: 'check-row' }, b, ` ${t}`))), h('div', { class: 'button-row' }, ok, h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel'))); } });
      if (which?.length) os.print(h('article', { class: 'photo-print cd-print' }, which.map((k) => h('section', { class: 'photo-sheet' }, art(k, `p${n++}${k}`)))), d.title || NAME, 'web', { paper: Object.hasOwn(PAPERS, settings.get('pageSetup').paper) ? settings.get('pageSetup').paper : 'letter', landscape: false, left: 0.6, right: 0.6, top: 0.6, bottom: 0.6, header: '', footer: '' });
    }
    async function picture() {
      const url = URL.createObjectURL(new Blob([drawLabel(kind, d, 'x')], { type: 'image/svg+xml' }));
      try { const img = await loadImage(url), { w, h: tall } = KINDS[kind], c = h('canvas', { width: w * 2, height: tall * 2 }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); const made = vfs.create('pictures', { name: `${`${d.title || 'CD'} ${KINDS[kind].name.toLowerCase()}`.replace(/[\\/:*?"<>|]/g, ' ')}.jpg`, content: c.toDataURL('image/jpeg', 0.9) }, { unique: true }); os.notify({ title: 'Picture saved', icon: 'image', text: `"${made.name}" is in My Pictures. Click here to open it.`, action: () => os.files.open(made) }); } catch (err) { dialogs.error(err.message, NAME, win); } finally { URL.revokeObjectURL(url); }
    }
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New', shortcut: 'Ctrl+Alt+N', action: fresh }, { label: '&Open...', shortcut: 'Ctrl+O', action: open }, { label: '&Save', shortcut: 'Ctrl+S', action: () => save() }, { label: 'Save &As...', action: () => save(true) }, { sep: true }, { label: 'Save &Picture of This Label', icon: 'image', action: picture }, { label: '&Print...', icon: 'print', shortcut: 'Ctrl+P', action: print }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Insert', items: [{ label: 'Tracks From &Playlist...', icon: 'media', action: fromPlaylist }, { sep: true }, { label: 'Picture From My P&ictures...', icon: 'pictures', action: choosePicture }, { label: 'Picture From This &Computer...', action: fromComputer }] },
      { label: '&View', items: Object.entries(KINDS).map(([k, v]) => ({ label: `&${v.name}`, radio: kind === k, action: () => { kind = k; kinds.querySelector(`[value="${k}"]`).checked = true; draw(); } })) },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'sound' }) }] },
    ]);
    win.body.append(h('div', { class: 'cd-maker' }, h('div', { class: 'cd-form scroll' }, ...title, ...artist, h('label', { for: songs.id }, 'Tracks, one on each line:'), songs, note, ...design, ...colors, ...font), h('div', { class: 'cd-side' }, kinds, view, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: print }, 'Print...')))));
    win.keys({ 'Mod+S': () => save(), 'Mod+O': open, 'Mod+P': print, 'Mod+Alt+N': fresh });
    win.beforeClose = settle; win.on('args', async (a) => { const f = a.file && vfs.get(a.file); if (f && await settle()) load(f); });
    show(d); const f = args.file && vfs.get(args.file); if (f) load(f);
  },
});
