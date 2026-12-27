// ClipBook Viewer: shows what is on the Clipboard, and saves or clears it.
import { register, launch } from '../core/registry.js';
import { download, formatBytes, h, readAsDataURL } from '../core/util.js';
import { icon } from '../core/icons.js';

const NAME = 'ClipBook Viewer';
register({
  id: 'clipbrd', name: NAME, icon: 'paste', category: 'System', width: 460, height: 340, minWidth: 300, minHeight: 220, single: true, keywords: 'clipboard copy paste clipbrd contents',
  open(win, args, os) {
    const { vfs, dialogs, files } = os; let has = null, busy = false;
    const view = h('div', { class: 'clip-view scroll', tabIndex: 0, role: 'region', 'aria-label': 'Clipboard contents', 'data-autofocus': '' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span')), say = (t) => { status.firstChild.textContent = t; };
    const button = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 16));
    const cut = () => { const c = files.clipboard; return c && c.ids.map((id) => vfs.get(id)).filter(Boolean); };
    function draw() {
      const own = cut();
      const mine = own?.length ? h('section', null, h('h3', null, files.clipboard.op === 'cut' ? 'Files waiting to be moved' : 'Files waiting to be copied'), h('ul', null, own.map((n) => h('li', null, vfs.path(n.id))))) : null;
      view.replaceChildren(...[mine, has?.src ? h('img', { src: has.src, alt: 'The picture on the Clipboard' }) : has?.text ? h('pre', null, has.text) : h('p', { class: 'empty-note' }, has ? 'The Clipboard is empty.' : 'Click Show Clipboard to look at it. Your browser may ask first.')].filter(Boolean));
    }
    /** Browsers only let a page look when someone asks for it, and often ask themselves. */
    async function look() {
      if (busy) return; busy = true;
      try {
        const [it] = await navigator.clipboard.read(), kind = it?.types.find((t) => t.startsWith('image/')), text = it?.types.includes('text/plain') ? await (await it.getType('text/plain')).text() : '';
        if (win.closed) return; has = {}; if (text) { has = { text }; say(`Text, ${text.length} character${text.length === 1 ? '' : 's'}`); } else if (kind) { const b = await it.getType(kind); has = { src: await readAsDataURL(b), blob: b }; say(`Picture, ${formatBytes(b.size)}`); } else say('Empty');
      } catch { if (win.closed) return; has = null; say('Not shown'); dialogs.alert({ title: NAME, owner: win, icon: 'info', text: 'Your browser did not let Windows look at the Clipboard. You can still press Ctrl+V or Command+V in this window to show it.' }); } finally { busy = false; }
      if (!win.closed) draw();
    }
    win.scope.on(win.el, 'paste', async (e) => { e.preventDefault(); const f = [...e.clipboardData.files].find((q) => q.type.startsWith('image/')), text = e.clipboardData.getData('text/plain'); has = text ? { text } : f ? { src: await readAsDataURL(f), blob: f } : {}; if (win.closed) return; say(text ? `Text, ${text.length} characters` : f ? `Picture, ${formatBytes(f.size)}` : 'Empty'); draw(); });
    async function saveAs() {
      if (!has?.text && !has?.src) return; const pic = !!has.src, r = await dialogs.file({ mode: 'save', owner: win, folder: pic ? 'pictures' : 'documents', name: pic ? 'Clipboard.png' : 'Clipboard.txt', filters: [pic ? { label: 'PNG (*.png)', exts: ['png'] } : { label: 'Text Documents (*.txt)', exts: ['txt'] }], defaultExt: pic ? 'png' : 'txt' });
      if (r && !win.closed) try { vfs.write(r.parent, r.name, has.src || has.text); } catch (err) { dialogs.error(err.message, NAME, win); }
    }
    async function clear() {
      if (!(await dialogs.confirm({ title: NAME, owner: win, icon: 'question', text: 'Clear the contents of the Clipboard?\n\nThis is the Clipboard of your own computer too.', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }] })) || win.closed) return;
      try { await navigator.clipboard.writeText(''); has = {}; say('Empty'); draw(); } catch { dialogs.error('Your browser did not allow it.', NAME, win); }
    }
    const some = () => !!(has?.text || has?.src);
    win.setMenu(() => [
      { label: '&File', items: [{ label: '&Save As...', disabled: !some(), action: saveAs }, { label: '&Download a copy', disabled: !some(), action: () => download(has.src ? 'Clipboard.png' : 'Clipboard.txt', has.blob || new Blob([has.text], { type: 'text/plain' })) }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Edit', items: [{ label: '&Delete', shortcut: 'Del', disabled: !some(), action: clear }] },
      { label: '&View', items: [{ label: '&Show Clipboard', shortcut: 'F5', action: look }] },
      { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help') }] },
    ]);
    win.keys({ F5: look, Delete: () => some() && clear() }); win.scope.on(os.bus, 'clipboard', draw);
    win.body.append(h('div', { class: 'toolbar' }, h('button', { type: 'button', class: 'btn small', onclick: look }, 'Show Clipboard'), button('Save As', 'save', saveAs), button('Delete', 'delete', clear)), view, status); draw(); say('Not shown yet');
  },
});
