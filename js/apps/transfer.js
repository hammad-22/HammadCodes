// Files and Settings Transfer Wizard.
import { register } from '../core/registry.js';
import { h, download, pickFiles, formatBytes, formatDate } from '../core/util.js';
import { storage } from '../core/storage.js';
import { wizard, radio } from '../core/wizard.js';
import { savePoint } from '../core/restore.js';
import { pack, unpack, apply, countFiles } from '../core/transfer.js';

register({
  id: 'transfer', name: 'Files and Settings Transfer Wizard', icon: 'transfer', category: 'System', width: 500, height: 380, minWidth: 300, minHeight: 340, resizable: false, single: true, keywords: 'migrate move backup export import migwiz computer',
  open(win, args, os) {
    let mode = 'old', what = 'both', file = null;
    const parts = () => pack(what === 'settings' ? null : os.vfs.toJSON(), what === 'files' ? null : storage.read('settings', {}));
    const start = () => ({ body: [h('h2', null, 'Files and Settings Transfer'), h('p', null, 'This wizard moves your documents, pictures and settings to Windows in another browser or on another computer.'), h('p', null, 'Which computer is this?'), radio(`tm${win.id}`, 'old', 'Old computer: save my files and settings to a file', mode === 'old', (v) => { mode = v; }), radio(`tm${win.id}`, 'new', 'New computer: use a file that I saved before', mode === 'new', (v) => { mode = v; })] });
    const second = () => (mode === 'old' ? {
      body: [h('h2', null, 'What do you want to transfer?'), ...[['both', 'Both files and settings'], ['files', 'Files only'], ['settings', 'Settings only']].map(([v, t]) => radio(`tw${win.id}`, v, t, what === v, (x) => { what = x; })), h('p', null, 'The file goes to your downloads. Anyone who has it can read what is in it, so keep it to yourself.')],
    } : {
      body: (() => {
        const said = h('p', { role: 'status' }, file ? told() : 'No file selected.');
        const browse = async () => { const [f] = await pickFiles('.json,application/json'); if (!f || win.closed) return; try { file = { name: f.name, ...unpack(await f.text()) }; said.textContent = told(); } catch (e) { file = null; said.textContent = 'No file selected.'; os.dialogs.error(e.message, 'Files and Settings Transfer', win); } };
        return [h('h2', null, 'Where is the file?'), h('p', null, 'Choose the file that the wizard saved on your old computer.'), h('button', { type: 'button', class: 'btn', onclick: browse }, 'Browse...'), said];
      })(),
      ok: () => { if (file) return true; os.dialogs.alert({ title: 'Files and Settings Transfer', owner: win, icon: 'info', text: 'Click Browse and choose a transfer file first.' }); return false; },
    });
    const told = () => `${file.name}, saved ${formatDate(file.at)}. It holds ${[file.disk && `${countFiles(file.disk)} files`, file.settings && 'settings'].filter(Boolean).join(' and ')}.`;
    const last = () => (mode === 'old' ? { body: [h('h2', null, 'Ready to save'), h('p', null, `The file will be about ${formatBytes(parts().length)}.`), h('p', null, 'Click Finish to save it. Then open this wizard on the new computer and choose the file there.')] }
      : { body: [h('h2', null, 'Ready to transfer'), h('p', null, h('strong', null, told())), h('p', null, `${file.disk ? 'The files on this Windows' : 'The settings of this Windows'}${file.disk && file.settings ? ' and its settings' : ''} will be replaced. Windows makes a restore point first, so you can go back with System Restore.`), h('p', null, 'Click Finish to begin. Open programs will close.')], ok: bring });
    async function bring() {
      if (!(await os.shell.closeAll(win))) return false;
      const kept = savePoint('Before the transfer', os.vfs.toJSON());
      if (!kept && !(await os.dialogs.confirm({ title: 'Files and Settings Transfer', owner: win, icon: 'warning', text: 'This browser has no room for a restore point, so you could not undo the transfer.\n\nDo you want to continue?' }))) return false;
      if (!apply(file)) { os.dialogs.error('This browser could not save the transferred files.', 'Files and Settings Transfer', win); return false; }
      os.reload('Files and Settings Transfer'); return false; // stay until the page has loaded again
    }
    wizard(win, [start, second, last], () => {
      if (mode !== 'old') return;
      download(`Windows XP transfer ${new Date().toISOString().slice(0, 10)}.json`, new Blob([parts()], { type: 'application/json' }));
      os.notify({ title: 'Files and Settings Transfer', icon: 'transfer', text: 'Your files and settings were saved to one file in your downloads.' });
    });
  },
});
