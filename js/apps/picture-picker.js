// The page of a wizard where pictures are ticked, for photo printing and slide shows.
import { h, loadImage } from '../core/util.js';
import { pictureSrc } from '../core/pictures.js';

/** { files, folder } say what is offered and what starts ticked. */
export function picturePicker(win, { vfs }, args) {
  const given = (args.files || []).filter((id) => vfs.has(id));
  const from = args.folder && vfs.has(args.folder) ? args.folder : given.length ? vfs.get(given[0]).parent : 'pictures';
  // A folder that only holds folders offers the pictures inside those.
  const under = (id, deep) => vfs.children(id).flatMap((n) => (n.type === 'folder' ? (deep ? under(n.id, deep) : []) : [n])).filter((n) => pictureSrc(n.content));
  const near = under(from, false), pics = (near.length ? near : under(from, true)).slice(0, 200).map((n) => ({ id: n.id, name: n.name, src: pictureSrc(n.content), w: 1, h: 1, on: !given.length || given.includes(n.id) }));
  const chosen = () => pics.filter((p) => p.on), err = h('p', { class: 'field-error', role: 'alert' });
  const count = h('p', { class: 'hint', role: 'status' }), say = () => { const n = chosen().length; count.textContent = `${n} of ${pics.length} picture${pics.length === 1 ? '' : 's'} selected`; if (n) err.textContent = ''; };
  const boxes = pics.map((p) => { const b = h('input', { type: 'checkbox', checked: p.on, onchange: () => { p.on = b.checked; say(); } }); return { b, el: h('label', { class: 'pw-pic', title: p.name }, h('span', null, h('img', { src: p.src, alt: '', loading: 'lazy' }), b), h('small', null, p.name)) }; });
  const every = (on) => { boxes.forEach(({ b }, i) => { b.checked = pics[i].on = on; }); say(); }, small = (label, fn) => h('button', { type: 'button', class: 'btn', onclick: fn }, label);
  const grid = h('div', { class: 'pw-pics scroll', role: 'group', 'aria-label': 'Pictures' }, boxes.map((x) => x.el));
  return {
    pics, chosen, from,
    /** The wizard step. `text` says what ticking does. */
    step(text, nothing) {
      say(); return { body: [h('h2', null, 'Picture Selection'), h('p', null, text), grid, h('div', { class: 'pw-row' }, count, small('Select All', () => every(true)), small('Clear All', () => every(false))), err],
        ok: async () => {
          if (!chosen().length) { err.textContent = pics.length ? 'Select at least one picture.' : nothing; return false; }
          for (const p of chosen()) { try { const i = await loadImage(p.src); p.w = i.naturalWidth; p.h = i.naturalHeight; } catch { p.on = false; boxes[pics.indexOf(p)].b.checked = false; say(); err.textContent = `"${p.name}" cannot be read, so it was left out.`; return false; } }
          return !win.closed;
        } };
    },
  };
}
