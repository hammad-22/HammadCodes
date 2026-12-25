// The Create Shortcut wizard, from New > Shortcut.
import { register, appForFile } from '../core/registry.js';
import { h } from '../core/util.js';
import { wizard } from '../core/wizard.js';
import { findTarget } from './system.js';
import { normalizeUrl } from '../core/web-address.js';

register({
  id: 'addshortcut', name: 'Create Shortcut', icon: 'link', category: null, width: 480, height: 350, minWidth: 300, minHeight: 320, resizable: false, single: true,
  open(win, args, os) {
    const { vfs } = os, parent = vfs.has(args.parent) ? args.parent : 'desktop'; let target = null;
    const where = h('input', { class: 'field', type: 'text', id: `sc-w-${win.id}`, maxLength: 500, autocomplete: 'off', spellcheck: false }), name = h('input', { class: 'field', type: 'text', id: `sc-n-${win.id}`, maxLength: 60, autocomplete: 'off' }), err = h('p', { class: 'hint', role: 'alert' });
    const browse = h('button', { type: 'button', class: 'btn', onclick: async () => { const r = await os.dialogs.file({ mode: 'open', title: 'Browse', owner: win }); if (r) where.value = vfs.path(r.node.id); } }, 'Browse...');
    wizard(win, [
      () => { err.textContent = ''; return { body: [h('h2', null, 'What do you want the shortcut to open?'), h('p', null, 'It can be a program, a file, a folder or a web address.'), h('label', { for: where.id }, 'Type the location of the item:'), where, h('div', { class: 'tour-try' }, browse), h('p', { class: 'hint' }, 'For example: paint, or C:\\Hammad\\My Documents'), err], ok: () => {
        const found = findTarget(os, where.value); if (!found || (found.url && !normalizeUrl(found.url))) { err.textContent = `Windows cannot find "${where.value.trim()}".`; where.focus(); return false; }
        if (JSON.stringify(found) !== JSON.stringify(target)) name.value = found.app?.name || found.node?.name || new URL(normalizeUrl(found.url)).hostname.replace(/^www\./, '');
        target = found; return true;
      } }; },
      () => { err.textContent = ''; return { body: [h('h2', null, 'Select a title for the program'), h('label', { for: name.id }, 'Type a name for this shortcut:'), name, h('p', { class: 'hint' }, 'Click Finish to create the shortcut.'), err], ok: () => {
        const n = name.value.trim(), { app, node, url } = target;
        try {
          if (!n) throw new Error('Type a name.');
          if (url) vfs.create(parent, { name: `${n.replace(/\.url$/i, '')}.url`, content: normalizeUrl(url) });
          else vfs.create(parent, { name: n, link: true, app: app ? { id: app.id } : node.type === 'folder' ? { id: 'explorer', args: { folder: node.id } } : node.app || { id: appForFile(node.name)?.id || 'notepad', args: { file: node.id } } });
          return true;
        } catch (e) { err.textContent = e.message; name.focus(); return false; }
      } }; },
    ], () => {});
  },
});
