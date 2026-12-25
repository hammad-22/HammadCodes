// What can be done to files, shared by the desktop, Explorer and the Recycle Bin.
import { isText } from '../core/pictures.js';
import { h, formatBytes, formatDate } from '../core/util.js';
import { icon } from '../core/icons.js';
import { launch, appForFile, iconFor, kindOf, getApp } from '../core/registry.js';
import { TRASH, ROOT, extOf } from '../core/vfs.js';
import { play } from '../core/sound.js';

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

    properties(id) {
      const n = vfs.get(id);
      if (!n) return;
      const row = (k, v) => h('div', { class: 'prop-row' }, h('dt', null, k), h('dd', null, v));
      const count = (nid) => vfs.children(nid).reduce((a, k) => (k.type === 'folder' ? [a[0] + count(k.id)[0], a[1] + 1 + count(k.id)[1]] : [a[0] + 1, a[1]]), [0, 0]);
      dialogs.modal({
        title: `${n.name} Properties`, width: 340, owner: null,
        build(win, done) {
          const c = n.type === 'folder' ? count(id) : null;
          win.body.append(h('div', { class: 'prop-sheet' },
            h('div', { class: 'prop-head' }, icon(iconFor(n), 32), h('strong', null, n.name)),
            h('dl', null,
              row('Type:', kindOf(n)),
              row('Location:', n.parent ? vfs.path(n.parent) : 'My Computer'),
              row('Size:', formatBytes(vfs.size(id))),
              c ? row('Contains:', `${c[0]} file${c[0] === 1 ? '' : 's'}, ${c[1]} folder${c[1] === 1 ? '' : 's'}`) : null,
              n.app ? row('Opens:', getApp(n.app.id)?.name || 'Unknown') : null,
              n.from ? row('Original location:', n.from.path) : null,
              row('Created:', formatDate(n.created)), row('Modified:', formatDate(n.modified)))),
          h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(null) }, 'OK')));
        },
      });
    },

    newMenu: (parent, after) => [
      { label: '&Folder', icon: 'folder', action: async () => after(await ops.newFolder(parent)) },
      { label: '&Text Document', icon: 'text', action: async () => after(await ops.newText(parent)) },
    ],
    label, attempt, ROOT, TRASH,
  };
  return ops;
}
