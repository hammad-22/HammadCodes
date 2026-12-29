// The Properties sheet of a file, folder, shortcut or disk.
import { h, formatBytes, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { tabs } from '../core/tabs.js';
import { compatOf, compatChecks, setCompat } from './compat.js';
import { chooseProgram, setAlways } from './openwith.js';
import { launch, iconFor, kindOf, getApp, appForFile, openers, FOLDER_PICTURES } from '../core/registry.js';
import { TRASH, ROOT, isShared, isValidTree } from '../core/vfs.js';
import { briefcaseOf, split, statusOf } from '../core/briefcase.js';
import { FIELDS, cleanInfo, facts, sizes } from '../core/file-info.js';
import { KINDS, cleanLook, clearBelow, folderKind, folderPicture, peek } from '../core/folder-kind.js';
import { pictureSrc } from '../core/pictures.js';
import { settings } from '../core/settings.js';

export const ROOM = 5 * 1024 * 1024; // what browsers usually let one site keep

export function showProperties(os, id, tab) {
  const { vfs, dialogs } = os, n = vfs.get(id);
  if (!n) return;
  const count = (nid) => vfs.children(nid).reduce((a, k) => { if (k.type !== 'folder') return [a[0] + 1, a[1]]; const c = count(k.id); return [a[0] + c[0], a[1] + 1 + c[1]]; }, [0, 0]);
  const row = (k, v) => h('div', { class: 'prop-row' }, h('dt', null, k), h('dd', null, v));
  const fixed = n.system || id === ROOT || id === TRASH || vfs.isInside(id, TRASH), folder = n.type === 'folder', opens = n.app ? getApp(n.app.id) : folder ? null : appForFile(n.name);
  const shareable = folder && !n.briefcase && id !== ROOT && !vfs.isInside(id, TRASH);
  dialogs.modal({
    title: `${id === ROOT ? 'Local Disk (C:)' : n.name} Properties`, width: 372, height: 0, owner: null,
    build(win, done) {
      const draft = { name: n.name, readOnly: !!n.readOnly, hidden: !!n.hidden, icon: n.icon || '', app: opens?.id, info: { ...n.info }, look: { ...n.look } }, relooked = () => JSON.stringify(cleanLook(draft.look)) !== JSON.stringify(cleanLook(vfs.get(id)?.look)), wrote = () => JSON.stringify(cleanInfo(draft.info)) !== JSON.stringify(cleanInfo(vfs.get(id)?.info));
      let kept = draft.app; const runs = n.app && !vfs.isInside(id, TRASH) && !getApp(n.app.id)?.sheet, look = { ...compatOf(n.app?.id) }, looks = (o) => `${!!o.colors} ${!!o.small}`, relook = () => runs && looks(look) !== looks(compatOf(n.app.id));
      let sharing = null; const dirty = () => { if (relook() || sharing?.dirty()) return true; const now = vfs.get(id); return !!now && (draft.name.trim() !== now.name || draft.readOnly !== !!now.readOnly || draft.hidden !== !!now.hidden || draft.icon !== (now.icon || '') || draft.app !== kept || wrote() || relooked()); };
      const apply = h('button', { type: 'button', class: 'btn', disabled: true, onclick: () => commit() }, 'Apply'), changed = () => { apply.disabled = !dirty(); };
      async function commit() {
        if (!dirty()) return true;
        if (sharing?.dirty()) { const bad = sharing.commit(); if (bad) { await dialogs.error(bad, 'Sharing', win); return false; } changed(); if (!dirty()) return true; }
        if (relook()) { setCompat(n.app.id, look); changed(); if (!dirty()) return true; }
        try { if (draft.name.trim() !== vfs.get(id).name) vfs.rename(id, draft.name); const other = draft.look.kind && (draft.look.kind !== vfs.get(id).look?.kind || !!draft.look.all !== !!vfs.get(id).look?.all); vfs.setAttrs(id, { ...draft, info: cleanInfo(draft.info), look: cleanLook(draft.look) }); if (other) rekind(draft.look.all); if (draft.app !== kept) { setAlways(n.name, draft.app); kept = draft.app; } changed(); return true; } catch (err) { if (err.name !== 'VfsError') throw err; await dialogs.error(err.message, 'Properties', win); return false; }
      }
      const pic = h('span', { class: 'prop-icon' }), paintPic = () => pic.replaceChildren(icon(draft.icon && folder ? draft.icon : iconFor({ ...n, icon: draft.icon }), 32)); paintPic();
      const name = h('input', { class: 'field', value: n.name, 'aria-label': 'Name', autocomplete: 'off', spellcheck: false }); name.addEventListener('input', () => { draft.name = name.value; changed(); });
      const flag = (k, label) => { const c = h('input', { type: 'checkbox', checked: draft[k] }); c.addEventListener('change', () => { draft[k] = c.checked; changed(); }); return h('label', { class: 'check-row' }, c, ` ${label}`); };
      // Another program for every file of this kind. Like the name, it waits for OK or Apply.
      const withRow = () => {
        const label = h('span', null, opens?.name || 'Unknown'), b = h('button', { type: 'button', class: 'btn small', onclick: async () => { const got = await chooseProgram(os, n, { owner: win, kind: true, now: draft.app }); if (!got || win.closed) return; draft.app = got.id; label.textContent = getApp(got.id).name; changed(); } }, 'Change...');
        return h('span', { class: 'prop-with' }, label, n.name.includes('.') && !fixed ? b : null);
      };
      const general = () => {
        const c = folder ? count(id) : null;
        return h('div', { class: 'prop-sheet' }, h('div', { class: 'prop-head' }, pic, fixed ? h('strong', null, n.name) : name),
          h('dl', null, row('Type:', id === ROOT ? 'Local Disk' : kindOf(n)), n.app ? row('Opens with:', opens?.name || 'Unknown') : folder || !openers(n.name, n.content).length ? null : row('Opens with:', withRow()), row('Location:', n.parent ? vfs.path(n.parent) : 'My Computer'), row('Size:', formatBytes(vfs.size(id))), c ? row('Contains:', `${c[0]} file${c[0] === 1 ? '' : 's'}, ${c[1]} folder${c[1] === 1 ? '' : 's'}`) : null,
            shareable && isShared(n) ? row('Shared:', 'Yes, with the workgroup') : null, n.from ? row('Original location:', n.from.path) : null, row('Created:', formatDate(n.created)), row('Modified:', formatDate(n.modified))),
          fixed ? null : h('div', { class: 'prop-row prop-attrs' }, h('span', null, 'Attributes:'), h('span', null, flag('readOnly', 'Read-only'), flag('hidden', 'Hidden'))));
      };
      const disk = () => {
        const used = vfs.size(ROOT) + vfs.size(TRASH), part = Math.min(1, used / ROOM), a = Math.max(0.02, part) * Math.PI * 2, X = 90 + 80 * Math.sin(a), Y = 42 - 32 * Math.cos(a);
        const pie = h('div', { class: 'prop-pie', 'aria-hidden': 'true' }); pie.innerHTML = `<svg viewBox="0 0 180 92"><path d="M10 42v14a80 32 0 0 0 160 0V42z" fill="#a03aa8"/><ellipse cx="90" cy="42" rx="80" ry="32" fill="#e65cf0"/><path d="M90 42V10A80 32 0 ${a > Math.PI ? 1 : 0} 1 ${X.toFixed(1)} ${Y.toFixed(1)}z" fill="#2f55e0"/><ellipse cx="90" cy="42" rx="80" ry="32" fill="none" stroke="#333"/></svg>`;
        const key = (c, k, v) => h('div', { class: 'prop-row' }, h('dt', null, h('i', { class: 'prop-key', style: { background: c } }), k), h('dd', null, v));
        return h('div', { class: 'prop-sheet' }, h('div', { class: 'prop-head' }, pic, h('strong', null, 'Local Disk (C:)')), h('dl', null, row('Type:', 'Local Disk'), row('File system:', 'Saved in this browser')), h('dl', { class: 'prop-disk' }, key('#2f55e0', 'Used space:', formatBytes(used)), key('#e65cf0', 'Free space:', `about ${formatBytes(Math.max(0, ROOM - used))}`), row('Capacity:', `about ${formatBytes(ROOM)}`)), pie, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: () => { done(null); launch('cleanup'); } }, 'Disk Cleanup')));
      };
      const tools = () => {
        const part = (title, text, label, fn) => h('fieldset', null, h('legend', null, title), h('p', null, text), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', onclick: fn }, label)));
        const check = () => {
          const [files, folders] = count(ROOT), sound = isValidTree(vfs.toJSON());
          dialogs.alert({ title: 'Checking Disk Local Disk (C:)', owner: win, icon: sound ? 'info' : 'warning', text: `${sound ? 'Disk check is complete. No problems were found.' : 'Windows found damage in the list of files. System Restore can take the disk back to an earlier day.'}\n\n${files} files and ${folders} folders were checked.` });
        };
        return h('div', { class: 'prop-sheet prop-tools' }, part('Error-checking', 'This looks through the list of files for damage.', 'Check Now...', check), part('Defragmentation', 'This shows how the files lie on the disk and tidies them.', 'Defragment Now...', () => launch('defrag')), part('Backup', 'This saves your files and settings, and can put them back.', 'Backup Now...', () => launch('backup')));
      };
      // Another kind of folder starts in the view of that kind, not in the one it was last left in.
      const rekind = (all) => { const views = { ...settings.get('folderViews') }; for (const k of [id, ...(all ? clearBelow(vfs, id) : [])]) if (views[k]) { const rest = { ...views[k] }; delete rest.view; if (rest.sort) views[k] = rest; else delete views[k]; } settings.set('folderViews', views); };
      const custom = () => {
        const kind = h('select', { class: 'field', 'aria-label': 'Use this folder type as a template' }, KINDS.map(([v, text]) => h('option', { value: v }, text))); kind.value = draft.look.kind || folderKind(vfs, id).id;
        const all = h('input', { type: 'checkbox', checked: !!draft.look.all }); kind.addEventListener('change', () => { draft.look.kind = kind.value; changed(); }); all.addEventListener('change', () => { draft.look.kind = kind.value; draft.look.all = all.checked; changed(); });
        const show = h('span', { class: 'look-show', role: 'img' }), back = h('button', { type: 'button', class: 'btn', onclick: () => { delete draft.look.picture; paintShow(); changed(); choose.focus(); } }, 'Restore Default');
        const paintShow = () => { const own = folderPicture(vfs, draft.look), in_ = peek(vfs, n, draft.look); show.setAttribute('aria-label', own ? `Preview: ${own.name} on the folder` : 'Preview: the usual folder picture'); show.replaceChildren(icon(draft.icon || iconFor({ ...n, icon: '' }), 96), h('span', { class: `fv-peek${own ? ' own' : ''}` }, in_.map((k) => h('img', { src: pictureSrc(k.content), alt: '', draggable: false })))); back.disabled = !own; };
        const choose = h('button', { type: 'button', class: 'btn', onclick: async () => { const inside = peek(vfs, n, null).length, r = await dialogs.file({ mode: 'open', title: 'Browse', owner: win, folder: inside ? id : 'pictures', filters: [{ label: 'Pictures', exts: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'] }] }); if (!r || win.closed) return; if (!folderPicture(vfs, { picture: r.node.id })) { await dialogs.error(`"${r.node.name}" is not a picture Windows can show.`, 'Customize', win); return; } draft.look.picture = r.node.id; paintShow(); changed(); } }, 'Choose Picture...');
        const pick = (v) => { draft.icon = v; for (const b of grid.children) b.setAttribute('aria-checked', String(b.dataset.icon === v)); paintPic(); paintShow(); changed(); };
        const grid = h('div', { class: 'prop-icons', role: 'radiogroup', 'aria-label': 'Folder icon' }, ['', ...FOLDER_PICTURES].map((v) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(draft.icon === v), 'aria-label': v || 'Usual icon', title: v || 'Usual icon', dataset: { icon: v }, onclick: () => pick(v) }, icon(v || iconFor({ ...n, icon: '' }), 32))));
        paintShow(); return h('div', { class: 'prop-sheet look' }, h('fieldset', null, h('legend', null, 'What kind of folder do you want?'), h('label', { class: 'look-kind' }, h('span', null, 'Use this folder type as a template:'), kind), h('label', { class: 'check-row' }, all, ' Also apply this template to all subfolders')),
          h('fieldset', null, h('legend', null, 'Folder pictures'), h('div', { class: 'look-row' }, h('div', null, h('p', null, 'For Thumbnails view, you can put a picture on this folder to remind you of the contents.'), h('div', { class: 'button-row' }, choose, back)), show)),
          h('fieldset', null, h('legend', null, 'Folder icons'), h('p', null, 'Choose the icon this folder shows. The first one puts the usual icon back.'), grid));
      };
      // The Summary: what a person wrote about the file, and in the Advanced view what the file itself tells.
      const summary = () => {
        const sheet = h('div', { class: 'prop-sheet sum' }), turn = (on) => { settings.set('summaryAdvanced', on); draw(); sheet.querySelector('.sum-turn').focus(); };
        const field = ([k, label, most], cls = '') => { const f = h(k === 'comments' ? 'textarea' : 'input', { class: `field ${cls}`, 'aria-label': label, maxLength: most, autocomplete: 'off', ...(k === 'comments' ? { rows: cls ? 2 : 4 } : { type: 'text' }) }); f.value = draft.info[k] || ''; f.addEventListener('input', () => { draft.info[k] = f.value; changed(); }); if (k !== 'comments') f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } }); return f; };
        const draw = () => {
          const deep = settings.get('summaryAdvanced'), told = deep ? facts(vfs.get(id) || n) : [], line = (label, v) => h('div', { class: 'sum-line' }, h('span', null, label), v);
          sheet.replaceChildren(...(deep ? [h('div', { class: 'sum-table' }, h('div', { class: 'sum-line sum-head', 'aria-hidden': 'true' }, h('span', null, 'Property'), h('span', null, 'Value')), told.length ? [h('h3', null, told[0][0] === 'Width' ? 'Image' : 'Text'), told.map(([a, b]) => line(a, h('span', null, b)))] : null, h('h3', null, 'Description'), FIELDS.map((f) => line(f[1], field(f, 'flat'))))]
            : FIELDS.map((f) => h('div', { class: 'sum-row' }, h('span', { 'aria-hidden': 'true' }, `${f[1]}:`), field(f)))), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn sum-turn', onclick: () => turn(!deep) }, deep ? '<< Simple' : 'Advanced >>')));
        };
        win.scope.on(sizes, 'sized', (x) => { if (x === id && sheet.isConnected && settings.get('summaryAdvanced') && !document.activeElement?.matches('.sum .field')) { const mine = sheet.contains(document.activeElement); draw(); if (mine) sheet.querySelector('.sum-turn').focus(); } }); draw(); return sheet;
      };
      const share = () => { const host = h('div', { class: 'prop-sheet' }); import('./sharing.js').then((m) => { if (!win.closed) sharing = m.sharingTab(os, id, host, { win, changed, leave: () => done(null) }); }); return host; };
      // A file in a briefcase says how it stands against its original.
      const syncing = () => {
        const sheet = h('div', { class: 'prop-sheet bc-sheet' }), b = (label, fn, off) => h('button', { type: 'button', class: 'btn', disabled: off, onclick: fn }, label);
        const draw = () => {
          const now = vfs.get(id); if (!now) return; const state = statusOf(vfs, id), o = now.twin && vfs.get(now.twin.id), there = o && !vfs.isInside(o.id, TRASH), was = document.activeElement?.textContent, mine = sheet.contains(document.activeElement);
          sheet.replaceChildren(h('div', { class: 'prop-head' }, icon(iconFor(now), 32), h('strong', null, now.name)), h('div', { class: 'bc-state', role: 'status' }, icon(state === 'Orphan' ? 'info' : state === 'Up-to-date' ? 'success' : 'refresh', 24), h('span', null, h('b', null, state), h('br'), state === 'Orphan' ? 'This file is only in the Briefcase.' : state === 'Up-to-date' ? 'The copy and the original are the same.' : 'The copy and the original are different.')),
            h('dl', null, row('In Briefcase:', formatDate(now.modified)), row('Original:', there ? `${vfs.path(o.id)}, ${formatDate(o.modified)}` : now.twin ? 'Deleted' : 'None')),
            h('div', { class: 'button-row' }, b('Update...', () => os.files.updateBriefcase([id], win), state !== 'Needs updating'), b('Split from Original', () => { split(vfs, [id]); draw(); }, !now.twin), b('Find Original...', () => { done(null); launch('explorer', { folder: o.parent }); }, !there)));
          if (mine) ([...sheet.querySelectorAll('button:enabled')].find((x) => x.textContent === was) || win.body.querySelector('[data-autofocus]')).focus();
        };
        win.scope.on(vfs, 'change', draw); draw(); return sheet;
      };
      const defs = [{ id: 'general', label: 'General', build: id === ROOT ? disk : general }]; if (id === ROOT) defs.push({ id: 'tools', label: 'Tools', build: tools }); if (runs) defs.push({ id: 'compat', label: 'Compatibility', build: () => h('div', { class: 'prop-sheet' }, h('p', null, 'If you have problems with this program, try the settings it had on an older computer.'), h('fieldset', null, h('legend', null, 'Display settings'), compatChecks(look, changed)), h('p', { class: 'hint' }, 'A program that is open changes its colors at once. The window size is used the next time it starts.')) }); if (shareable) defs.push({ id: 'sharing', label: 'Sharing', build: share }); if (folder && !fixed) defs.push({ id: 'custom', label: 'Customize', build: custom });
      if (!fixed && !folder && !n.app && !n.link) defs.push({ id: 'summary', label: 'Summary', build: summary });
      if (!fixed && !n.briefcase && !n.app && briefcaseOf(vfs, id)) defs.push({ id: 'sync', label: 'Update Status', build: syncing });
      const t = tabs(defs, { label: win.title }), ok = h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: async () => { if (await commit()) done(null); } }, 'OK');
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } });
      win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, ok, h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel'), fixed && !runs && !shareable ? null : apply));
      if (tab) t.show(tab);
    },
  });
}

/** One sheet for several items. A box that is neither on nor off leaves each of them as it is. */
export function showManyProperties(os, ids) {
  const { vfs, dialogs } = os, list = ids.map((i) => vfs.get(i)).filter(Boolean); if (!list.length) return;
  const walk = (n) => (n.type === 'folder' ? vfs.children(n.id).reduce((a, k) => { const c = walk(k); return [a[0] + c[0], a[1] + c[1]]; }, [0, 1]) : [1, 0]), [f, d] = list.map(walk).reduce((a, c) => [a[0] + c[0], a[1] + c[1]]);
  const all = (fn, one, many) => { const set = new Set(list.map(fn)); return set.size === 1 ? one([...set][0]) : many; }, fixed = list.some((n) => n.system || vfs.isInside(n.id, TRASH)), row = (k, v) => h('div', { class: 'prop-row' }, h('dt', null, k), h('dd', null, v));
  dialogs.modal({ title: `${list[0].name}, ... Properties`, width: 372, height: 0, owner: null, build(win, done) {
    const boxes = {}, flag = (k, label) => { const on = list.filter((n) => n[k]).length, c = boxes[k] = h('input', { type: 'checkbox', checked: on === list.length }); c.indeterminate = on > 0 && on < list.length; c.addEventListener('change', () => { apply.disabled = false; }); return h('label', { class: 'check-row' }, c, ` ${label}`); };
    const apply = h('button', { type: 'button', class: 'btn', disabled: true, onclick: () => commit() }, 'Apply');
    const commit = () => { if (apply.disabled) return; const set = Object.fromEntries(Object.entries(boxes).filter(([, c]) => !c.indeterminate).map(([k, c]) => [k, c.checked])); for (const n of list) if (vfs.has(n.id)) vfs.setAttrs(n.id, set); apply.disabled = true; };
    const sheet = () => h('div', { class: 'prop-sheet' }, h('div', { class: 'prop-head' }, icon('documents', 32), h('strong', null, `${f} File${f === 1 ? '' : 's'}, ${d} Folder${d === 1 ? '' : 's'}`)),
      h('dl', null, row('Type:', all(kindOf, (v) => `All of type ${v}`, 'Multiple Types')), row('Location:', all((n) => n.parent, (v) => `All in ${vfs.path(v)}`, 'Various Folders')), row('Size:', formatBytes(list.reduce((a, n) => a + vfs.size(n.id), 0)))),
      fixed ? null : h('div', { class: 'prop-row prop-attrs' }, h('span', null, 'Attributes:'), h('span', null, flag('readOnly', 'Read-only'), flag('hidden', 'Hidden'))));
    const t = tabs([{ id: 'general', label: 'General', build: sheet }], { label: win.title });
    win.body.append(t.strip, t.panel, h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => { commit(); done(null); } }, 'OK'), h('button', { type: 'button', class: 'btn', onclick: () => done(null) }, 'Cancel'), fixed ? null : apply));
  } });
}
