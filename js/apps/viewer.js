// Windows Picture and Fax Viewer: opens a picture and steps through its folder.
import { register, launch } from '../core/registry.js';
import { clamp, download, h, loadImage } from '../core/util.js';
import { icon } from '../core/icons.js';
import { pictureSrc } from '../core/pictures.js';
import { TRASH, extOf } from '../core/vfs.js';

const NAME = 'Windows Picture and Fax Viewer', SLIDE_MS = 5000, TURNS = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

register({
  id: 'viewer', name: NAME, icon: 'viewer', width: 640, height: 520, minWidth: 300, minHeight: 260, exts: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'], keywords: 'picture photo image slide show',
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope;
    let folder = 'samples', id = null, zoom = 'fit', turn = 0, size = [0, 0], asked = 0, show = null;
    const stage = h('div', { class: 'pv-stage scroll', tabIndex: 0, 'data-autofocus': '', role: 'region', 'aria-label': 'Picture' });
    const list = () => (vfs.has(folder) ? vfs.children(folder) : []).filter((n) => n.type === 'file' && pictureSrc(n.content));
    const scale = () => { if (zoom !== 'fit') return zoom; const [w, t] = turn % 180 ? [size[1], size[0]] : size; return Math.min(1, (stage.clientWidth - 24) / w, (stage.clientHeight - 24) / t) || 1; };
    const img = h('img', { alt: '', draggable: false });
    function place() {
      if (!img.isConnected) return;
      const k = scale(), w = size[0] * k, t = size[1] * k, side = turn % 180 !== 0;
      // A turned picture keeps its own box, so margins make up the difference.
      Object.assign(img.style, { width: `${w}px`, height: `${t}px`, transform: `rotate(${turn}deg)`, margin: side ? `max(calc(50% - ${t / 2}px), ${(w - t) / 2}px) auto` : 'auto' });
      if (side) img.style.margin = `${(w - t) / 2 + Math.max(0, (stage.clientHeight - w) / 2)}px ${(t - w) / 2 + Math.max(0, (stage.clientWidth - t) / 2)}px`;
      stage.classList.toggle('pan', stage.scrollWidth > stage.clientWidth + 1 || stage.scrollHeight > stage.clientHeight + 1);
      sync();
    }
    win.resume = () => (id ? { file: id } : {});
    const empty = (text) => { stage.replaceChildren(h('p', { class: 'pv-empty' }, text)); id = null; win.setTitle(NAME); sync(); };
    async function load(node) {
      settle(); if (node) node = vfs.get(node.id); const mine = ++asked;
      if (!node || !pictureSrc(node.content)) { empty(node ? `"${node.name}" is not a picture Windows can show.` : 'No picture to show.'); return; }
      folder = node.parent; id = node.id; turn = 0; zoom = 'fit';
      win.setTitle(`${node.name} - ${NAME}`);
      try {
        const got = await loadImage(pictureSrc(node.content));
        if (mine !== asked || win.closed) return;
        size = [got.naturalWidth || 300, got.naturalHeight || 150]; img.src = got.src; img.alt = node.name;
        stage.replaceChildren(img); place(); os.announce(node.name);
      } catch { if (mine === asked && !win.closed) { empty(`"${node.name}" is damaged or is not a picture.`); id = node.id; sync(); } }
    }
    const step = (d) => { const l = list(); if (l.length) load(l[(l.findIndex((n) => n.id === id) + d + l.length) % l.length]); };
    const zoomBy = (k) => { zoom = clamp(scale() * k, 0.05, 16); place(); };
    const setZoom = (z) => { zoom = z; place(); };
    // As in XP, turning a picture changes the file. The pictures that came with the page are only turned on the screen.
    let later = null;
    function settle() {
      later?.(); later = null; const n = id && vfs.get(id), by = turn, type = n && TURNS[extOf(n.name)];
      if (!by || !type || n.system || n.readOnly || !n.content.startsWith('data:') || !img.isConnected) return;
      const side = by % 180 !== 0, c = h('canvas', { width: side ? size[1] : size[0], height: side ? size[0] : size[1] }), g = c.getContext('2d'); if (!g) return;
      g.translate(c.width / 2, c.height / 2); g.rotate((by * Math.PI) / 180); g.drawImage(img, -size[0] / 2, -size[1] / 2, size[0], size[1]);
      const out = c.toDataURL(type, 0.95); if (!out.startsWith(`data:${type}`)) return;
      try { vfs.update(n.id, out); } catch (err) { dialogs.error(err.message, NAME, win); return; }
      turn = 0; size = [c.width, c.height]; img.src = out; if (!win.closed) place();
    }
    const rotate = (d) => { turn = (turn + d + 360) % 360; place(); later?.(); later = s.timeout(settle, 700); };
    const node = () => (id ? vfs.get(id) : null);
    async function remove() {
      const n = node(); if (!n || n.system) return;
      if (!(await dialogs.confirm({ title: 'Confirm File Delete', owner: win, icon: 'recycle', text: `Are you sure you want to send "${n.name}" to the Recycle Bin?`, buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) || win.closed || !vfs.has(n.id)) return;
      const l = list(), next = l[(l.findIndex((x) => x.id === n.id) + 1) % l.length];
      try { vfs.move(n.id, TRASH); } catch (err) { dialogs.error(err.message, NAME, win); return; }
      load(next?.id === n.id ? null : next);
    }
    const save = async () => { settle(); const n = node(); if (n) download(n.name, await (await fetch(img.src)).blob()); };
    const print = () => { const n = node(); settle(); if (n) launch('photoprint', { files: [n.id] }); };
    const edit = () => { settle(); if (id) launch('paint', { file: id }); };

    function slideshow() {
      const l = list(); if (!l.length || show) return;
      let i = Math.max(0, l.findIndex((n) => n.id === id)), playing = true, timer, nap;
      const d = s.child('slide-show'), pic = h('img', { alt: '' });
      const tool = (ic, label, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: (e) => { e.stopPropagation(); fn(); } }, icon(ic, 16));
      const paint = () => { const n = l[i]; pic.src = pictureSrc(n.content); pic.alt = n.name; clearTimeout(timer); if (playing) timer = d.timeout(() => go(1), SLIDE_MS); };
      const go = (k) => { i = (i + k + l.length) % l.length; paint(); };
      const stop = () => { if (!show) return; show = null; d.dispose(); el.remove(); if (vfs.has(l[i].id)) load(vfs.get(l[i].id)); stage.focus(); };
      const toggle = () => { playing = !playing; hold.replaceChildren(icon(playing ? 'pause' : 'slideshow', 16)); hold.title = playing ? 'Pause' : 'Play'; hold.setAttribute('aria-label', hold.title); paint(); };
      const wake = () => { el.classList.add('awake'); clearTimeout(nap); nap = d.timeout(() => el.classList.remove('awake'), 2500); };
      const hold = tool('pause', 'Pause', () => toggle());
      const el = h('section', { class: 'pv-show awake', role: 'dialog', 'aria-label': 'Slide show', 'aria-modal': 'true', tabIndex: -1, onclick: () => go(1) }, pic, h('div', null, tool('back', 'Previous picture', () => go(-1)), hold, tool('forward', 'Next picture', () => go(1)), tool('delete', 'Close', () => stop())));
      d.on(el, 'pointermove', wake);
      // Listened for on the page, because the window behind may still take the focus as it opens.
      d.on(window, 'keydown', (e) => { const f = { Escape: stop, ArrowRight: () => go(1), ArrowDown: () => go(1), PageDown: () => go(1), ArrowLeft: () => go(-1), ArrowUp: () => go(-1), PageUp: () => go(-1), ' ': toggle }[e.key]; if (e.key === ' ' && e.target.closest?.('.pv-show button')) return; if (f) { e.preventDefault(); e.stopPropagation(); f(); } }, true);
      d.add(() => el.remove());
      show = stop; document.body.append(el); paint(); wake(); el.focus();
    }

    const tool = (ic, label, key, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: key ? `${label} (${key})` : label, onclick: fn }, icon(ic, 20));
    const gap = () => h('i', { 'aria-hidden': 'true' });
    const T = {
      prev: tool('back', 'Previous Image', 'Left Arrow', () => step(-1)), next: tool('forward', 'Next Image', 'Right Arrow', () => step(1)),
      fit: tool('best-fit', 'Best Fit', 'Ctrl+B', () => setZoom('fit')), actual: tool('actual-size', 'Actual Size', 'Ctrl+A', () => setZoom(1)), show: tool('slideshow', 'Start Slide Show', 'F11', slideshow),
      zin: tool('zoom-in', 'Zoom In', '+', () => zoomBy(1.25)), zout: tool('zoom-out', 'Zoom Out', '-', () => zoomBy(0.8)), cw: tool('rotate-cw', 'Rotate Clockwise', 'Ctrl+K', () => rotate(90)), ccw: tool('rotate-ccw', 'Rotate Counterclockwise', 'Ctrl+L', () => rotate(-90)),
      del: tool('delete', 'Delete', 'Delete', remove), print: tool('print', 'Print', 'Ctrl+P', print), save: tool('save', 'Download a copy', 'Ctrl+S', save), edit: tool('paint', 'Edit in Paint', 'Ctrl+E', edit),
    };
    function sync() {
      const n = node(), shown = img.isConnected && !!n, many = list().length > 1;
      for (const k of ['fit', 'actual', 'zin', 'zout', 'cw', 'ccw', 'print', 'save', 'edit']) T[k].disabled = !shown;
      T.prev.disabled = T.next.disabled = !many; T.show.disabled = !list().length; T.del.disabled = !n || !!n.system;
      T.fit.setAttribute('aria-pressed', String(shown && zoom === 'fit')); T.actual.setAttribute('aria-pressed', String(shown && zoom === 1));
    }
    const bar = h('div', { class: 'toolbar pv-bar', role: 'toolbar', 'aria-label': 'Picture tools' }, T.prev, T.next, gap(), T.fit, T.actual, T.show, gap(), T.zin, T.zout, T.cw, T.ccw, gap(), T.del, T.print, T.save, T.edit);
    win.keys({ 'Mod+B': () => setZoom('fit'), 'Mod+A': () => setZoom(1), 'Mod+K': () => rotate(90), 'Mod+L': () => rotate(-90), 'Mod+P': print, 'Mod+S': save, 'Mod+E': edit, F11: slideshow, Delete: remove });
    s.on(stage, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const f = { ArrowLeft: () => step(-1), PageUp: () => step(-1), ArrowRight: () => step(1), PageDown: () => step(1), '+': () => zoomBy(1.25), '=': () => zoomBy(1.25), '-': () => zoomBy(0.8) }[e.key];
      if (f) { e.preventDefault(); f(); }
    });
    // Drag to move around a picture larger than the window.
    s.on(stage, 'pointerdown', (e) => {
      if (e.button !== 0 || e.pointerType !== 'mouse' || !stage.classList.contains('pan')) return;
      const d = s.child('pan'), at = [e.clientX, e.clientY, stage.scrollLeft, stage.scrollTop];
      d.on(window, 'pointermove', (ev) => { stage.scrollLeft = at[2] - ev.clientX + at[0]; stage.scrollTop = at[3] - ev.clientY + at[1]; });
      for (const t of ['pointerup', 'pointercancel', 'blur']) d.on(window, t, () => d.dispose());
    });
    s.on(stage, 'dblclick', () => { if (img.isConnected) setZoom(zoom === 'fit' ? 1 : 'fit'); });
    s.on(stage, 'contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); os.menu([{ label: 'Set as Desktop &Background', disabled: !img.isConnected, action: () => os.wallpaper.useImage(img.src) }, { label: '&Edit', disabled: T.edit.disabled, action: edit }, { label: '&Print', icon: 'print', disabled: T.print.disabled, action: print }, { sep: true }, { label: 'Se&nd To', disabled: !id, items: () => os.files.sendMenu([id]) }, { sep: true }, { label: 'P&roperties', disabled: !id, action: () => os.files.properties(id) }], { x: e.clientX, y: e.clientY }); });
    s.on(vfs, 'change', () => { const n = node(); if (n) win.setTitle(`${n.name} - ${NAME}`); sync(); });
    const ro = new ResizeObserver(place); ro.observe(stage); s.add(() => { asked++; ro.disconnect(); });
    win.body.append(stage, bar);
    load(args.file ? vfs.get(args.file) : list()[0]);
    win.on('close', settle);
    if (args.slides) slideshow();
  },
});
