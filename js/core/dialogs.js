// Message boxes, prompts and the Open/Save dialog. All are ordinary modal
// windows, so focus trapping and stacking come from the window manager.
import { h, formatBytes } from './util.js';
import { icon } from './icons.js';
import { accessLabel, accessKey, openMenu } from './menu.js';
import { settings } from './settings.js';
import { noteRecent } from './recent.js';
import { dateTimeText } from './region.js';
import { play } from './sound.js';
import { checkName, extOf, ROOT } from './vfs.js';
import { iconFor, isShown, kindOf } from './registry.js';

// The bar on the left of Open and Save. The first two are lists, not folders of their own.
const RECENT = 'recent', COMPUTER = 'computer';
const PLACES = [[RECENT, 'My Recent Documents', 'documents'], ['desktop', 'Desktop', 'desktop'], ['documents', 'My Documents', 'documents'], [COMPUTER, 'My Computer', 'computer'], ['network', 'My Network Places', 'network']];

export function createDialogs(os) {
  const { wm } = os;

  /** Opens a modal and resolves with whatever is passed to done(). A modeless one leaves its owner usable. */
  function modal({ title, owner = wm.active, width, height, resizable = false, className = '', cancel = null, modeless = false, build }) {
    return new Promise((resolve) => {
      if (owner && (owner.closed || owner.minimized)) owner = null;
      const blocker = !modeless && owner && [...owner.children].reverse().find((c) => c.modal && !c.closed);
      const win = wm.create({ title, owner: blocker || owner, modal: !modeless, resizable, minimizable: false, width: width || 0, height: height || 0 });
      let value = cancel;
      const done = (v) => { value = v; win.destroy(); };
      win.on('close', () => resolve(value));
      if (modeless) win.iconBtn.hidden = true;
      win.el.classList.add('dialog', ...className.split(' ').filter(Boolean));
      build(win, done);
      win.scope.on(win.el, 'keydown', (e) => {
        if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); done(cancel); }
        const btn = !e.ctrlKey && !e.metaKey && (e.altKey || !e.target.closest('input,textarea,select')) && [...win.el.querySelectorAll('button[data-key]')].find((b) => b.dataset.key === (e.code?.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase()));
        if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
      });
      win.refit();
      win.focus();
    });
  }
  const button = (label, onclick, props = {}) => h('button', { type: 'button', class: 'btn', onclick, 'data-key': accessKey(label), ...props }, accessLabel(label));

  function message({ title = 'Windows', icon: ic = 'info', text, content, buttons = [{ label: 'OK', value: true }], cancel, owner, sound }) {
    const cue = sound ?? { error: 'error', warning: 'warning', question: 'question', info: 'asterisk', recycle: 'warning' }[ic];
    if (cue) play(cue);
    if (ic === 'error' || ic === 'warning') os.bus.emit('message', { type: ic, title, text });
    return modal({
      title, owner, cancel: cancel ?? buttons.at(-1).value, className: 'message',
      build(win, done) {
        const id = `msg-${win.id}`;
        win.el.setAttribute('role', 'alertdialog');
        win.el.setAttribute('aria-describedby', id);
        win.body.append(
          h('div', { class: 'message-main' }, icon(ic, 32), h('p', { id, class: 'message-text' }, text)), content || '',
          h('div', { class: 'button-row center' }, buttons.map((b, i) => button(b.label, () => done(b.value), i === 0 ? { 'data-autofocus': '' } : {}))));
        win.scope.on(win.el, 'keydown', (e) => {
          const list = [...win.body.querySelectorAll('.btn')], i = list.indexOf(document.activeElement);
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') list[(i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length].focus();
        });
      },
    });
  }

  const dialogs = {
    modal, button,
    alert: (o) => message(typeof o === 'string' ? { text: o } : o),
    error: (text, title, owner) => message({ text, title, icon: 'error', owner }),
    confirm: (o) => message({ icon: 'question', buttons: [{ label: '&Yes', value: true }, { label: '&No', value: false }], cancel: false, ...o }),
    /** Resolves 'save' | 'discard' | 'cancel'. */
    saveChanges: ({ name, title, owner }) => message({
      title, owner, icon: 'warning', text: `"${name}" has changed.\n\nDo you want to save the changes?`,
      buttons: [{ label: '&Yes', value: 'save' }, { label: '&No', value: 'discard' }, { label: 'Cancel', value: 'cancel' }], cancel: 'cancel',
    }),

    prompt: ({ title, text, value = '', owner, ok = 'OK', icon: ic, validate }) => modal({
      title, owner, width: 360,
      build(win, done) {
        const id = `prompt-${win.id}`;
        const input = h('input', { type: 'text', class: 'field', id, value, 'data-autofocus': '', autocomplete: 'off', spellcheck: false });
        const err = h('p', { class: 'field-error', role: 'alert' });
        const submit = (e) => { e.preventDefault(); const bad = validate?.(input.value); if (bad) { err.textContent = bad; play('error'); input.select(); return; } done(input.value); };
        win.body.append(h('form', { class: 'dialog-form', onsubmit: submit },
          h('div', { class: 'prompt-main' }, ic ? icon(ic, 32) : null, h('label', { for: id }, text)), input, err,
          h('div', { class: 'button-row' }, h('button', { type: 'submit', class: 'btn' }, ok), button('Cancel', () => done(null)))));
        input.addEventListener('focus', () => input.select(), { once: true }); // not later: a fast first letter would be typed over
      },
    }),

    /**
     * Open or Save dialog over the virtual disk.
     * Resolves { node } for open, { parent, name } for save, or null.
     */
    file: ({ mode = 'open', title = mode === 'open' ? 'Open' : 'Save As', owner, folder = 'documents', name = '', filters = [{ label: 'All Files', exts: null }], defaultExt = '' }) => modal({
      title, owner, width: 560, height: 428, resizable: true, className: 'file-dialog',
      build(win, done) {
        const { vfs } = os;
        win.min = { w: 320, h: 260 };
        let at = vfs.get(folder)?.type === 'folder' ? folder : 'documents';
        let selected = null;
        const nameId = `fname-${win.id}`, typeId = `ftype-${win.id}`, whereId = `fwhere-${win.id}`;
        const where = h('select', { class: 'field', id: whereId });
        const whereIcon = h('span', { class: 'addr-icon' }), back = [];
        const bBack = h('button', { type: 'button', class: 'tool-btn', 'aria-label': 'Go to last folder visited', title: 'Go to last folder visited', disabled: true, onclick: () => { const to = back.pop(); if (to) open(to, false); } }, icon('back', 16));
        const views = h('button', { type: 'button', class: 'tool-btn', 'aria-label': 'View menu', title: 'View menu', 'aria-haspopup': 'menu', onclick: () => openMenu(['icons:&Icons', 'list:&List', 'details:&Details'].map((x) => { const [v, label] = x.split(':'); return { label, radio: settings.get('fileDialogView') === v, action: () => { settings.set('fileDialogView', v); draw(); } }; }), { anchor: views, side: 'below' }, { label: 'View' }) }, icon('pictures', 16));
        const virtual = (id) => id === RECENT || id === COMPUTER, base_ = () => (virtual(at) ? 'documents' : at);
        const bar = h('div', { class: 'file-places', role: 'group', 'aria-label': 'Places' }, PLACES.filter(([id]) => virtual(id) || vfs.has(id)).map(([id, label, ic]) => h('button', { type: 'button', dataset: { place: id }, onclick: () => open(id) }, icon(ic, 32), h('span', null, label))));
        const up = h('button', { type: 'button', class: 'tool-btn', 'aria-label': 'Up one level', title: 'Up one level' }, icon('up', 16));
        const mk = h('button', { type: 'button', class: 'tool-btn', 'aria-label': 'New folder', title: 'New folder' }, icon('folder', 16));
        const list = h('div', { class: 'file-list', role: 'listbox', 'aria-label': 'Files', tabIndex: 0 });
        const input = h('input', { type: 'text', class: 'field', id: nameId, value: name, 'data-autofocus': '', autocomplete: 'off', spellcheck: false });
        const type = h('select', { class: 'field', id: typeId }, filters.map((f, i) => h('option', { value: i }, f.label)));
        const go = h('button', { type: 'submit', class: 'btn' }, accessLabel(mode === 'open' ? '&Open' : '&Save'));

        const open = (id, note = true) => { if (id === at) return; if (note) back.push(at); at = id; selected = null; draw(); list.scrollTop = 0; };
        const above = () => { if (at !== COMPUTER) open(virtual(at) || at === ROOT ? COMPUTER : vfs.get(at).parent); };
        const pick = (n, focus) => { selected = n; for (const o of list.children) o.setAttribute('aria-selected', String(o._node?.id === n.id)); if (n.type === 'file' && n) input.value = n.name; if (focus) [...list.children].find((o) => o._node.id === n.id)?.scrollIntoView({ block: 'nearest' }); };
        const activate = (n) => (n.type === 'folder' ? open(n.id) : (pick(n), submit()));
        function draw() {
          const crumbs = [{ id: COMPUTER, name: 'My Computer' }];
          if (!virtual(at)) for (let n = vfs.get(at), i = 1; n; n = vfs.get(n.parent)) crumbs.splice(i, 0, n);
          const places = ['desktop', 'documents', 'pictures', 'music'].map((id) => vfs.get(id)).filter((n) => n && !crumbs.some((c) => c.id === n.id)); places.unshift({ id: RECENT, name: 'My Recent Documents' });
          where.replaceChildren(...crumbs.map((n, i) => h('option', { value: n.id, selected: n.id === at }, `${'\u00a0'.repeat(i)}${n.name}`)), ...places.map((n) => h('option', { value: n.id, selected: n.id === at }, n.name)));
          whereIcon.replaceChildren(icon(at === COMPUTER ? 'computer' : at === RECENT ? 'documents' : at === 'desktop' ? 'desktop' : iconFor(vfs.get(at)), 16));
          up.disabled = at === COMPUTER; mk.disabled = virtual(at); bBack.disabled = !back.length;
          for (const b of bar.children) b.setAttribute('aria-pressed', String(b.dataset.place === at));
          const how = settings.get('fileDialogView'), row = { icons: 32 }[how] || 16; list.className = `file-list as-${how}`;
          const inside = at === COMPUTER ? [vfs.get(ROOT)] : at === RECENT ? settings.get('recentDocs').map((id) => vfs.get(id)).filter((n) => n && !vfs.isInside(n.id, 'trash')) : vfs.children(at);
          const exts = filters[type.value]?.exts;
          const items = inside.filter((n) => isShown(n) && (n.type === 'folder' || !exts || exts.includes(extOf(n.name))));
          list.replaceChildren(...items.map((n) => { const o = h('div', { class: 'file-row', role: 'option', id: `fo-${win.id}-${n.id}`, 'aria-selected': 'false', onclick: () => pick(n), ondblclick: () => activate(n), oncontextmenu: (e) => { e.preventDefault(); pick(n); menuFor(n, { x: e.clientX, y: e.clientY }); } }, icon(iconFor(n), row), h('span', null, n.id === ROOT ? 'Local Disk (C:)' : n.name), how === 'details' ? [h('small', null, n.type === 'folder' ? '' : formatBytes(vfs.size(n.id))), h('small', null, kindOf(n)), h('small', null, dateTimeText(n.modified))] : null); o._node = n; return o; }));
          if (!items.length) list.replaceChildren(h('p', { class: 'empty-note' }, at === RECENT ? 'You have not opened any documents of this kind yet.' : inside.length ? 'This folder has no files of this type.' : 'This folder is empty.'));
          else if (how === 'details') list.prepend(h('div', { class: 'file-row file-head', 'aria-hidden': 'true' }, h('i'), ['Name', 'Size', 'Type', 'Date Modified'].map((t) => h('span', null, t))));
          if (selected && vfs.has(selected.id)) pick(vfs.get(selected.id)); else selected = null;
        }
        const fixed = (n) => n.system || n.id === ROOT;
        async function rename(n) {
          const to = await dialogs.prompt({ title: 'Rename', text: 'New name:', value: n.name, owner: win, validate: (v) => { try { checkName(v); const c = vfs.childNamed(n.parent, v); return c && c.id !== n.id ? 'That name is already in use.' : ''; } catch (err) { return err.message; } } });
          if (to && vfs.has(n.id) && to !== n.name) { os.files.rename(n.id, to); const now = vfs.get(n.id); if (now) pick(now, true); }
        }
        const menuFor = (n, where_) => openMenu([{ label: n.type === 'folder' ? '&Open' : 'S&elect', bold: true, action: () => activate(n) }, { sep: true }, { label: '&Delete', shortcut: 'Del', disabled: fixed(n), action: () => os.files.remove([n.id]) }, { label: 'Rena&me', shortcut: 'F2', disabled: fixed(n), action: () => rename(n) }, { sep: true }, { label: 'P&roperties', action: () => os.files.properties([n.id]) }], where_, { label: 'File' });
        async function submit(e) {
          e?.preventDefault();
          const raw = input.value.trim();
          if (!raw) { if (selected?.type === 'folder') open(selected.id); return; }
          const hit = /[\\/]|^[a-z]:/i.test(raw) ? vfs.resolve(raw, base_()) : at === RECENT && selected?.name === raw ? vfs.get(selected.id) : vfs.childNamed(base_(), raw);
          if (hit?.type === 'folder') { open(hit.id); input.value = ''; return; }
          if (mode === 'open') {
            const ends = filters[type.value]?.exts || [defaultExt], node = hit || ends.map((x) => x && vfs.childNamed(base_(), `${raw}.${x}`)).find(Boolean); // the ending may be left out
            if (!node) { dialogs.error(`${raw}\nFile not found.\nCheck the file name and try again.`, title, win); return; }
            noteRecent(node); done({ node });
            return;
          }
          try {
            let { parent, name: base } = /[\\/]|^[a-z]:/i.test(raw) ? vfs.resolveParent(raw, base_()) : { parent: vfs.get(base_()), name: raw };
            base = checkName(base);
            const want = filters[type.value]?.exts;
            if (defaultExt && !(extOf(base) && (!want || filters.some((f) => f.exts?.includes(extOf(base)))))) base = checkName(`${base}.${want?.[0] || defaultExt}`);
            const clash = vfs.childNamed(parent.id, base);
            if (clash?.type === 'folder') { open(clash.id); return; }
            if (clash?.system) { dialogs.error(`"${base}" is a system file and cannot be replaced.`, title, win); return; }
            if (clash && !(await dialogs.confirm({ title, owner: win, icon: 'warning', text: `${base} already exists.\nDo you want to replace it?` }))) return;
            done({ parent: parent.id, name: base }); setTimeout(() => noteRecent(vfs.childNamed(parent.id, base)), 0); // the program writes it as soon as this closes
          } catch (err) { dialogs.error(err.message, title, win); }
        }
        where.addEventListener('change', () => open(where.value));
        up.addEventListener('click', above);
        type.addEventListener('change', () => { // another type gives the name another ending
          const to = filters[type.value]?.exts?.[0], ext = extOf(input.value); if (mode === 'save' && to && ext && filters.some((f) => f.exts?.includes(ext))) input.value = `${input.value.slice(0, -ext.length)}${to}`; draw();
        });
        mk.addEventListener('click', async () => {
          const n = await dialogs.prompt({ title: 'New Folder', text: 'Folder name:', value: vfs.uniqueName(at, 'New Folder'), owner: win, validate: (v) => { try { checkName(v); return vfs.childNamed(at, v) ? 'That name is already in use.' : ''; } catch (err) { return err.message; } } });
          if (n) { const made = vfs.mkdir(at, n); draw(); pick(made, true); }
        });
        list.addEventListener('keydown', (e) => {
          const rows = [...list.children].filter((o) => o._node), i = rows.findIndex((o) => o._node.id === selected?.id);
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]; if (n) pick(n._node, true); }
          else if (e.key === 'Enter' && selected) { e.preventDefault(); activate(selected); }
          else if (e.key === 'Backspace') { e.preventDefault(); above(); }
          else if (e.key === 'Delete' && selected && !fixed(selected)) { e.preventDefault(); os.files.remove([selected.id]); }
          else if (e.key === 'F2' && selected && !fixed(selected)) { e.preventDefault(); rename(selected); }
          else if ((e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) && selected) { e.preventDefault(); const r = rows[i].getBoundingClientRect(); menuFor(selected, { x: r.x + 20, y: r.bottom }); }
          else if (e.key.length === 1 && e.key.trim() && !e.ctrlKey && !e.metaKey && !e.altKey) { const c = e.key.toLowerCase(), n = [...rows.slice(i + 1), ...rows.slice(0, i + 1)].find((o) => o._node.name.toLowerCase().startsWith(c)); if (n) pick(n._node, true); }
        });
        win.scope.on(vfs, 'change', () => { if (!virtual(at) && !vfs.has(at)) at = 'documents'; for (let i = back.length; i--;) if (!virtual(back[i]) && !vfs.has(back[i])) back.splice(i, 1); draw(); });
        win.body.append(h('form', { class: 'file-form', onsubmit: submit },
          h('div', { class: 'file-top' }, h('label', { for: whereId }, mode === 'open' ? 'Look in:' : 'Save in:'), h('div', { class: 'addr-box' }, whereIcon, where), bBack, up, mk, views), h('div', { class: 'file-middle' }, bar, h('div', { class: 'file-side' }, list,
          h('div', { class: 'file-bottom' },
            h('label', { for: nameId }, 'File name:'), input, go,
            h('label', { for: typeId }, 'Files of type:'), type, button('Cancel', () => done(null)))))));
        draw();
      },
    }),
  };
  return dialogs;
}
