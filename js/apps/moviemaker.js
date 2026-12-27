// Windows Movie Maker: pictures, titles, effects, transitions and music on a
// storyboard, saved as a project here or as a real video on the visitor's computer.
import { register, launch } from '../core/registry.js';
import { h, formatTime, download, pickFiles, readAsDataURL, loadImage } from '../core/util.js';
import { glyph } from '../core/glyphs.js';
import { icon } from '../core/icons.js';
import { pictureSrc } from '../core/pictures.js';
import { TRASH } from '../core/vfs.js';
import { track, playTrack } from '../core/tracks.js';
import { TRACKS } from '../core/vfs-seed.js';
import { channel } from '../core/sound.js';
import { blank, parseMovie, timing, paintMovie, EFFECTS, TRANSITIONS, MAX_CLIPS } from '../core/movie.js';

const NAME = 'Windows Movie Maker', FILTERS = [{ label: 'Movie Maker Projects (*.mswmm)', exts: ['mswmm'] }];
const W = 960, H = 540, copy = (p) => JSON.parse(JSON.stringify(p)), nameOf = (list, id) => list.find(([k]) => k === id)[1];
/** A picture small enough to keep in this browser. */
async function shrink(file) {
  const img = await loadImage(await readAsDataURL(file)), k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82);
}

register({
  id: 'moviemaker', name: NAME, icon: 'moviemaker', category: 'Accessories', width: 780, height: 580, minWidth: 310, minHeight: 420, exts: ['mswmm'], keywords: 'video film slideshow pictures titles effects transitions music',
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope, images = new Map(), undo = [], redo = [];
    let p = blank(), saved = JSON.stringify(p), fileId = null, name = 'Untitled', shelf = 'pictures', picked = null, sel = -1, pos = 0, run = null, dragging = null, saving = false, line = false, zoom = 20, held = null, bars = { pane: true, status: true };
    const canvas = h('canvas', { width: 640, height: 360, role: 'img', 'aria-label': 'Movie preview' }), x = canvas.getContext('2d'), seek = h('input', { type: 'range', min: 0, max: 0, step: 0.05, value: 0, 'aria-label': 'Position' }), time = h('span', { class: 'mm-time' }), sign = (n, label, fn, cls = '') => h('button', { type: 'button', class: `mm-btn ${cls}`, 'aria-label': label, title: label, onclick: fn }, glyph(n)), playBtn = sign('play', 'Play', () => (run ? stop() : playMovie()), 'big');
    const FRAME = 1 / 15, seekTo = (t) => { stop(); pos = Math.max(0, Math.min(total(), t)); paint(); }, starts = () => timing(p).parts.map((q) => q.start);
    const rewind = () => seekTo(0), hop = (d) => { const all = starts(); seekTo(d < 0 ? all.findLast((t) => t < pos - 0.05) ?? 0 : all.find((t) => t > pos + 0.05) ?? total()); }, nudge = (d) => seekTo(pos + d * FRAME);
    const wide = () => { if (!p.clips.length || saving) return; if (document.fullscreenElement === canvas) document.exitFullscreen(); else canvas.requestFullscreen?.().catch(() => say('This browser does not allow full screen here.')); };
    const turns = [sign('stop', 'Stop', rewind), sign('prev', 'Previous clip', () => hop(-1)), sign('frame-back', 'Previous frame', () => nudge(-1)), playBtn, sign('frame-next', 'Next frame', () => nudge(1)), sign('next', 'Next clip', () => hop(1))], splitBtn = sign('split', 'Split the clip here', () => split()), shotBtn = sign('camera', 'Take a picture of this frame', () => still()), wideBtn = sign('full', 'Full Screen', wide);
    const pane = h('nav', { class: 'task-pane', 'aria-label': 'Movie Tasks' }), list = h('div', { class: 'mm-list', role: 'listbox', tabIndex: 0, 'data-autofocus': '' }), addBtn = h('button', { type: 'button', class: 'btn small', onclick: () => use() }), shelfName = h('b');
    const board = h('div', { class: 'mm-board', role: 'listbox', 'aria-label': 'Storyboard', 'aria-orientation': 'horizontal', tabIndex: 0 }), secs = h('input', { class: 'field', type: 'number', min: 2, max: 30, step: 1, id: `mm-s-${win.id}` }), music = h('select', { class: 'field', id: `mm-m-${win.id}` }, h('option', { value: '' }, 'No music'), TRACKS.map((t) => h('option', { value: t.id }, t.title))), status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span'));
    const LABEL = 84, head = h('div', { class: 'mm-head', 'aria-hidden': 'true' }), boardName = h('b'), flip = h('button', { type: 'button', class: 'btn small', onclick: () => setLine(!line) });
    const dirty = () => JSON.stringify(p) !== saved, total = () => timing(p).duration, say = (t) => { status.firstChild.textContent = t; };
    const title = () => { const t = `${dirty() ? '*' : ''}${name.replace(/\.mswmm$/i, '')} - ${NAME}`; if (win.title !== t) win.setTitle(t); };
    const pictures = () => vfs.search('*', { from: 'pictures' }).filter((n) => n.type === 'file' && pictureSrc(n.content));
    win.unsaved = dirty;

    // ---- Preview ----
    function fetchImages() { for (const c of p.clips) if (c.kind === 'picture' && !images.has(c.file)) { const n = vfs.get(c.file), src = n && pictureSrc(n.content); images.set(c.file, null); if (src) loadImage(src).then((i) => { images.set(c.file, i); if (!win.closed) paint(); }, () => {}); } }
    function paint() {
      const d = total(); pos = Math.min(pos, d); seek.max = d; seek.value = pos; const none = !p.clips.length || saving; seek.disabled = none; for (const b of [...turns, shotBtn, wideBtn]) b.disabled = none; splitBtn.disabled = none || !canSplit(); time.textContent = `${formatTime(pos)} / ${formatTime(d)}`; seek.setAttribute('aria-valuetext', formatTime(pos)); if (playBtn.title !== (run ? 'Pause' : 'Play')) { playBtn.title = run ? 'Pause' : 'Play'; playBtn.setAttribute('aria-label', playBtn.title); playBtn.replaceChildren(glyph(run ? 'pause' : 'play')); } head.style.left = `${LABEL + pos * zoom}px`;
      if (p.clips.length) paintMovie(x, canvas.width, canvas.height, p, images, pos); else { x.fillStyle = '#000'; x.fillRect(0, 0, canvas.width, canvas.height); }
    }
    function sound(scope, from, out) { const tr = p.music && track(p.music), ch = tr && from < tr.duration && channel(scope, 1, 'music'); if (!ch) return null; if (out) { ch.node.disconnect(); ch.node.connect(out(ch.ctx)); } ch.ctx.resume?.(); playTrack(ch, scope, tr, from); return ch; }
    function stop() { if (!run) return; const r = run; run = null; r.dispose(); paint(); }
    function playMovie() {
      if (!p.clips.length || run || saving) return; if (pos >= total() - 0.05) pos = 0;
      const d = run = s.child('movie'), from = pos, t0 = performance.now(), ch = sound(d, from); os.saver?.hold?.(d); let ending = false;
      const frame = () => { if (run !== d) return; pos = from + (performance.now() - t0) / 1000; const left = total() - pos; if (left < 1.5 && !ending) { ending = true; ch?.fade(0, 0.5); } if (left <= 0) { pos = total(); stop(); return; } paint(); };
      d.loop(frame); paint();
    }

    // ---- Changes ----
    function change(fn) { stop(); undo.push(copy(p)); if (undo.length > 50) undo.shift(); redo.length = 0; fn(); sel = Math.min(sel, p.clips.length - 1); draw(); }
    function step(from, to) { if (!from.length) return; stop(); to.push(copy(p)); p = from.pop(); sel = Math.min(sel, p.clips.length - 1); draw(); }
    const full = () => { if (p.clips.length < MAX_CLIPS) return false; dialogs.alert({ title: NAME, owner: win, icon: 'info', text: `A movie can hold ${MAX_CLIPS} clips.` }); return true; };
    const picture = (file) => ({ kind: 'picture', file, text: '', secs: 5, effect: 'none', next: 'cut' });
    const insert = (clip, at = p.clips.length) => { if (full()) return; change(() => { p.clips.splice(at, 0, clip); sel = at; }); goTo(at); };
    const goTo = (i) => { const part = timing(p).parts[i]; if (part && !run) { pos = Math.min(part.end, part.start + (i && p.clips[i - 1].next !== 'cut' ? 1 : 0) + 0.7); paint(); } };
    const remove = () => { if (sel >= 0) change(() => { p.clips.splice(sel, 1); }); };
    const shift = (d) => { const to = sel + d; if (sel < 0 || to < 0 || to >= p.clips.length) return; change(() => { p.clips.splice(to, 0, ...p.clips.splice(sel, 1)); sel = to; }); };
    async function words(kind) {
      const old = kind === 'edit' && p.clips[sel], v = await dialogs.prompt({ title: 'Titles and captions', owner: win, text: kind === 'edit' ? 'Text for this clip:' : 'Text for the title:', value: old ? old.text : '' });
      if (v === null || v === undefined || win.closed) return; const t = v.trim().slice(0, 120);
      if (old) { const i = p.clips.indexOf(old); if (i >= 0) { change(() => { p.clips[i].text = t; }); goTo(i); } } else if (t) insert({ kind: 'title', text: t, secs: 4, effect: 'none', next: 'fade' }, kind === 'end' ? p.clips.length : 0);
    }
    function apply(kind, id, i) { if (i < 0 || !p.clips[i]) { say('Select a clip on the storyboard first.'); return; } if (kind === 'transitions' && i >= p.clips.length - 1) { say('A transition goes between two clips. Select an earlier clip.'); return; } change(() => { p.clips[i][kind === 'effects' ? 'effect' : 'next'] = id; sel = i; }); if (kind === 'effects') goTo(i); else { pos = Math.max(0, timing(p).parts[i].end - 1.4); paint(); playMovie(); } }
    function auto() { const all = pictures(); if (!all.length) { say('There are no pictures to use.'); return; } const moves = ['in', 'left', 'out', 'right'], joins = ['fade', 'circle', 'wipe', 'dissolve']; change(() => { p = { version: 1, music: p.music || TRACKS[0].id, clips: [{ kind: 'title', text: 'My Pictures', secs: 4, effect: 'none', next: 'fade' }, ...all.slice(0, MAX_CLIPS - 1).map((n, i) => ({ ...picture(n.id), effect: moves[i % 4], next: joins[i % 4] }))] }; sel = 0; }); pos = 0; paint(); say('AutoMovie made a movie from your pictures.'); }
    async function bringIn() {
      const got = await pickFiles('image/*', true); let n = 0;
      for (const f of got.slice(0, 20)) { if (win.closed) return; try { const node = vfs.create('pictures', { name: `${f.name.replace(/\.\w+$/, '').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80) || 'Picture'}.jpg`, content: await shrink(f) }, { unique: true }); picked = node.id; n++; } catch (err) { dialogs.error(`"${f.name}" could not be imported.\n\n${err.message}`, NAME, win); break; } }
      if (n) { shelf = 'pictures'; draw(); say(`${n} picture${n === 1 ? '' : 's'} added to My Pictures.`); }
    }

    // ---- Shelf and storyboard ----
    const shelfItems = () => (shelf === 'pictures' ? pictures().map((n) => [n.id, n.name.replace(/\.\w+$/, ''), pictureSrc(n.content)]) : shelf === 'effects' ? EFFECTS : TRANSITIONS);
    function use(id = picked) { if (!id) { say('Select something from the list first.'); return; } if (shelf === 'pictures') insert(picture(id)); else apply(shelf, id, sel); }
    const thumb = (c) => { if (c.kind === 'title') return h('span', { class: 'mm-thumb title' }, c.text); const n = vfs.get(c.file), src = n && pictureSrc(n.content); return h('span', { class: 'mm-thumb' }, src ? h('img', { src, alt: '', draggable: false }) : icon('image', 32)); };
    const label = (c) => (c.kind === 'title' ? c.text || 'Title' : (vfs.get(c.file)?.name || 'Missing picture').replace(/\.\w+$/, ''));
    function sample(kind, id) { // the first picture at hand shows what an effect or transition does
      const c = h('canvas', { width: 96, height: 54, 'aria-hidden': 'true' }), g = c.getContext('2d'), two = pictures().slice(0, 2), demo = (n) => ({ ...picture(n.id), secs: 2 });
      if (two.length) Promise.all(two.map((n) => loadImage(pictureSrc(n.content)))).then((got) => { if (win.closed) return; const map = new Map(two.map((n, i) => [n.id, got[i]])), clips = [demo(two[0]), demo(two[1] || two[0])]; if (kind === 'effects') clips[0].effect = id; else clips[0].next = id; paintMovie(g, 96, 54, { version: 1, music: '', clips }, map, kind === 'effects' ? 0.9 : id === 'cut' ? 2.1 : 1.5); }, () => {}); return c;
    }
    let shown = '';
    function drawShelf() {
      const items = shelfItems(), key = JSON.stringify([shelf, items.map((i) => i[0])]); if (!items.some(([id]) => id === picked)) picked = items[0]?.[0] || null;
      shelfName.textContent = { pictures: 'Collection: My Pictures', effects: 'Video Effects', transitions: 'Video Transitions' }[shelf]; list.setAttribute('aria-label', shelfName.textContent); addBtn.textContent = shelf === 'pictures' ? 'Add to storyboard' : 'Use on this clip'; addBtn.disabled = !picked || saving;
      if (key !== shown) { shown = key; list.replaceChildren(...(items.length ? items.map(([id, t, src]) => h('div', { class: 'mm-item', role: 'option', id: `mm${win.id}-${id}`, dataset: { id }, draggable: true }, src ? h('img', { src, alt: '', draggable: false }) : sample(shelf, id), h('span', null, t))) : [h('p', { class: 'empty-note' }, 'There are no pictures here. Import some to begin.')])); }
      for (const el of list.querySelectorAll('.mm-item')) el.setAttribute('aria-selected', String(el.dataset.id === picked)); if (picked) list.setAttribute('aria-activedescendant', `mm${win.id}-${picked}`); else list.removeAttribute('aria-activedescendant');
    }
    const clipNode = (c, i) => h('div', { class: 'mm-clip', role: 'option', id: `mb${win.id}-${i}`, 'aria-selected': String(i === sel), draggable: true, dataset: { i }, 'aria-label': `Clip ${i + 1}: ${label(c)}, ${c.secs} seconds, ${nameOf(EFFECTS, c.effect)}${i < p.clips.length - 1 ? `, then ${nameOf(TRANSITIONS, c.next)}` : ''}` },
        thumb(c), h('span', { class: `mm-star${c.effect === 'none' ? '' : ' on'}`, title: nameOf(EFFECTS, c.effect) }, icon('star', 16)), h('small', null, label(c)), i < p.clips.length - 1 ? h('button', { type: 'button', tabIndex: -1, class: `mm-join${c.next === 'cut' ? '' : ' on'}`, title: nameOf(TRANSITIONS, c.next), 'aria-label': `Transition after clip ${i + 1}: ${nameOf(TRANSITIONS, c.next)}`, onclick: (e) => { e.stopPropagation(); sel = i; shelf = 'transitions'; picked = c.next; draw(); } }) : '');
    function drawBoard() {
      board.classList.toggle('line', line); board.setAttribute('aria-label', line ? 'Timeline' : 'Storyboard'); boardName.textContent = line ? 'Timeline' : 'Storyboard'; flip.textContent = line ? 'Show Storyboard' : 'Show Timeline'; const left = board.scrollLeft;
      board.replaceChildren(...(line ? [timeline()] : p.clips.length ? p.clips.map(clipNode) : [h('p', { class: 'mm-hint' }, 'Add pictures to the storyboard to start making your movie.')])); if (line) board.scrollLeft = left;
      const c = p.clips[sel]; secs.disabled = !c || saving; secs.value = c ? c.secs : ''; music.value = p.music; music.disabled = saving;
      if (c) { const el = board.querySelectorAll('.mm-clip')[sel]; board.setAttribute('aria-activedescendant', el.id); const r = el.getBoundingClientRect(), b = board.getBoundingClientRect(), edge = b.left + (line ? LABEL : 0); if (r.left < edge) board.scrollLeft -= edge - r.left + 8; else if (r.right > b.right) board.scrollLeft += r.right - b.right + 24; } else board.removeAttribute('aria-activedescendant');
      status.lastChild.textContent = `${p.clips.length} clip${p.clips.length === 1 ? '' : 's'}, ${formatTime(total())}`;
    }
    function drawPane() {
      const link = (t, ic, fn, off = false) => h('button', { type: 'button', class: 'pane-link', disabled: off || saving, onclick: fn }, icon(ic, 16), h('span', null, t)), box = (t, ...kids) => h('details', { class: 'pane-box', open: true }, h('summary', null, t), h('div', null, kids)), show = (v) => () => { shelf = v; draw(); };
      pane.replaceChildren(box('1. Capture Video', link('Import pictures', 'image', bringIn)), box('2. Edit Movie', link('Show collections', 'pictures', show('pictures')), link('View video effects', 'star', show('effects')), link('View video transitions', 'slideshow', show('transitions')), link('Make titles or credits', 'text', () => os.menu(titleItems(), { anchor: pane, side: 'below' }, { label: 'Titles' })), link('Make an AutoMovie', 'moviemaker', auto)), box('3. Finish Movie', link('Save to my computer', 'save', exportMovie, !p.clips.length)));
    }
    function draw() { fetchImages(); drawShelf(); drawBoard(); drawPane(); paint(); title(); }
    const titleItems = () => [{ label: 'Title at the &beginning...', action: () => words('start') }, { label: 'Text on the &selected clip...', disabled: sel < 0, action: () => words('edit') }, { label: 'Credits at the &end...', action: () => words('end') }];
    list.addEventListener('click', (e) => { const id = e.target.closest('.mm-item')?.dataset.id; if (id) { picked = id; drawShelf(); } }); list.addEventListener('dblclick', (e) => { const id = e.target.closest('.mm-item')?.dataset.id; if (id) use(id); });
    list.addEventListener('keydown', (e) => { const ids = shelfItems().map(([id]) => id), i = ids.indexOf(picked), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); picked = ids[Math.max(0, Math.min(ids.length - 1, i + d))] || null; drawShelf(); list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); } else if (e.key === 'Enter') { e.preventDefault(); use(); } });
    const choose = (i) => { sel = i; drawBoard(); goTo(i); };
    board.addEventListener('click', (e) => { const el = e.target.closest('.mm-clip'); if (el) choose(+el.dataset.i); }); board.addEventListener('dblclick', (e) => { if (e.target.closest('.mm-clip')) words('edit'); });
    board.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); if (e.altKey) shift(d); else if (p.clips.length) choose(Math.max(0, Math.min(p.clips.length - 1, sel + d))); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); } else if (e.key === 'Enter' && sel >= 0) { e.preventDefault(); words('edit'); } });
    board.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); const el = e.target.closest('.mm-clip'); if (el) choose(+el.dataset.i); os.menu(clipItems(), { x: e.clientX, y: e.clientY }, { label: 'Clip' }); });
    list.addEventListener('dragstart', (e) => { const id = e.target.closest?.('.mm-item')?.dataset.id; if (!id || saving) { e.preventDefault(); return; } dragging = { from: shelf, id }; e.dataTransfer.setData('text/plain', id); });
    board.addEventListener('dragstart', (e) => { const el = e.target.closest?.('.mm-clip'); if (!el || saving) { e.preventDefault(); return; } dragging = { from: 'board', i: +el.dataset.i }; e.dataTransfer.setData('text/plain', el.dataset.i); });
    const spot = (e) => { const all = [...board.querySelectorAll('.mm-clip')], i = all.findIndex((el) => { const r = el.getBoundingClientRect(); return e.clientX < r.left + r.width / 2; }); return i < 0 ? all.length : i; };
    board.addEventListener('dragover', (e) => { if (dragging) { e.preventDefault(); e.stopPropagation(); board.classList.add('over'); } }); board.addEventListener('dragleave', () => board.classList.remove('over')); s.on(window, 'dragend', () => { dragging = null; board.classList.remove('over'); });
    board.addEventListener('drop', (e) => { const d = dragging; dragging = null; board.classList.remove('over'); if (!d) return; e.preventDefault(); e.stopPropagation(); if (d.from === 'pictures') insert(picture(d.id), spot(e)); else if (d.from === 'board') { let to = spot(e); if (to > d.i) to--; if (to !== d.i) change(() => { p.clips.splice(to, 0, ...p.clips.splice(d.i, 1)); sel = to; }); } else { const el = e.target.closest('.mm-clip'); apply(d.from, d.id, el ? +el.dataset.i : sel); } });
    secs.addEventListener('change', () => { const n = Math.round(Number(secs.value)); if (sel >= 0 && n >= 2 && n <= 30) change(() => { p.clips[sel].secs = n; }); else drawBoard(); }); music.addEventListener('change', () => change(() => { p.music = music.value; })); seek.addEventListener('input', () => { stop(); pos = Number(seek.value); paint(); });

    // ---- Timeline ----
    /** The same clips, drawn as long as they last, with the music, the words and the transitions under them. */
    function timeline() {
      const { parts, duration } = timing(p), at = (a, b) => ({ left: `${LABEL + a * zoom}px`, width: `${Math.max(6, (b - a) * zoom - 1)}px` }), lane = (name, kind, ...kids) => h('div', { class: `mm-lane ${kind}`, role: 'presentation' }, h('b', { 'aria-hidden': 'true' }, name), kids);
      const step = [1, 2, 5, 10, 30, 60].find((n) => n * zoom >= 44) || 60, end = Math.max(duration + 10, (board.clientWidth - LABEL) / zoom), ticks = Array.from({ length: Math.min(600, Math.floor(end / step * 2)) }, (_, i) => h('i', { style: { left: `${LABEL + i * step * zoom / 2}px` }, ...(i % 2 ? {} : { 'data-t': formatTime(i * step / 2) }) }));
      const tr = p.music && track(p.music), bit = (kind, a, b, text = '') => h('div', { class: `mm-bit ${kind}`, style: at(a, b), title: text, 'aria-hidden': 'true' }, kind === 'join' ? '' : text);
      const clips = p.clips.map((c, i) => { const el = clipNode(c, i); Object.assign(el.style, at(parts[i].start, parts[i].end)); el.append(h('span', { class: 'mm-trim', title: 'Drag to change how long this clip lasts' })); return el; });
      const ruler = lane('', 'ruler', ticks); ruler.setAttribute('aria-hidden', 'true');
      return h('div', { class: 'mm-inner', role: 'presentation', style: { width: `${LABEL + (duration + 6) * zoom}px` } }, ruler, lane('Video', 'video', clips), lane('Transition', 'joins', parts.filter((q) => q.joins).map((q) => bit('join', q.end - 1, q.end, nameOf(TRANSITIONS, q.clip.next)))), lane('Audio/Music', 'music', tr && duration ? bit('tune', 0, Math.min(duration, tr.duration), TRACKS.find((t) => t.id === p.music)?.title) : ''), lane('Title Overlay', 'over', parts.filter((q) => q.clip.kind === 'picture' && q.clip.text).map((q) => bit('words', q.start, q.end, q.clip.text))), head);
    }
    const setLine = (on) => { line = on; draw(); if (line) board.scrollLeft = Math.max(0, pos * zoom - 80); }, setZoom = (z) => { zoom = Math.min(90, Math.max(4, z)); draw(); };
    const zoomFit = () => setZoom((board.clientWidth - LABEL - 24) / Math.max(4, total()));
    s.on(board, 'pointerdown', (e) => {
      if (!line || e.button || saving) return; const box = () => board.firstElementChild.getBoundingClientRect(), trim = e.target.closest('.mm-trim'), scale = () => box().width / board.firstElementChild.offsetWidth || 1;
      if (trim) {
        const el = trim.closest('.mm-clip'), i = +el.dataset.i, was = p.clips[i].secs, x0 = e.clientX, k = scale(); let to = was; e.preventDefault(); e.stopPropagation(); el.draggable = false; trim.setPointerCapture(e.pointerId);
        const move = (ev) => { to = Math.min(30, Math.max(2, Math.round((was + (ev.clientX - x0) / k / zoom) * 2) / 2)); el.style.width = `${to * zoom - 1}px`; say(`${to} seconds`); };
        const up = (ev) => { trim.removeEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) trim.removeEventListener(t, up); sel = i; if (ev.type === 'pointerup' && to !== was) change(() => { p.clips[i].secs = to; }); else drawBoard(); };
        trim.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) trim.addEventListener(t, up); return;
      }
      if (!e.target.closest('.ruler') || !p.clips.length) return; e.preventDefault(); stop(); board.setPointerCapture(e.pointerId);
      const go = (ev) => { pos = Math.max(0, Math.min(total(), (ev.clientX - box().left) / scale() / zoom - LABEL / zoom)); paint(); }, up = () => { board.removeEventListener('pointermove', go); for (const t of ['pointerup', 'pointercancel']) board.removeEventListener(t, up); };
      go(e); board.addEventListener('pointermove', go); for (const t of ['pointerup', 'pointercancel']) board.addEventListener(t, up);
    });
    /** The clip under the playhead, and how far into it that is. */
    const under = () => { const i = timing(p).parts.findIndex((q) => pos >= q.start && pos < q.end - (q.joins ? 1 : 0)); return i < 0 ? null : { i, into: pos - timing(p).parts[i].start }; };
    const canSplit = () => { const u = under(); return !!u && u.into >= 2 && p.clips[u.i].secs - u.into >= 2 && !saving; };
    function split() { if (!canSplit()) { say('Move to a point at least 2 seconds inside a clip, then split it.'); return; } if (full()) return; const { i, into } = under(), cut = Math.round(into * 10) / 10; change(() => { const c = p.clips[i]; p.clips.splice(i, 1, { ...c, secs: cut, next: 'cut' }, { ...c, secs: Math.round((c.secs - cut) * 10) / 10 }); sel = i + 1; }); say('The clip is in two parts now.'); }
    const twins = () => { const a = p.clips[sel], b = p.clips[sel + 1]; return !!a && !!b && a.kind === b.kind && a.file === b.file && a.text === b.text && a.effect === b.effect && a.next === 'cut' && a.secs + b.secs <= 30; };
    const combine = () => { if (twins()) change(() => { const [a, b] = p.clips.splice(sel, 2); p.clips.splice(sel, 0, { ...a, secs: a.secs + b.secs, next: b.next }); }); };
    /** The frame in the preview, as a picture in My Pictures. */
    function still() {
      if (!p.clips.length) return; stop(); const c = document.createElement('canvas'); c.width = W; c.height = H; paintMovie(c.getContext('2d'), W, H, p, images, pos);
      try { const n = vfs.create('pictures', { name: `${name === 'Untitled' ? 'Movie' : name.replace(/\.mswmm$/i, '')} Still.jpg`, content: c.toDataURL('image/jpeg', 0.88) }, { unique: true }); shelf = 'pictures'; picked = n.id; draw(); say(`"${n.name}" is in My Pictures.`); } catch (err) { dialogs.error(err.message, NAME, win); }
    }
    const hold = () => { if (sel >= 0) { held = copy(p.clips[sel]); return true; } return false; }, pasteClip = () => { if (held) insert(copy(held), sel + 1); };
    const wipe = () => { if (p.clips.length) change(() => { p.clips = []; p.music = ''; sel = -1; }); };
    const layBars = () => { pane.hidden = !bars.pane; status.hidden = !bars.status; };

    // ---- Files ----
    async function exportMovie() {
      if (!p.clips.length || saving) return; const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], type = globalThis.MediaRecorder && canvas.captureStream && types.find((t) => MediaRecorder.isTypeSupported(t));
      if (!type) { dialogs.error('This browser cannot make video files. The project can still be saved here and played.', NAME, win); return; }
      stop(); saving = true; draw(); const film = copy(p), pics = new Map(); say('Getting the pictures ready.');
      await Promise.all(film.clips.map(async (c) => { const src = c.kind === 'picture' && vfs.get(c.file) && pictureSrc(vfs.get(c.file).content); if (src) await loadImage(src).then((i) => pics.set(c.file, i), () => {}); })); if (win.closed) return;
      const length = total(), d = s.child('save movie'), big = document.createElement('canvas'), g = big.getContext('2d'); big.width = W; big.height = H; paintMovie(g, W, H, film, pics, 0);
      let dest = null; const stream = big.captureStream(30), ch = sound(d, 0, (ctx) => (dest = ctx.createMediaStreamDestination())); if (dest) stream.addTrack(dest.stream.getAudioTracks()[0]);
      const tape = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000 }), parts = [], bar = h('progress', { max: 100, value: 0, 'aria-label': 'Saving the movie' }), left = h('span'); let wanted = false, quiet = false;
      const over = h('div', { class: 'mm-saving', role: 'group', 'aria-label': 'Save Movie' }, h('b', null, 'Saving your movie'), bar, left, h('p', null, 'This takes as long as the movie does. Keep this tab in front.'), h('button', { type: 'button', class: 'btn', onclick: () => finish(false) }, 'Cancel')); win.body.append(over); over.querySelector('button').focus();
      const finish = (keep) => { if (!saving) return; wanted = keep; if (tape.state !== 'inactive') tape.stop(); else done(); }, done = () => { d.dispose(); stream.getTracks().forEach((t) => t.stop()); over.remove(); saving = false; if (win.closed) return; draw(); if (wanted && parts.length) { download(`${name.replace(/\.mswmm$/i, '')}.${type.startsWith('video/mp4') ? 'mp4' : 'webm'}`, new Blob(parts, { type: type.split(';')[0] })); say('The movie is in your downloads.'); os.notify({ title: 'Movie saved', icon: 'moviemaker', text: 'Look in the downloads of your own computer.' }); } else say('Saving was canceled.'); };
      d.add(() => { if (win.closed && tape.state !== 'inactive') { wanted = false; tape.stop(); } }); tape.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; tape.onstop = done; os.saver?.hold?.(d); tape.start(1000); const t0 = performance.now();
      d.interval(() => { const t = (performance.now() - t0) / 1000; if (t >= length) { finish(true); return; } if (length - t < 1.5 && !quiet) { quiet = true; ch?.fade(0, 0.5); } paintMovie(g, W, H, film, pics, t); bar.value = (t / length) * 100; left.textContent = `${formatTime(length - t)} left`; }, 33);
    }
    function load(n) { const got = parseMovie(n.content); if (!got) { dialogs.error(`"${n.name}" is not a movie project, or it is damaged.`, NAME, win); return; } stop(); p = got; saved = JSON.stringify(p); fileId = n.id; name = n.name; undo.length = redo.length = 0; sel = p.clips.length ? 0 : -1; pos = 0; draw(); }
    const settle = async () => { stop(); if (!dirty()) return true; win.focus(); const a = await dialogs.saveChanges({ name: name.replace(/\.mswmm$/i, ''), title: NAME, owner: win }); return a === 'cancel' ? false : a === 'save' ? save() : true; };
    async function save(as = false) {
      const old = !as && fileId && vfs.get(fileId), text = JSON.stringify(p);
      try { if (old && !vfs.isInside(old.id, TRASH)) vfs.update(old.id, text); else { const r = await dialogs.file({ mode: 'save', owner: win, name: name === 'Untitled' ? 'My Movie' : name, filters: FILTERS, defaultExt: 'mswmm' }); if (!r || win.closed) return false; const n = vfs.write(r.parent, r.name, text); fileId = n.id; name = n.name; } saved = text; title(); say('Project saved.'); return true; } catch (err) { await dialogs.error(err.message, NAME, win); return false; }
    }
    const fresh = async () => { if (!saving && (await settle())) { p = blank(); saved = JSON.stringify(p); fileId = null; name = 'Untitled'; undo.length = redo.length = 0; sel = -1; pos = 0; draw(); } };
    const open = async () => { if (saving || !(await settle())) return; const r = await dialogs.file({ mode: 'open', owner: win, filters: FILTERS }); if (r && !win.closed) load(r.node); };
    win.resume = () => (fileId ? { file: fileId } : {});
    win.beforeClose = settle;
    const clipItems = () => [{ label: '&Edit text...', disabled: sel < 0, action: () => words('edit') }, { label: 'Move &left', shortcut: 'Alt+Left', disabled: sel < 1, action: () => shift(-1) }, { label: 'Move &right', shortcut: 'Alt+Right', disabled: sel < 0 || sel >= p.clips.length - 1, action: () => shift(1) }, { sep: true }, { label: '&Split', shortcut: 'Ctrl+L', disabled: !canSplit(), action: split }, { label: '&Combine', shortcut: 'Ctrl+M', disabled: !twins(), action: combine }, { sep: true }, { label: '&Delete', shortcut: 'Del', disabled: sel < 0, action: remove }];
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&New Project', shortcut: 'Ctrl+Alt+N', disabled: saving, action: fresh }, { label: '&Open Project...', shortcut: 'Ctrl+O', disabled: saving, action: open }, { label: '&Save Project', shortcut: 'Ctrl+S', action: () => save() }, { label: 'Save Project &As...', action: () => save(true) }, { sep: true }, { label: 'Save &Movie File...', shortcut: 'Ctrl+P', disabled: !p.clips.length || saving, action: exportMovie }, { label: '&Import pictures...', disabled: saving, action: bringIn }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Undo', shortcut: 'Ctrl+Z', disabled: !undo.length || saving, action: () => step(undo, redo) }, { label: '&Redo', shortcut: 'Ctrl+Y', disabled: !redo.length || saving, action: () => step(redo, undo) }, { sep: true }, { label: 'Cu&t', icon: 'cut', shortcut: 'Ctrl+X', disabled: sel < 0 || saving, action: () => { if (hold()) remove(); } }, { label: '&Copy', icon: 'copy', shortcut: 'Ctrl+C', disabled: sel < 0, action: hold }, { label: '&Paste', icon: 'paste', shortcut: 'Ctrl+V', disabled: !held || saving, action: pasteClip }, { label: '&Delete', shortcut: 'Del', disabled: sel < 0 || saving, action: remove }, { sep: true }, { label: 'Clea&r Storyboard', shortcut: 'Ctrl+Del', disabled: !p.clips.length || saving, action: wipe }] },
      { label: '&View', items: [{ label: 'Tas&k Pane', checked: bars.pane, action: () => { bars.pane = !bars.pane; layBars(); } }, { label: '&Status Bar', checked: bars.status, action: () => { bars.status = !bars.status; layBars(); } }, { sep: true }, { label: 'Story&board', radio: !line, action: () => setLine(false) }, { label: '&Timeline', shortcut: 'Ctrl+Alt+T', radio: line, action: () => setLine(true) }, { sep: true }, { label: 'Zoom &In', shortcut: 'PgDn', disabled: !line || zoom >= 90, action: () => setZoom(zoom * 1.5) }, { label: 'Zoom &Out', shortcut: 'PgUp', disabled: !line || zoom <= 4, action: () => setZoom(zoom / 1.5) }, { label: 'Zoom to &Fit', shortcut: 'F9', disabled: !line || !p.clips.length, action: zoomFit }] },
      { label: '&Clip', items: clipItems() },
      { label: '&Tools', items: [{ label: '&Titles and Credits', disabled: saving, items: titleItems }, { label: 'Video &Effects', radio: shelf === 'effects', action: () => { shelf = 'effects'; draw(); } }, { label: 'Video T&ransitions', radio: shelf === 'transitions', action: () => { shelf = 'transitions'; draw(); } }, { label: '&Collections', radio: shelf === 'pictures', action: () => { shelf = 'pictures'; draw(); } }, { sep: true }, { label: '&AutoMovie', disabled: saving, action: auto }, { label: 'Take &Picture from Preview', disabled: !p.clips.length || saving, action: still }] },
      { label: '&Play', items: [{ label: run ? '&Pause' : '&Play', disabled: !p.clips.length || saving, action: () => (run ? stop() : playMovie()) }, { label: '&Stop', shortcut: 'Ctrl+K', disabled: !p.clips.length || saving, action: rewind }, { sep: true }, ...[['Previous &clip', 'Ctrl+Alt+Left', () => hop(-1)], ['Previous &frame', '', () => nudge(-1)], ['&Next frame', '', () => nudge(1)], ['Ne&xt clip', 'Ctrl+Alt+Right', () => hop(1)]].map(([label, shortcut, action]) => ({ label, shortcut, disabled: !p.clips.length || saving, action })), { sep: true }, { label: 'F&ull Screen', shortcut: 'Alt+Enter', disabled: !p.clips.length || saving, action: wide }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    const clipKey = (fn) => (e) => (e.target.matches('input, select, textarea') || saving ? false : fn());
    const free = (fn) => () => { if (!saving) fn(); };
    win.keys({ 'Mod+K': free(rewind), 'Mod+Alt+ArrowLeft': free(() => hop(-1)), 'Mod+Alt+ArrowRight': free(() => hop(1)), 'Alt+Enter': free(wide), 'Mod+S': () => save(), 'Mod+O': open, 'Mod+Alt+N': fresh, 'Mod+Z': free(() => step(undo, redo)), 'Mod+Y': free(() => step(redo, undo)), 'Mod+P': exportMovie, 'Mod+Alt+T': () => setLine(!line), 'Mod+L': free(split), 'Mod+M': free(combine), 'Mod+X': clipKey(() => { if (hold()) remove(); }), 'Mod+C': clipKey(hold), 'Mod+V': clipKey(pasteClip), 'Mod+Delete': clipKey(wipe), PageDown: () => line && setZoom(zoom * 1.5), PageUp: () => line && setZoom(zoom / 1.5), F9: () => line && zoomFit() });
    win.on('minimize', stop); s.on(vfs, 'change', () => { images.clear(); draw(); });
    win.body.append(h('div', { class: 'mm' }, h('div', { class: 'mm-top' }, pane, h('div', { class: 'mm-shelf' }, h('div', { class: 'mm-bar' }, shelfName, addBtn), list), h('div', { class: 'mm-preview' }, canvas, h('div', { class: 'mm-seek' }, seek, time), h('div', { class: 'mm-turns', role: 'group', 'aria-label': 'Player' }, turns, h('span', { class: 'mm-gap' }), splitBtn, shotBtn, wideBtn))), h('div', { class: 'mm-bar mm-tools' }, boardName, flip, h('label', { for: secs.id }, 'Clip length:'), secs, h('span', null, 'seconds'), h('label', { for: music.id }, 'Music:'), music), board), status);
    if (args.file && vfs.get(args.file)) load(vfs.get(args.file)); else draw(); layBars(); say('Ready');
  },
});
