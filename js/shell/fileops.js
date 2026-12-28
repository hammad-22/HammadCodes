// What can be done to files, shared by the desktop, Explorer and the Recycle Bin.
import { launch, appForFile, getApp, isZip, openers } from '../core/registry.js';
import { TRASH, ROOT, extOf } from '../core/vfs.js';
import { play } from '../core/sound.js';
import { showProperties, showManyProperties } from './properties.js';
import { chooseProgram, setAlways } from './openwith.js';
import { formatBytes, formatDate, h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { openZip, packNodes, zipContent, zipName } from '../core/zip-files.js';
import { folderTree } from '../apps/explorer-parts.js';
import { icon } from '../core/icons.js';
import { briefcaseOf, plan, settle, tie } from '../core/briefcase.js';

const MANY = 12; // from this many items on, the work shows how far it is

export function createFileOps(os) {
  const { vfs, dialogs } = os;
  let clipboard = null; // { op: 'cut' | 'copy', ids }

  /** Runs a change and shows any file system error as a dialog. */
  const attempt = async (title, fn) => {
    try { return await fn(); } catch (err) {
      if (err.name !== 'VfsError') throw err;
      await dialogs.error(err.message, title);
      return null;
    }
  };
  // What Undo can take back, newest last. Each step says what it did and how to reverse it.
  const steps = [];
  const did = (verb, back) => { steps.push({ verb, back }); if (steps.length > 20) steps.shift(); };
  vfs.on('change', ({ ids }) => { if (!ids) steps.length = 0; }); // the whole disk was replaced
  const label = (nodes) => (nodes.length === 1 ? `"${nodes[0].name}"` : `these ${nodes.length} items`);
  const live = (ids) => ids.map((id) => vfs.get(id)).filter(Boolean);
  /**
   * Does one item after another until each() answers false. Many items get a window that
   * says how far it is and can stop it, and the page stays usable meanwhile.
   */
  async function steadily(verb, nodes, { owner, to }, each) {
    if (nodes.length < MANY) { for (const n of nodes) if ((await each(n)) === false) break; return; }
    let stopped = false, win;
    const name = h('p', { class: 'copying-name' }), count = h('p', { role: 'status' }), bar = h('progress', { max: nodes.length, value: 0, 'aria-label': `${verb} files` });
    dialogs.modal({ title: `${verb}...`, owner, width: 350, className: 'copying', modeless: true, build(w, done) {
      win = w;
      w.body.append(h('div', { class: 'copying-art', 'aria-hidden': 'true' }, icon('folder-open', 32), h('span', { class: 'copying-page' }, icon('file', 16)), icon(to === TRASH ? 'recycle' : to ? 'folder-open' : 'delete', 32)),
        name, h('p', { class: 'copying-name' }, to ? `To "${to === TRASH ? 'Recycle Bin' : vfs.get(to).name}"` : 'These items will be gone for good'), h('div', { class: 'copying-row' }, bar, dialogs.button('Cancel', () => done(null), { 'data-autofocus': '' })), count);
    } }).then(() => { stopped = true; });
    const rest = Math.ceil(nodes.length / 60);
    for (const [i, n] of nodes.entries()) {
      name.textContent = n.name; bar.value = i; count.textContent = `${i} of ${nodes.length} items`;
      if (i % rest === 0) await new Promise((r) => { setTimeout(r, 16); });
      if (stopped || (await each(n)) === false) break;
    }
    if (!win.closed) win.destroy();
  }

  const ops = {
    get clipboard() { return clipboard; },

    open(node, opts = {}) {
      if (!node || !vfs.has(node.id)) return;
      if (vfs.isInside(node.id, TRASH) && node.id !== TRASH) { ops.properties(node.id); return; }
      if (node.type === 'folder') {
        if (opts.navigate) opts.navigate(node.id); else launch('explorer', { folder: node.id });
        return;
      }
      if (node.app) {
        if (!getApp(node.app.id)) { dialogs.error(`The item "${node.name}" refers to a program that is not installed.`, 'Problem with Shortcut'); return; }
        launch(node.app.id, node.app.args || {});
        return;
      }
      if (extOf(node.name) === 'sys') { os.shell.crash(); return; }
      const app = appForFile(node.name);
      if (app) launch(app.id, { file: node.id }); else ops.openWith(node);
    },
    async openWith(node) {
      if (!openers(node.name, node.content).length) { dialogs.alert({ title: node.name, icon: 'info', text: 'Windows does not know how to open this kind of file.' }); return; }
      const got = await chooseProgram(os, node); if (!got || !vfs.has(node.id)) return;
      if (got.always) setAlways(node.name, got.id);
      launch(got.id, { file: node.id });
    },
    /** The Open With part of a file's menu. */
    openWithMenu(node) {
      const list = openers(node.name, node.content), choose = { label: '&Choose Program...', action: () => ops.openWith(node) };
      return list.length > 1 ? { label: 'Open Wit&h', items: [...list.map((a) => ({ label: a.name, icon: a.icon, action: () => launch(a.id, { file: node.id }) })), { sep: true }, choose] } : { ...choose, label: 'Open Wit&h...', disabled: !list.length };
    },
    edit(node) { launch('notepad', { file: node.id }); },

    newFolder: (parent) => attempt('New Folder', () => vfs.mkdir(parent, 'New Folder', { unique: true })),
    newRich: (parent) => attempt('New Rich Text Document', () => vfs.create(parent, { name: 'New Rich Text Document.rtf', content: '{\\rtf1\\ansi }' }, { unique: true })),
    newText: (parent) => attempt('New Text Document', () => vfs.create(parent, { name: 'New Text Document.txt', content: '' }, { unique: true })),
    newZip: (parent) => attempt('New Compressed Folder', () => vfs.create(parent, { name: 'New Compressed (zipped) Folder.zip', content: zipContent([]) }, { unique: true })),
    newBriefcase: (parent) => attempt('New Briefcase', () => { const n = vfs.mkdir(parent, 'New Briefcase', { unique: true }); vfs.mark([[n.id, { briefcase: 'new' }]]); return vfs.get(n.id); }),
    /** Shows what would be brought up to date in a briefcase, or says that nothing has to be. */
    async updateBriefcase(ids, owner) {
      const root = ids.length && briefcaseOf(vfs, ids[0]); if (!root) return;
      if (plan(vfs, ids).length) { launch('briefcase', { ids }); return; }
      const whole = ids[0] === root, n = vfs.get(ids[0]), orphan = !whole && ids.length === 1 && !n.twin && n.type === 'file';
      await dialogs.alert({ title: `Update ${vfs.get(root).name}`, owner, icon: 'info', text: whole ? (vfs.children(root).length ? `All files in "${n.name}" are up-to-date.` : `"${n.name}" is empty. Drag or copy files into it first.`) : orphan ? `"${n.name}" is an orphan. It has no original outside the Briefcase, so there is nothing to update.` : `${ids.length === 1 ? `"${n.name}" is` : 'The selected files are'} up-to-date.` });
    },
    /** True when dragging these here makes copies that can be updated later. */
    syncsInto: (ids, parent) => { const root = vfs.has(parent) && briefcaseOf(vfs, parent); return !!root && !vfs.isInside(root, TRASH) && !ids.some((id) => vfs.get(id)?.briefcase || briefcaseOf(vfs, id) === root); },
    /** Undo cannot go back past an update. */
    forget() { steps.length = 0; },
    /** Send To > Compressed (zipped) Folder: packs copies beside the first item. */
    async zip(ids) {
      const nodes = live(ids); if (!nodes.length) return null;
      try {
        const { entries, left } = await packNodes(vfs, nodes.map((n) => n.id));
        if (!entries.length) { await dialogs.error('Shortcuts cannot be put in a Compressed (zipped) Folder.', 'Compressed (zipped) Folders'); return null; }
        const made = vfs.create(nodes[0].parent, { name: zipName(vfs, [nodes[0].id]), content: zipContent(entries) }, { unique: true });
        os.announce(`${made.name} was created.`);
        if (left) os.notify({ title: 'Compressed (zipped) Folders', icon: 'zip', text: `${left} shortcut${left === 1 ? ' was' : 's were'} left out of "${made.name}".` });
        return made;
      } catch (err) { if (!['ZipError', 'VfsError'].includes(err.name)) throw err; await dialogs.error(err.message, 'Compressed (zipped) Folders'); return null; }
    },
    sendMenu: (ids, after = () => {}) => [
      { label: '&Compressed (zipped) Folder', icon: 'zip', action: async () => after(await ops.zip(ids)) },
      { label: '&Desktop (create shortcut)', icon: 'desktop', disabled: ids.length !== 1, action: () => ops.shortcutTo(ids[0]) },
      { label: '&My Documents', icon: 'documents', disabled: live(ids).every((n) => n.parent === 'documents' || vfs.isInside('documents', n.id)), action: () => ops.transfer(ids, 'documents', 'copy') },
      ...vfs.children('desktop').filter((n) => n.briefcase).map((n) => ({ label: n.name.replace(/&/g, '&&'), icon: 'briefcase', disabled: !ops.syncsInto(ids, n.id), action: () => ops.transfer(ids, n.id, 'copy') })),
    ],
    shortcutsIn: async (ids, parent) => { for (const id of ids) if (!(await ops.shortcutTo(id, parent))) break; },
    shortcutTo: (id, parent = 'desktop') => attempt('Create Shortcut', () => {
      const pc = id === ROOT && parent === 'desktop', n = pc ? { type: 'folder', name: 'My Computer' } : vfs.get(id);
      const app = n.type === 'folder' ? { id: 'explorer', args: { folder: pc ? 'computer' : id } } : n.app || { id: appForFile(n.name)?.id || 'notepad', args: { file: id } };
      return vfs.create(parent, { name: `${settings.get('shortcutPrefix') ? 'Shortcut to ' : ''}${n.name}`.slice(0, 200), app, link: true }, { unique: true });
    }),

    cut(ids) { clipboard = { op: 'cut', ids: [...ids] }; os.bus.emit('clipboard'); },
    copy(ids) { clipboard = { op: 'copy', ids: [...ids] }; os.bus.emit('clipboard'); },
    canPaste: (parent) => !!clipboard && live(clipboard.ids).length > 0 && vfs.has(parent) && !vfs.isInside(parent, TRASH),
    /** Shortcuts to what was copied, instead of copies. */
    canLink: (parent) => clipboard?.op === 'copy' && ops.canPaste(parent),
    pasteLinks: (parent) => ops.shortcutsIn(live(clipboard.ids).map((n) => n.id), parent),
    async paste(parent) {
      if (!ops.canPaste(parent)) return [];
      const { op, ids } = clipboard;
      if (op === 'cut') clipboard = null;
      const made = await ops.transfer(ids, parent, op === 'cut' ? 'move' : 'copy');
      os.bus.emit('clipboard');
      return made;
    },
    /** Moves or copies, asking before anything with the same name is replaced. */
    async transfer(ids, parent, op, { owner } = {}) {
      if (isZip(vfs.get(parent))) return ops.addToZip(ids, parent);
      const out = [], from = new Map(), bin = parent === TRASH, answer = { all: false }; let merged = false;
      const verb = op === 'move' ? 'Move' : 'Copy', ties = op === 'copy' && ops.syncsInto(ids, parent), act = (id, to) => { if (op === 'move') return vfs.move(id, to); const made = vfs.copy(id, to); if (ties) tie(vfs, id, made.id); return made; };
      /** True to go on, false to leave this one, null to stop. */
      const ask = async (n, old) => {
        if (answer.all) return true;
        const folder = n.type === 'folder', many = ids.length > 1 || folder;
        const a = await dialogs.confirm({ title: `Confirm ${folder ? 'Folder' : 'File'} Replace`, icon: 'question', owner, cancel: 'cancel',
          text: folder ? `This folder already contains a folder named "${old.name}".\n\nIf the files in the existing folder have the same name as files in the folder you are ${op === 'move' ? 'moving' : 'copying'}, they will be replaced. Do you still want to ${op === 'move' ? 'move' : 'copy'} the folder?` : `This folder already contains a file named "${old.name}".\n\nWould you like to replace the existing file\n    ${formatBytes(vfs.size(old.id))}, modified ${formatDate(old.modified)}\n\nwith this one?\n    ${formatBytes(vfs.size(n.id))}, modified ${formatDate(n.modified)}`,
          buttons: [{ label: '&Yes', value: 'yes' }, ...(many ? [{ label: 'Yes to &All', value: 'all' }] : []), { label: '&No', value: 'no' }, ...(many ? [{ label: 'Cancel', value: 'cancel' }] : [])] });
        if (a === 'all') answer.all = true;
        return a === 'cancel' ? null : a !== 'no';
      };
      const one = async (id, to) => {
        const n = vfs.get(id); if (!n) return true;
        const old = !bin && n.parent !== to && !vfs.isInside(to, id) ? vfs.childNamed(to, n.name) : null;
        if (old && old.type === n.type && old.id !== id) {
          const go = await ask(n, old); if (go === null) return false; if (!go) return true;
          merged = true;
          if (n.type === 'folder') { for (const k of vfs.children(id)) if (!(await one(k.id, old.id))) return false; if (op === 'move' && !vfs.children(id).length) vfs.remove(id); out.push(old.id); return true; }
          vfs.remove(old.id);
        }
        const r = act(id, to); if (op === 'move' && !from.has(r.id)) from.set(r.id, { parent: n.parent, name: n.name }); if (to === parent) out.push(r.id); return true;
      };
      await steadily(bin ? 'Deleting' : op === 'move' ? 'Moving' : 'Copying', live(ids), { owner, to: parent }, async (n) => !!(await attempt(verb, () => one(n.id, parent))));
      if (ties) settle(vfs, out);
      if (merged) steps.length = 0; // what was replaced is gone, so there is no way back
      else if (out.length && bin) did('Delete', () => { for (const id of out) if (vfs.get(id)?.parent === TRASH) vfs.restore(id); });
      else if (out.length && op === 'move') { const moved = out.filter((id) => from.get(id)?.parent !== parent); if (moved.length) did('Move', () => { for (const id of moved) { const f = from.get(id); if (vfs.has(id) && vfs.has(f.parent)) { vfs.move(id, f.parent); if (vfs.get(id).name !== f.name && !vfs.childNamed(f.parent, f.name)) vfs.rename(id, f.name); } } }); }
      else if (out.length) did('Copy', () => { for (const id of out) if (vfs.has(id)) vfs.remove(id); });
      if (parent === TRASH && out.length) play('recycle');
      return out;
    },

    /** Copy or Move to a folder picked from a tree. Resolves with the new ids. */
    async sendTo(ids, op, owner) {
      const nodes = live(ids);
      if (!nodes.length) return [];
      const verb = op === 'move' ? 'Move' : 'Copy';
      const start = vfs.isInside(nodes[0].parent, TRASH) ? 'documents' : nodes[0].parent;
      const parent = await ops.pickFolder({ title: `${verb} Items`, verb, start, owner, text: `Select the place where you want to ${verb.toLowerCase()} ${label(nodes)}. Then click the ${verb} button.`, allow: (at) => !nodes.some((n) => vfs.isInside(at, n.id)) && !(op === 'move' && nodes.every((n) => n.parent === at)) });
      return parent ? ops.transfer(ids, parent, op) : [];
    },
    /** A tree to pick a folder from. Resolves with its id, or null. */
    pickFolder({ title, verb, text, start, owner, allow = () => true }) {
      let at = start;
      return dialogs.modal({
        title, owner, width: 330, className: 'send-to',
        build(win, done) {
          const allowed = () => vfs.has(at) && !vfs.isInside(at, TRASH) && allow(at);
          const ok = dialogs.button(verb === 'OK' ? verb : `&${verb}`, () => done(at)), make = dialogs.button('Make &New Folder', async () => { const n = await ops.newFolder(at); if (n) { choose(n.id); tree.render(); tree.el.focus(); } });
          const choose = (id) => { at = id; ok.disabled = !allowed(); make.disabled = !vfs.has(at) || vfs.isInside(at, TRASH); };
          const tree = folderTree(os, { at: () => at, go: (id) => { choose(id); tree.mark(); } });
          tree.el.dataset.autofocus = '';
          choose(at); tree.reveal(at);
          win.body.append(h('p', null, text), tree.el, h('div', { class: 'button-row' }, make, h('span', { class: 'spring' }), ok, dialogs.button('Cancel', () => done(null))));
          win.scope.on(tree.el, 'keydown', (e) => { if (e.key === 'Enter' && !ok.disabled) { e.preventDefault(); done(at); } });
        },
      });
    },

    get undoLabel() { return steps.length ? `Undo ${steps.at(-1).verb}` : 'Undo'; },
    canUndo: () => steps.length > 0,
    async undo() { const s = steps.pop(); if (s) await attempt(`Undo ${s.verb}`, s.back); },
    async addToZip(ids, id) {
      try {
        const zip = vfs.get(id), nodes = live(ids).filter((n) => n.id !== id && !vfs.isInside(id, n.id)), { entries } = await packNodes(vfs, nodes.map((n) => n.id));
        if (!entries.length) { await dialogs.error('Shortcuts cannot be put in a Compressed (zipped) Folder.', 'Compressed (zipped) Folders'); return []; }
        const had = openZip(zip), names = new Set(entries.map((e) => e.path.toLowerCase())), clash = had.filter((e) => !e.dir && names.has(e.path.toLowerCase()));
        if (clash.length && !(await dialogs.confirm({ title: 'Confirm File Replace', icon: 'question', text: `"${zip.name}" already contains ${clash.length === 1 ? `a file named "${clash[0].path.split('/').pop()}"` : `${clash.length} of these files`}.\n\nWould you like to replace ${clash.length === 1 ? 'it' : 'them'}?` }))) return [];
        const old = zip.content; vfs.update(id, zipContent([...had.filter((e) => !names.has(e.path.toLowerCase())), ...entries]));
        did('Copy', () => { if (vfs.has(id)) vfs.update(id, old); }); os.announce(`Added to ${zip.name}.`); return [id];
      } catch (err) { if (!['ZipError', 'VfsError'].includes(err.name)) throw err; await dialogs.error(err.message, 'Compressed (zipped) Folders'); return []; }
    },

    /** Delete key: to the Recycle Bin, or for good with Shift or from inside the bin. */
    async remove(ids, { forever = false } = {}) {
      const nodes = live(ids);
      if (!nodes.length) return false;
      const inBin = nodes.every((n) => vfs.isInside(n.id, TRASH));
      if (forever || inBin || settings.get('binBypass')) {
        if (nodes.some((n) => n.system)) { await dialogs.error(`Cannot delete ${label(nodes)}. It is a system item.`, 'Error Deleting File'); return false; }
        if (!(await dialogs.confirm({ title: 'Confirm File Delete', icon: 'warning', text: nodes.length === 1 && nodes[0].type === 'folder' ? `Are you sure you want to remove the folder ${label(nodes)} and delete all its contents?` : `Are you sure you want to permanently delete ${label(nodes)}?` }))) return false;
        let gone = 0;
        await steadily('Deleting', live(ids), {}, async (n) => { if (!vfs.has(n.id)) return true; const ok = await attempt('Error Deleting File', () => { vfs.remove(n.id); return true; }); if (ok) gone++; return !!ok; });
        if (gone) play('recycle');
        return gone > 0;
      }
      if (settings.get('confirmDelete') && !nodes.some((n) => n.system)) {
        const one = nodes.length === 1 ? nodes[0] : null, link = one?.app && one.link;
        if (!(await dialogs.confirm({ title: one ? `Confirm ${one.type === 'folder' ? 'Folder' : link ? 'Shortcut' : 'File'} Delete` : 'Confirm Multiple File Delete', icon: 'recycle', text: link ? `Are you sure you want to send the shortcut "${one.name}" to the Recycle Bin?\n\nThis only deletes the shortcut. The program stays on the Start menu.` : one?.type === 'folder' ? `Are you sure you want to remove the folder "${one.name}" and move all its contents to the Recycle Bin?` : `Are you sure you want to send ${label(nodes)} to the Recycle Bin?` }))) return false;
      }
      const gone = [];
      await steadily('Deleting', nodes, { to: TRASH }, async (n) => { if (!vfs.has(n.id)) return true; if ((await attempt('Error Deleting File', () => vfs.trash(n.id))) === null) return false; gone.push(n.id); return true; });
      if (gone.length) { play('recycle'); did('Delete', () => { for (const id of gone) if (vfs.get(id)?.parent === TRASH) vfs.restore(id); }); }
      return gone.length > 0;
    },
    async restore(ids) { for (const n of live(ids)) if (n.parent === TRASH) await attempt('Restore', () => vfs.restore(n.id)); },
    async emptyBin() {
      const n = vfs.children(TRASH).length;
      if (!n) return;
      if (await dialogs.confirm({ title: 'Confirm Multiple File Delete', icon: 'warning', text: n === 1 ? `Are you sure you want to delete "${vfs.children(TRASH)[0].name}"?` : `Are you sure you want to delete these ${n} items?` })) { vfs.emptyTrash(); play('recycle'); }
    },

    /** Returns null on success or an error message for the inline editor. */
    rename(id, name) { try { const was = vfs.get(id)?.name; vfs.rename(id, name); did('Rename', () => { if (vfs.has(id)) vfs.rename(id, was); }); return null; } catch (err) { if (err.name !== 'VfsError') throw err; return err.message; } },

    /** One item's sheet, or one for several. */
    properties: (id, tab) => { const list = [id].flat(); if (list.length > 1) showManyProperties(os, list); else if (list[0] === TRASH) launch('binprops'); else showProperties(os, list[0], tab); },

    newMenu: (parent, after) => [
      { label: '&Folder', icon: 'folder', action: async () => after(await ops.newFolder(parent)) },
      { label: '&Shortcut', icon: 'link', action: () => launch('addshortcut', { parent }) }, { sep: true },
      { label: '&Briefcase', icon: 'briefcase', disabled: !!briefcaseOf(vfs, parent), action: async () => after(await ops.newBriefcase(parent)) },
      { label: '&Rich Text Document', icon: 'doc', action: async () => after(await ops.newRich(parent)) },
      { label: '&Text Document', icon: 'text', action: async () => after(await ops.newText(parent)) },
      { label: '&Compressed (zipped) Folder', icon: 'zip', action: async () => after(await ops.newZip(parent)) },
    ],
    label, attempt, ROOT, TRASH,
  };
  return ops;
}
