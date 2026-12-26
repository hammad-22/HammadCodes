// HTML Slide Show Wizard, one of the PowerToys: pictures in, a small web site out.
import { register, launch } from '../core/registry.js';
import { h, loadImage } from '../core/util.js';
import { radio, wizard } from '../core/wizard.js';
import { slideFile, slidePage } from '../core/slide-page.js';
import { picturePicker } from './picture-picker.js';
import { fitInside } from './powertoys.js';

const SIZES = [[640, 480], [800, 600], [1024, 768]];
register({
  id: 'slidewizard', name: 'HTML Slide Show Wizard', icon: 'slideshow', category: 'PowerToys', width: 540, height: 450, minWidth: 300, minHeight: 380, keywords: 'powertoys web page pictures html slideshow',
  open(win, args, os) {
    const { vfs } = os, pick = picturePicker(win, os, args); let style = 'simple', size = 0, after = true, made = null;
    const id = (k) => `${k}-${win.id}`, name = h('input', { type: 'text', class: 'field', id: id('ssn'), maxLength: 80, value: 'My Slide Show' }), author = h('input', { type: 'text', class: 'field', id: id('ssa'), maxLength: 80 });
    const dims = h('select', { class: 'field', id: id('sss'), onchange: () => { size = dims.selectedIndex; } }, SIZES.map(([a, b]) => h('option', null, `${a} x ${b}`)));
    const err = h('p', { class: 'field-error', role: 'alert' }), bar = h('progress', { max: 1, value: 0, 'aria-label': 'Making the slide show', hidden: true });
    const label = (el, text) => h('label', { for: el.id }, text);
    /** Writes the pictures and the page. On any failure the half-made folder goes away again. */
    async function make() {
      const title = name.value.trim(); if (!title) { err.textContent = 'Give the slide show a name.'; name.focus(); return false; }
      err.textContent = ''; bar.hidden = false; const all = pick.chosen(), box = { w: SIZES[size][0], h: SIZES[size][1] }; bar.max = all.length; let folder = null;
      try {
        const shows = vfs.childNamed('documents', 'My Slide Shows') || vfs.mkdir('documents', 'My Slide Shows'); if (shows.type !== 'folder') throw Object.assign(new Error('There is a file named "My Slide Shows" in My Documents. Rename it, and then try again.'), { name: 'VfsError' });
        folder = vfs.mkdir(shows.id, title.replace(/[\\/:*?"<>|]/g, ' ').replace(/ {2,}/g, ' ').replace(/[. ]+$/, '').trim() || 'Slide Show', { unique: true }); const images = vfs.mkdir(folder.id, 'images'), slides = [];
        for (const [i, p] of all.entries()) {
          const img = await loadImage(p.src); if (win.closed) { vfs.remove(folder.id); return false; }
          const to = fitInside(img.naturalWidth || 640, img.naturalHeight || 480, box, true), c = h('canvas', { width: to.w, height: to.h }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, to.w, to.h); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, to.w, to.h);
          const f = vfs.create(images.id, { name: slideFile(i, 'jpg'), content: c.toDataURL('image/jpeg', 0.82) }); slides.push({ file: `images/${f.name}`, name: p.name.replace(/\.\w+$/, ''), ...to }); bar.value = i + 1;
        }
        made = vfs.create(folder.id, { name: 'default.htm', content: slidePage({ title, author: author.value.trim(), slides, style }) });
      } catch (e2) { if (folder && vfs.has(folder.id)) vfs.remove(folder.id); if (e2.name !== 'VfsError') console.error(e2); err.textContent = e2.name === 'VfsError' ? e2.message : 'A picture could not be read.'; return false; } finally { bar.hidden = true; }
      return !win.closed;
    }
    wizard(win, [
      () => [h('h2', null, 'Welcome to the HTML Slide Show Wizard'), h('p', null, 'This wizard makes a web page that shows your pictures one after another. The page is saved on this desktop, and you can download it to keep.'), h('p', null, pick.pics.length ? 'To continue, click Next.' : 'There are no pictures in this folder. Add some first.')],
      () => pick.step('Only the pictures with a check mark go in the slide show.', 'There are no pictures here.'),
      () => ({ body: [h('h2', null, 'Slide Show Options'), h('div', { class: 'ss-fields' }, label(name, 'Slide show name:'), name, label(author, 'Your name (optional):'), author, label(dims, 'Picture size:'), dims), h('fieldset', null, h('legend', null, 'Slide show type'), radio(id('ssk'), 'simple', 'Simple: one picture at a time', style === 'simple', (v) => { style = v; }), radio(id('ssk'), 'advanced', 'Advanced: small pictures along the bottom, and a timer', style === 'advanced', (v) => { style = v; })), bar, err], ok: make }),
      () => { const c = h('input', { type: 'checkbox', checked: after, onchange: () => { after = c.checked; } }); return [h('h2', null, 'Your slide show is ready'), h('p', null, 'It was saved as:'), h('p', { class: 'selectable' }, h('b', null, vfs.path(made.id))), h('label', { class: 'check-row' }, c, ' View the slide show now'), h('p', { class: 'hint' }, 'To keep a copy on your own computer, open it and choose Save As from the File menu.')]; },
    ], () => { if (after && vfs.has(made.id)) launch('browser', { file: made.id }); });
  },
});
