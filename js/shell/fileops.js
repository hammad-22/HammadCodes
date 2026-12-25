// What can be done to files, shared by the desktop, Explorer and the Recycle Bin.
import { isText } from '../core/pictures.js';
import { launch, appForFile, getApp } from '../core/registry.js';
import { TRASH, ROOT, extOf } from '../core/vfs.js';
import { play } from '../core/sound.js';
import { showProperties } from './properties.js';
import { h } from '../core/util.js';
import { folderTree } from '../apps/explorer-parts.js';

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
  const label = (nodes) => (nodes.length === 1 ? `"${nodes[0].name}"` : `these ${nodes.length} items`);
  const live = (ids) => ids.map((id) => vfs.get(id)).filter(Boolean);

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
      const text = isText(node.content);
      if (!text) { dialogs.alert({ title: node.name, icon: 'info', text: 'Windows does not know how to open this kind of file.' }); return; }
      if (await dialogs.confirm({ title: 'Open With', text: `Windows does not recognize "${node.name}".\n\nDo you want to open it in Notepad?` })) launch('notepad', { file: node.id });
    },
    edit(node) { launch('notepad', { file: node.id }); },

    newFolder: (parent) => attempt('New Folder', () => vfs.mkdir(parent, 'New Folder', { unique: true })),
    newRich: (parent) => attempt('New Rich Text Document', () => vfs.create(parent, { name: 'New Rich Text Document.rtf', content: '{\\rtf1\\ansi }' }, { unique: true })),
    newText: (parent) => attempt('New Text Document', () => vfs.create(parent, { name: 'New Text Document.txt', content: '' }, { unique: true })),
    shortcutTo: (id) => attempt('Create Shortcut', () => {
      const n = vfs.get(id);
      const app = n.type === 'folder' ? { id: 'explorer', args: { folder: id } } : n.app || { id: appForFile(n.name)?.id || 'notepad', args: { file: id } };
      return vfs.create('desktop', { name: `Shortcut to ${n.name}`.slice(0, 200), app, link: true }, { unique: true });
    }),

    cut(ids) { clipboard = { op: 'cut', ids: [...ids] }; os.bus.emit('clipboard'); },
    copy(ids) { clipboard = { op: 'copy', ids: [...ids] }; os.bus.emit('clipboard'); },
    canPaste: (parent) => !!clipboard && live(clipboard.ids).length > 0 && vfs.has(parent) && !vfs.isInside(parent, TRASH),
    async paste(parent) {
      if (!ops.canPaste(parent)) return [];
      const { op, ids } = clipboard;
      if (op === 'cut') clipboard = null;
      const made = await ops.transfer(ids, parent, op === 'cut' ? 'move' : 'copy');
      os.bus.emit('clipboard');
      return made;
    },
    async transfer(ids, parent, op) {
      const out = [];
      for (const n of live(ids)) {
        const r = await attempt(op === 'move' ? 'Move' : 'Copy', () => (op === 'move' ? vfs.move(n.id, parent) : vfs.copy(n.id, parent)));
        if (r) out.push(r.id); else break;
      }
      if (parent === TRASH && out.length) play('recycle');
      return out;
    },

    /** Copy or Move to a folder picked from a tree. Resolves with the new ids. */
    async sendTo(ids, op, owner) {
      const nodes = live(ids);
      if (!nodes.length) return [];
      const verb = op === 'move' ? 'Move' : 'Copy';
      let at = vfs.isInside(nodes[0].parent, TRASH) ? 'documents' : nodes[0].parent;
      const parent = await dialogs.modal({
        title: `${verb} Items`, owner, width: 330, className: 'send-to',
        build(win, done) {
          const allowed = () => vfs.has(at) && !vfs.isInside(at, TRASH) && !nodes.some((n) => vfs.isInside(at, n.id)) && !(op === 'move' && nodes.every((n) => n.parent === at));
          const ok = dialogs.button(`&${verb}`, () => done(at)), make = dialogs.button('Make &New Folder', async () => { const n = await ops.newFolder(at); if (n) { choose(n.id); tree.render(); tree.el.focus(); } });
          const choose = (id) => { at = id; ok.disabled = !allowed(); make.disabled = !vfs.has(at) || vfs.isInside(at, TRASH); };
          const tree = folderTree(os, { at: () => at, go: (id) => { choose(id); tree.mark(); } });
          tree.el.dataset.autofocus = '';
          choose(at); tree.reveal(at);
          win.body.append(h('p', null, `Select the place where you want to ${verb.toLowerCase()} ${label(nodes)}. Then click the ${verb} button.`), tree.el, h('div', { class: 'button-row' }, make, h('span', { class: 'spring' }), ok, dialogs.button('Cancel', () => done(null))));
          win.scope.on(tree.el, 'keydown', (e) => { if (e.key === 'Enter' && !ok.disabled) { e.preventDefault(); done(at); } });
        },
      });
      return parent ? ops.transfer(ids, parent, op) : [];
    },

    /** Delete key: to the Recycle Bin, or for good with Shift or from inside the bin. */
    async remove(ids, { forever = false } = {}) {
      const nodes = live(ids);
      if (!nodes.length) return false;
      const inBin = nodes.every((n) => vfs.isInside(n.id, TRASH));
      if (forever || inBin) {
        if (nodes.some((n) => n.system)) { await dialogs.error(`Cannot delete ${label(nodes)}. It is a system item.`, 'Error Deleting File'); return false; }
        if (!(await dialogs.confirm({ title: 'Confirm File Delete', icon: 'warning', text: `Are you sure you want to permanently delete ${label(nodes)}?` }))) return false;
        for (const n of live(ids)) if ((await attempt('Error Deleting File', () => { vfs.remove(n.id); return true; })) === null) return false;
        play('recycle');
        return true;
      }
      let count = 0;
      for (const n of nodes) { if ((await attempt('Error Deleting File', () => vfs.trash(n.id))) === null) break; count++; }
      if (count) play('recycle');
      return count > 0;
    },
    async restore(ids) { for (const n of live(ids)) if (n.parent === TRASH) await attempt('Restore', () => vfs.restore(n.id)); },
    async emptyBin() {
      const n = vfs.children(TRASH).length;
      if (!n) return;
      if (await dialogs.confirm({ title: 'Confirm Multiple File Delete', icon: 'warning', text: n === 1 ? `Are you sure you want to delete "${vfs.children(TRASH)[0].name}"?` : `Are you sure you want to delete these ${n} items?` })) { vfs.emptyTrash(); play('recycle'); }
    },

    /** Returns null on success or an error message for the inline editor. */
    rename(id, name) { try { vfs.rename(id, name); return null; } catch (err) { if (err.name !== 'VfsError') throw err; return err.message; } },

    properties: (id, tab) => showProperties(os, id, tab),

    newMenu: (parent, after) => [
      { label: '&Folder', icon: 'folder', action: async () => after(await ops.newFolder(parent)) },
      { label: '&Shortcut', icon: 'link', action: () => launch('addshortcut', { parent }) }, { sep: true },
      { label: '&Rich Text Document', icon: 'doc', action: async () => after(await ops.newRich(parent)) },
      { label: '&Text Document', icon: 'text', action: async () => after(await ops.newText(parent)) },
    ],
    label, attempt, ROOT, TRASH,
  };
  return ops;
}
