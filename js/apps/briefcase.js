// "Update New Briefcase": what an update would do to each file, which can be
// changed one by one before anything is written.
import { h, formatDate, formatBytes } from '../core/util.js';
import { icon } from '../core/icons.js';
import { iconFor } from '../core/registry.js';
import { plan, update, briefcaseOf } from '../core/briefcase.js';

const WORDS = { 'take-original': 'Replace', 'take-copy': 'Replace original', 'delete-copy': 'Delete', 'delete-original': 'Delete original', 'add-copy': 'Create', 'add-original': 'Create original', skip: 'Skip' };
const LOOK = { 'take-original': 'left', 'take-copy': 'right', 'delete-copy': 'cross', 'delete-original': 'cross', 'add-copy': 'left', 'add-original': 'right', skip: 'skip' };
const ART = {
  left: '<path d="M2 12 11 4v5h11v6H11v5z" fill="#35a535" stroke="#17601a"/>', right: '<path d="M22 12 13 4v5H2v6h11v5z" fill="#35a535" stroke="#17601a"/>',
  cross: '<path d="m5 5 14 14M19 5 5 19" stroke="#c22f1f" stroke-width="4" stroke-linecap="round" fill="none"/>', skip: '<path d="M12 3v11m-6-5 6 7 6-7M5 20h14" stroke="#4b5a75" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
};
const picture = (action) => { const s = h('span', { class: 'bc-arrow', 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24">${ART[LOOK[action]]}</svg>`; return s; };

export const app = {
  open(win, args, os) {
    const { vfs, dialogs } = os, s = win.scope, ids = (args.ids || [...vfs.children('desktop'), ...vfs.children('documents')].filter((n) => n.briefcase).slice(0, 1).map((n) => n.id)).filter((id) => vfs.has(id)), root = ids.length ? briefcaseOf(vfs, ids[0]) : null, picked = new Map(); // key: action
    const name = root ? vfs.get(root).name : 'Briefcase'; win.setTitle(`Update ${name}`);
    const list = h('div', { class: 'bc-list', role: 'list', 'aria-label': 'Files to update', tabIndex: -1 }), note = h('p', { role: 'status' });
    const ok = dialogs.button('&Update', () => go(), { 'data-autofocus': '' }), cancel = dialogs.button('Cancel', () => win.close());
    let rows = [];
    const facts = (id, state) => { const n = id && vfs.get(id); return h('span', { class: 'bc-side' }, h('b', null, state), n && !['Deleted', 'Does not exist'].includes(state) ? h('span', null, n.type === 'folder' ? 'Folder' : `${formatDate(n.modified)}, ${formatBytes(vfs.size(id))}`) : null); };
    const place = (id) => { const n = vfs.get(id); return n?.parent ? vfs.path(n.parent) : ''; };
    function draw() {
      const at = document.activeElement?.closest?.('.bc-row')?.dataset.key; rows = plan(vfs, ids.filter((id) => vfs.has(id)));
      for (const r of rows) if (r.choices.includes(picked.get(r.key))) r.action = picked.get(r.key);
      list.replaceChildren(...rows.map((r) => {
        const art = h('span', null, picture(r.action)), pick = h('select', { class: 'field', 'aria-label': `What to do with ${r.name}` }, r.choices.map((c) => h('option', { value: c, selected: c === r.action }, WORDS[c])));
        pick.addEventListener('change', () => { r.action = pick.value; picked.set(r.key, r.action); art.replaceChildren(picture(r.action)); tell(); });
        const known = vfs.get(r.copy) || vfs.get(r.original);
        return h('div', { class: 'bc-row', role: 'listitem', dataset: { key: r.key } }, h('span', { class: 'bc-name' }, icon(iconFor(known), 32), h('span', null, h('b', null, r.name), h('span', { class: 'bc-where' }, vfs.get(r.original) ? place(r.original) : 'No original'))), facts(r.copy, r.copyIs), h('span', { class: 'bc-do' }, art, pick), facts(r.original, r.originalIs));
      }));
      if (at) [...list.children].find((x) => x.dataset.key === at)?.querySelector('select').focus();
      tell();
    }
    function tell() { const n = rows.filter((r) => r.action !== 'skip').length; ok.disabled = !n; note.textContent = !root ? 'There is no briefcase to update.' : !rows.length ? `All files in "${name}" are up-to-date.` : `${n} of ${rows.length} file${rows.length === 1 ? '' : 's'} will be updated.`; }
    async function go() {
      const { done, failed } = update(vfs, rows); os.files.forget();
      if (failed.length) { draw(); await dialogs.error(`Some files could not be updated.\n\n${failed.slice(0, 6).map(([n, why]) => `${n}: ${why}`).join('\n')}`, `Update ${name}`, win); return; }
      os.announce(`${done} file${done === 1 ? ' was' : 's were'} updated.`); win.close();
    }
    s.on(vfs, 'change', draw); draw();
    win.keys({ Escape: () => win.close() });
    win.body.append(h('div', { class: 'bc' }, h('p', null, root ? 'The following files need to be updated. To change what happens to a file, choose something else between the two sides.' : 'Right-click the desktop, point to New, and click Briefcase to make one.'),
      h('div', { class: 'bc-well' }, h('div', { class: 'bc-head', 'aria-hidden': 'true' }, h('span', null, 'Name'), h('span', null, 'In Briefcase'), h('span', null, 'Action'), h('span', null, 'Original')), list), note, h('div', { class: 'button-row' }, ok, cancel)));
  },
};
