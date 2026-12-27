// Scanner and Camera Wizard: pictures from the visitor's own camera, or files from
// a camera or phone, into a folder in My Pictures. Nothing leaves this browser.
import { register, launch } from '../core/registry.js';
import { h, loadImage, pickFiles } from '../core/util.js';
import { radio, wizard } from '../core/wizard.js';
import { play } from '../core/sound.js';
import { shrink } from '../shell/dropfiles.js';
import { cleanName } from '../core/zip-files.js';

const MOST = 40, WIDE = 1280;
/** "Beach" and 2 make "Beach 003.jpg", as XP counted them. */
export const pictureName = (group, i) => `${group} ${String(i + 1).padStart(3, '0')}.jpg`;
const read = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

register({
  id: 'camera', name: 'Scanner and Camera Wizard', icon: 'camera', category: 'Accessories', width: 580, height: 460, minWidth: 300, minHeight: 380, single: true, keywords: 'webcam photo picture scan import phone',
  open(win, args, os) {
    const { vfs } = os, uid = (k) => `${k}-${win.id}`;
    let from = 'live', shots = [], lens = null, folder = null, next = 'open';
    const err = h('p', { class: 'field-error', role: 'alert' }), count = h('p', { class: 'hint', role: 'status' });
    const video = h('video', { muted: true, playsInline: true, 'aria-label': 'What the camera sees' }), wait = h('p', { class: 'cam-wait' }), button = (label, fn) => h('button', { type: 'button', class: 'btn', onclick: fn }, label);
    const take = button('Take Picture', snap), add = button('Add Pictures...', choose), all = button('Select All', () => every(true)), none = button('Clear All', () => every(false));
    const grid = h('div', { class: 'pw-pics scroll', role: 'group', 'aria-label': 'Pictures', tabIndex: 0 }), stage = h('div', { class: 'cam-stage' }, video, wait);
    const chosen = () => shots.filter((s) => s.on);
    const say = () => { const n = chosen().length; count.textContent = `${n} of ${shots.length} picture${shots.length === 1 ? '' : 's'} selected`; all.disabled = none.disabled = !shots.length; if (n) err.textContent = ''; take.disabled = !lens?.ready || shots.length >= MOST; add.disabled = shots.length >= MOST; };
    const every = (on) => { for (const s of shots) s.box.checked = s.on = on; say(); };
    function keep(src, name) {
      const s = { src, on: true }; s.box = h('input', { type: 'checkbox', checked: true, onchange: () => { s.on = s.box.checked; say(); } });
      shots.push(s); const el = h('label', { class: 'pw-pic', title: name }, h('span', null, h('img', { src, alt: '' }), s.box), h('small', null, name)); grid.append(el); el.scrollIntoView({ block: 'nearest' }); say();
    }
    const stop = () => { lens?.scope.dispose(); lens = null; video.srcObject = null; };
    /** Asks for the camera. Leaving the page, or closing the window, turns it off again. */
    async function start() {
      stop(); const mine = lens = { scope: win.scope.child('camera'), ready: false }; wait.textContent = 'Waiting for permission to use the camera...'; say();
      const fail = (text) => { if (lens === mine) { stop(); wait.textContent = text; say(); } };
      if (!navigator.mediaDevices?.getUserMedia) { fail('This browser does not let pages use a camera here. Go back and choose pictures from a device instead.'); return; }
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: WIDE } } }); } catch (e) { fail(e.name === 'NotFoundError' ? 'No camera was found. Go back and choose pictures from a device instead.' : 'The camera is not available, or permission was not given.'); return; }
      const off = () => stream.getTracks().forEach((t) => t.stop());
      if (win.closed || lens !== mine) { off(); return; }
      mine.scope.add(off); stream.getVideoTracks()[0].addEventListener('ended', () => fail('The camera was turned off.'), { once: true });
      video.srcObject = stream; try { await video.play(); } catch { /* it plays when the picture arrives */ }
      if (lens !== mine) return; mine.ready = true; wait.textContent = ''; say(); if (!win.el.contains(document.activeElement) || document.activeElement === document.body) take.focus();
    }
    function snap() {
      const w = video.videoWidth, tall = video.videoHeight; if (!lens?.ready || !w) return;
      const k = Math.min(1, WIDE / w), c = h('canvas', { width: Math.round(w * k), height: Math.round(tall * k) }); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      play('click'); keep(c.toDataURL('image/jpeg', 0.86), `Picture ${shots.length + 1}`);
    }
    async function choose() {
      const got = await pickFiles('image/*', true), bad = []; if (win.closed) return;
      for (const f of got.slice(0, MOST - shots.length)) { const less = await shrink(f); if (win.closed) return; if (less) keep(await read(less), f.name); else bad.push(f.name); }
      err.textContent = bad.length ? `${bad.length === 1 ? `"${bad[0]}"` : `${bad.length} files`} could not be read as a picture.` : got.length && shots.length >= MOST ? `The wizard takes ${MOST} pictures at a time.` : '';
    }
    const name = h('input', { type: 'text', class: 'field', id: uid('camn'), maxLength: 60, autocomplete: 'off', value: 'Picture' }), bar = h('progress', { max: 1, value: 0, 'aria-label': 'Copying pictures', hidden: true }), into = h('p', { class: 'hint' });
    const where = () => { into.textContent = `They are saved in ${vfs.path('pictures')}\\${name.value.trim() || '...'}`; }; name.addEventListener('input', where);
    /** All of them, or none: a folder that could only be half filled goes away again. */
    async function copy() {
      const group = name.value.trim(); if (!group) { err.textContent = 'Type a name for this group of pictures.'; name.focus(); return false; }
      const list = chosen(); err.textContent = ''; bar.hidden = false; bar.max = list.length; bar.value = 0; folder = null;
      try {
        folder = vfs.mkdir('pictures', cleanName(group), { unique: true });
        for (const [i, s] of list.entries()) { await loadImage(s.src); if (win.closed) { vfs.remove(folder.id); return false; } vfs.create(folder.id, { name: pictureName(cleanName(group), i), content: s.src }); bar.value = i + 1; }
      } catch (e) { if (folder && vfs.has(folder.id)) vfs.remove(folder.id); folder = null; if (e.name !== 'VfsError') console.error(e); err.textContent = e.name === 'VfsError' ? e.message : 'A picture could not be copied.'; return false; } finally { bar.hidden = true; }
      return true;
    }
    const pick = (group, now, list, set) => list.map(([v, label]) => radio(uid(group), v, label, now === v, set));
    wizard(win, [
      () => { stop(); return [h('h2', null, 'Welcome to the Scanner and Camera Wizard'), h('p', null, 'This wizard helps you copy pictures from a camera to this computer.'), h('fieldset', { class: 'plain' }, h('legend', null, 'Where are your pictures?'), pick('camf', from, [['live', 'A camera connected to your computer'], ['files', 'Files on your computer, camera or phone']], (v) => { if (v !== from) { from = v; shots = []; grid.replaceChildren(); } })), h('p', { class: 'cam-note' }, 'The pictures stay in this browser. They are not sent anywhere.')]; },
      () => {
        const live = from === 'live'; err.textContent = ''; stage.hidden = take.hidden = !live; add.hidden = live; say(); if (live) start();
        return { body: [h('h2', null, 'Choose Pictures to Copy'), h('p', null, live ? 'Click Take Picture for each one. Only those with a check mark are copied.' : 'Add your pictures. Only those with a check mark are copied.'), h('div', { class: `cam-work${live ? '' : ' files'}` }, stage, grid), h('div', { class: 'pw-row' }, count, take, add, all, none), err],
          ok: () => { if (chosen().length) { stop(); return true; } err.textContent = live ? 'Take at least one picture, and leave its check mark on.' : 'Add at least one picture, and leave its check mark on.'; return false; } };
      },
      () => { err.textContent = ''; where(); return { body: [h('h2', null, 'Picture Name and Destination'), h('p', null, h('label', { for: name.id }, 'Type a name for this group of pictures:')), name, into, bar, err], ok: copy }; },
      () => { shots = []; grid.replaceChildren(); const n = vfs.children(folder.id).length; return [h('h2', null, 'Completing the Scanner and Camera Wizard'), h('p', null, `${n} picture${n === 1 ? ' was' : 's were'} copied to:`), h('p', { class: 'selectable' }, h('b', null, vfs.path(folder.id))), h('fieldset', { class: 'plain' }, h('legend', null, 'What do you want to do?'), pick('camt', next, [['open', 'Open the folder'], ['print', 'Print the pictures'], ['none', 'Nothing. I am finished.']], (v) => { next = v; }))]; },
    ], () => { if (!folder || !vfs.has(folder.id)) return; if (next === 'open') launch('explorer', { folder: folder.id }); else if (next === 'print') launch('photoprint', { folder: folder.id }); });
  },
});
