// A computer of the workgroup from outside: \\COMPUTER\Share. And the wizard that shares a folder.
import { h, formatBytes } from '../core/util.js';
import { launch, iconFor, kindOf, appForFile, isShown, shownName } from '../core/registry.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { services } from '../core/services.js';

import { neighbors } from '../core/neighbors.js';
import { badShareName, canShare, readUnc, serving, setShare, shareNamed, shares, uses } from '../core/shares.js';
import { wizard } from '../core/wizard.js';

/** A neighbor's id by its name, 'me' for this computer, or null. */
const findComputer = (name) => { const all = neighbors(); return [all.name, 'LOCALHOST', '127.0.0.1'].includes(name) ? 'me' : all.list().find((o) => o.name === name)?.id || null; };

export const app = {
  open(win, args, os) {
    const { vfs, files, dialogs } = os, s = win.scope, all = neighbors(), using = uses(); let server = null, computer = '', share = null, at = null, sel = null, held = null, view = 'tiles', done = false; const back = [];
    const addr = h('input', { class: 'field', type: 'text', 'aria-label': 'Address', autocomplete: 'off', spellcheck: false }), list = h('div', { class: 'drives', role: 'listbox', 'aria-label': 'Shared items', tabIndex: 0, 'data-autofocus': '' }), status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span')), said = (t) => { status.firstChild.textContent = t; };
    const tool = (label, ic, fn) => h('button', { type: 'button', class: 'tool-btn', 'aria-label': label, title: label, onclick: fn }, icon(ic, 16)), bBack = tool('Back', 'back', () => { const to = back.pop(); if (to) show(to, true); }), bUp = tool('Up', 'up', () => up());
    const root = () => share && vfs.has(share.id) && shareNamed(vfs, share.name)?.id === share.id ? shareNamed(vfs, share.name) : null, path = () => `\\\\${computer}${share ? `\\${share.name}${vfs.path(at).slice(vfs.path(share.id).length)}` : ''}`;
    const items = () => (!share ? shares(vfs).map((x) => ({ id: x.id, name: x.name, icon: 'folder-shared', note: x.note || 'Share', of: x })) : vfs.children(at).filter(isShown).map((n) => ({ id: n.id, name: shownName(n), icon: iconFor(n), note: n.type === 'folder' ? kindOf(n) : `${kindOf(n)}, ${formatBytes(vfs.size(n.id))}`, node: n }))), one = () => items().find((x) => x.id === sel) || null, may = () => !!share && !!root()?.change;
    /** The window cannot stay: the folder, the share or the computer is gone. */
    async function lost(text) { if (done || win.closed) return; done = true; held?.end(); await dialogs.error(text, computer || 'Network', win); if (!win.closed) win.close(); }
    const still = () => { if (server !== 'me' && !all.list().some((o) => o.id === server)) { lost(`\\\\${computer} is not accessible. The computer has left the workgroup.`); return false; } if (share && (!root() || !vfs.has(at) || !vfs.isInside(at, share.id))) { lost(`${path0()} is not accessible. The network name cannot be found.`); return false; } if (server === 'me' && !serving()) { lost(`\\\\${computer} is not accessible. File sharing is turned off on this computer.`); return false; } return true; };
    const path0 = () => `\\\\${computer}\\${share.name}`;
    function show(to, quiet) {
      if (!quiet && server) back.push({ share, at }); if (back.length > 60) back.shift(); held?.end(); held = null; share = to.share; at = to.at; sel = null; if (!still()) return; if (share) held = using.open(server, { share: share.name, path: vfs.path(at), write: may() }, () => lost(`${computer} closed the connection to ${path0()}.`)); draw(); list.scrollTop = 0; os.announce(path());
    }
    function up() { if (!share) return; if (at === share.id) show({ share: null, at: null }); else show({ share, at: vfs.get(at).parent }); }
    function draw() {
      if (done || !server || !still()) return; const l = items(); if (!l.some((x) => x.id === sel)) sel = l[0]?.id || null;
      win.setTitle(share ? `${at === share.id ? share.name : vfs.get(at).name} on ${computer}` : computer); addr.value = path(); bBack.disabled = !back.length; bUp.disabled = !share;
      list.replaceChildren(h('section', { role: 'presentation' }, h('div', { role: 'presentation' }, l.map((x) => h('div', { class: 'drive', role: 'option', id: `ns${win.id}-${x.id}`, 'aria-selected': String(x.id === sel), dataset: { id: x.id } }, icon(x.icon, 48), h('span', null, h('b', null, x.name), h('small', null, x.note)))))), l.length ? '' : h('p', { class: 'empty-note' }, share ? 'This folder is empty.' : 'This computer shares no folders.')); if (sel) list.setAttribute('aria-activedescendant', `ns${win.id}-${sel}`); else list.removeAttribute('aria-activedescendant');
      said(`${l.length} object${l.length === 1 ? '' : 's'}`); status.lastChild.textContent = !share ? '' : may() ? 'You can change files' : 'Read only';
    }
    function open(x = one()) {
      if (!x || !still()) return; if (x.of) { show({ share: x.of, at: x.id }); return; } const n = x.node; if (n.type === 'folder') { show({ share, at: n.id }); return; }
      const kind = !n.app && appForFile(n.name); if (!kind) { files.open(n); return; } const w = launch(kind.id, { file: n.id }); if (!w?.scope) return;
      const write = may(), free = write ? null : vfs.hold(n.id), u = using.open(server, { share: share.name, path: vfs.path(n.id), file: true, write }, () => { if (!w.closed) w.close(); }); w.scope.add(() => { free?.(); u.end(); });
    }
    const made = (n) => { if (n && !win.closed) { sel = n.id; draw(); } }, attempt = (fn) => { try { return fn(); } catch (err) { if (err.name !== 'VfsError') throw err; dialogs.error(err.message, computer, win); return null; } };
    async function rename() { const x = one(); if (!x?.node) return; const v = await dialogs.prompt({ title: 'Rename', owner: win, text: 'New name:', value: x.node.name, ok: 'OK' }); if (v && !win.closed && may() && vfs.has(x.id)) made(attempt(() => vfs.rename(x.id, v))); }
    const fixed = (x) => !x?.node || !may() || !!x.node.system, remove = async () => { const x = one(); if (fixed(x)) return; if (await dialogs.confirm({ title: 'Confirm Delete', owner: win, icon: 'warning', text: `Are you sure you want to delete "${x.node.name}"?` }) && !win.closed && may() && vfs.has(x.id)) attempt(() => vfs.trash(x.id)); };
    const copy = () => { if (one()) { files.copy([one().id]); said('Copied. Paste it into a folder of your own.'); } }, paste = async () => { if (may() && files.canPaste(at)) { await files.paste(at); draw(); } };
    const itemMenu = () => { const x = one(); return [{ label: '&Open', bold: true, disabled: !x, action: () => open() }, { sep: true }, { label: '&Copy', shortcut: 'Ctrl+C', disabled: !x, action: copy }, { label: 'Copy to &Folder...', disabled: !x, action: () => files.sendTo([x.id], 'copy', win) }, { sep: true }, { label: '&Delete', shortcut: 'Del', disabled: fixed(x), action: remove }, { label: 'Rena&me', shortcut: 'F2', disabled: fixed(x), action: rename }]; };
    const folderMenu = () => [{ label: '&Paste', shortcut: 'Ctrl+V', disabled: !may() || !files.canPaste(at), action: paste }, { label: 'New &Folder', disabled: !may(), action: async () => made(await files.newFolder(at)) }, { label: 'New &Text Document', disabled: !may(), action: async () => made(await files.newText(at)) }];
    const viewItems = () => [['tiles', 'Tile&s'], ['icons', 'Ico&ns']].map(([k, label]) => ({ label, radio: view === k, action: () => { view = list.dataset.view = k; } }));
    list.addEventListener('pointerdown', (e) => { const o = e.target.closest('.drive'); if (o && o.dataset.id !== sel) { sel = o.dataset.id; draw(); } }); list.addEventListener('dblclick', (e) => { if (document.elementFromPoint(e.clientX, e.clientY)?.closest('.drive')) open(); });
    list.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); const on = e.target.closest('.drive') || (e.button !== 2 && sel); os.menu(on ? itemMenu() : [{ label: '&View', items: viewItems }, { label: 'R&efresh', action: draw }, { sep: true }, ...folderMenu()], { x: e.clientX, y: e.clientY }, { label: on ? 'Item' : 'Folder' }); });
    list.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); open(); return; } if (e.key === 'Backspace') { e.preventDefault(); up(); return; } if (e.key === 'Delete') { e.preventDefault(); remove(); return; } if (e.key === 'F2') { e.preventDefault(); if (!fixed(one())) rename(); return; } if ((e.ctrlKey || e.metaKey) && /^[cv]$/i.test(e.key)) { e.preventDefault(); if (/c/i.test(e.key)) copy(); else paste(); return; }
      if (!/^(Arrow|Home|End)/.test(e.key) || e.altKey) return; e.preventDefault(); const l = items(), i = l.findIndex((x) => x.id === sel), to = e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : i + (/Up|Left/.test(e.key) ? -1 : 1); if (!l.length) return; sel = l[Math.min(l.length - 1, Math.max(0, to))].id; draw(); list.querySelector('[aria-selected="true"]').scrollIntoView({ block: 'nearest' });
    });
    /** Goes to \\COMPUTER\Share\folder. Asks the other computer first, which may refuse or not answer. */
    async function visit(text) {
      const to = readUnc(text); if (!to) { dialogs.error(`Windows cannot find '${text}'. Type a name such as \\\\${all.name}\\SharedDocs.`, 'Address', win); addr.value = server ? path() : ''; return; }
      if (to.computer === 'WIN98') { launch('remote'); if (!server) win.close(); else addr.value = path(); return; }
      const id = findComputer(to.computer), fail = async (why) => { await dialogs.error(`\\\\${to.computer}${to.share ? `\\${to.share}` : ''} is not accessible. ${why}`, 'Network', win); if (win.closed) return; if (server) addr.value = path(); else win.close(); };
      if (!id) { fail('The network path was not found.'); return; } said(`Looking for ${to.computer}...`); const ok = id === 'me' ? serving() : await all.ask(id); if (win.closed) return;
      if (!ok) { fail(id === 'me' ? 'File sharing is turned off on this computer.' : 'File sharing may be turned off there, or the computer may be closed.'); return; }
      let sh = null, n = null; if (to.share) { sh = shareNamed(vfs, to.share); n = sh && (to.rest ? vfs.resolve(to.rest, sh.id) : vfs.get(sh.id)); if (!n || !vfs.isInside(n.id, sh.id)) { fail('The network name cannot be found.'); return; } }
      if (server && server !== id) { back.length = 0; held?.end(); held = null; server = null; } const file = n?.type === 'file' ? n : null; computer = id === 'me' ? all.name : to.computer; const first = !server; if (first) { server = id; show({ share: sh, at: file ? file.parent : n?.id || null }, true); } else show({ share: sh, at: file ? file.parent : n?.id || null }); if (file && !done) { sel = file.id; draw(); open(); }
    }
    addr.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); visit(addr.value); } if (e.key === 'Escape' && server) addr.value = path(); });
    win.branded = true; win.setMenu(() => [{ label: '&File', items: [...itemMenu(), { sep: true }, ...folderMenu().slice(1), { sep: true }, { label: '&Close', action: () => win.close() }] }, { label: '&Edit', items: [{ label: '&Copy', shortcut: 'Ctrl+C', disabled: !one(), action: copy }, folderMenu()[0]] }, { label: '&View', items: [...viewItems(), { sep: true }, { label: '&Up One Level', shortcut: 'Backspace', disabled: !share, action: up }, { label: '&Refresh', shortcut: 'F5', action: draw }] }, { label: '&Help', items: [{ label: '&Help and Support', icon: 'help', action: () => launch('help', { topic: 'sharing' }) }] }]);
    win.keys({ F5: draw }); s.on(vfs, 'change', draw); s.on(all, 'change', () => { if (server === 'me' && computer !== all.name) computer = all.name; const o = all.list().find((x) => x.id === server); if (o) computer = o.name; draw(); }); s.on(settings, 'netSharing', draw); s.on(services, 'server', draw); s.on(settings, 'computerName', () => { if (server === 'me') { computer = all.name; draw(); } }); s.add(() => held?.end());
    win.body.append(h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Buttons' }, bBack, bUp), h('div', { class: 'addressbar' }, h('span', { 'aria-hidden': 'true' }, 'Address'), h('div', { class: 'addr-box' }, h('span', { class: 'addr-icon', 'aria-hidden': 'true' }, icon('network', 16)), addr), h('button', { type: 'button', class: 'tool-btn go-btn', onclick: () => visit(addr.value) }, icon('go', 16), h('span', null, 'Go'))), h('div', { class: 'explorer-main folderlike' }, list), status); visit(args.unc || `\\\\${all.name}`);
  },
};

export const publish = {
  open(win, args, os) {
    const { vfs, files } = os, id = (k) => `shp-${win.id}-${k}`, input = (k, max) => h('input', { class: 'field', id: id(k), type: 'text', maxLength: max, autocomplete: 'off', spellcheck: false }), folder = input('folder', 600), name = input('name', 80), note = input('note', 48), err = h('p', { class: 'field-error', role: 'alert', style: { whiteSpace: 'pre-line' } }); let change = false, at = null;
    const field = (label, el, more) => [h('label', { for: el.id }, label), more ? h('div', { class: 'np-row' }, el, more) : el], take = (n) => { folder.value = vfs.path(n); name.value = vfs.get(n).name; };
    const browse = h('button', { type: 'button', class: 'btn', onclick: async () => { const now = folder.value.trim() && vfs.resolve(folder.value), got = await files.pickFolder({ title: 'Browse For Folder', verb: 'OK', text: 'Select the folder you want to share.', start: now?.type === 'folder' ? now.id : 'documents', owner: win, allow: (n) => canShare(vfs, n) }); if (got && !win.closed) { take(got); name.focus(); } } }, 'Browse...'), pick = (v, title, text) => h('label', { class: 'check-row np-choice' }, h('input', { type: 'radio', name: id('may'), checked: change === v, onchange: () => { change = v; } }), h('span', null, h('b', null, title), h('br'), text));
    if (args.folder && canShare(vfs, args.folder)) take(args.folder);
    const check = () => { const n = vfs.resolve(folder.value), old = n && shares(vfs).find((x) => x.id === n.id), bad = !folder.value.trim() || n?.type !== 'folder' ? [folder, 'Type the path of a folder on this computer, or click Browse.'] : !canShare(vfs, n.id) ? [folder, 'That folder cannot be shared.'] : old ? [folder, `That folder is already shared as ${old.name}.`] : badShareName(vfs, name.value) ? [name, badShareName(vfs, name.value)] : null; err.textContent = bad?.[1] || ''; if (!bad) { at = n.id; return true; } bad[0].focus(); return false; };
    wizard(win, [
      () => [h('h2', null, 'Welcome to the Create A Shared Folder Wizard'), h('p', null, 'This wizard helps you share a folder, so that the other computers in the workgroup can open it.'), h('p', null, 'To continue, click Next.')],
      () => { err.textContent = ''; return { body: [h('h2', null, 'Set up a shared folder'), ...field('Folder to share:', folder, browse), ...field('Share name:', name), ...field('Share description:', note), err], ok: check }; },
      () => ({ body: [h('h2', null, 'Shared folder permissions'), h('p', null, 'What may people on the network do with this folder?'), h('div', { class: 'np-list', role: 'radiogroup', 'aria-label': 'Permissions' }, pick(false, 'Read only', 'They can open and copy files, but not change them.'), pick(true, 'Change', 'They can also change, add and delete files.'))], ok() { if (!vfs.has(at) || badShareName(vfs, name.value, at)) return false; setShare(vfs, at, { name: name.value, note: note.value, change }); return true; } }),
      () => [h('h2', null, 'The folder is shared'), h('p', null, `${vfs.path(at)} is now shared as:`), h('p', null, h('b', null, `\\\\${neighbors().name}\\${name.value.trim()}`)), serving() ? null : h('p', null, 'File sharing is turned off on this computer. Until you turn it on in the Network Setup Wizard, nobody can open the folder.'), h('p', null, 'To close this wizard, click Finish.')].filter(Boolean),
    ], () => {});
  },
};
