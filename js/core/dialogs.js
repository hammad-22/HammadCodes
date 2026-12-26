// Message boxes, prompts and the Open/Save dialog. All are ordinary modal
// windows, so focus trapping and stacking come from the window manager.
import { h } from './util.js';
import { icon } from './icons.js';
import { accessLabel, accessKey } from './menu.js';
import { play } from './sound.js';
import { checkName, extOf, ROOT } from './vfs.js';
import { iconFor } from './registry.js';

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
    const cue = sound ?? { error: 'error', warning: 'warning', question: 'question', info: 'notify', recycle: 'warning' }[ic];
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
        setTimeout(() => input.select());
      },
    }),

    /**
     * Open or Save dialog over the virtual disk.
     * Resolves { node } for open, { parent, name } for save, or null.
     */
    file: ({ mode = 'open', title = mode === 'open' ? 'Open' : 'Save As', owner, folder = 'documents', name = '', filters = [{ label: 'All Files', exts: null }], defaultExt = '' }) => modal({
      title, owner, width: 470, height: 360, resizable: true, className: 'file-dialog',
      build(win, done) {
        const { vfs } = os;
        win.min = { w: 320, h: 260 };
        let at = vfs.get(folder)?.type === 'folder' ? folder : 'documents';
        let selected = null;
        const nameId = `fname-${win.id}`, typeId = `ftype-${win.id}`, whereId = `fwhere-${win.id}`;
        const where = h('select', { class: 'field', id: whereId });
        const up = h('button', { type: 'button', class: 'tool-btn', 'aria-label': 'Up one level', title: 'Up one level' }, icon('up', 16));
        const mk = h('button', { type: 'button', class: 'tool-btn', 'aria-label': 'New folder', title: 'New folder' }, icon('folder', 16));
        const list = h('div', { class: 'file-list', role: 'listbox', 'aria-label': 'Files', tabIndex: 0 });
        const input = h('input', { type: 'text', class: 'field', id: nameId, value: name, 'data-autofocus': '', autocomplete: 'off', spellcheck: false });
        const type = h('select', { class: 'field', id: typeId }, filters.map((f, i) => h('option', { value: i }, f.label)));
        const go = h('button', { type: 'submit', class: 'btn' }, accessLabel(mode === 'open' ? '&Open' : '&Save'));

        const open = (id) => { at = id; selected = null; draw(); };
        const pick = (n, focus) => { selected = n; for (const o of list.children) o.setAttribute('aria-selected', String(o._node?.id === n.id)); if (n.type === 'file' && n) input.value = n.name; if (focus) [...list.children].find((o) => o._node.id === n.id)?.scrollIntoView({ block: 'nearest' }); };
        const activate = (n) => (n.type === 'folder' ? open(n.id) : (pick(n), submit()));
        function draw() {
          const crumbs = [];
          for (let n = vfs.get(at); n; n = vfs.get(n.parent)) crumbs.unshift(n);
          const places = ['desktop', 'documents', 'pictures', 'music'].map((id) => vfs.get(id)).filter((n) => n && !crumbs.some((c) => c.id === n.id));
          where.replaceChildren(...crumbs.map((n, i) => h('option', { value: n.id, selected: n.id === at }, `${'\u00a0\u00a0'.repeat(i)}${n.name}`)), ...places.map((n) => h('option', { value: n.id }, n.name)));
          up.disabled = at === ROOT;
          const exts = filters[type.value]?.exts;
          const items = vfs.children(at).filter((n) => n.type === 'folder' || !exts || exts.includes(extOf(n.name)));
          list.replaceChildren(...items.map((n) => { const o = h('div', { class: 'file-row', role: 'option', id: `fo-${win.id}-${n.id}`, 'aria-selected': 'false', onclick: () => pick(n), ondblclick: () => activate(n) }, icon(iconFor(n), 16), h('span', null, n.name)); o._node = n; return o; }));
          if (!items.length) list.replaceChildren(h('p', { class: 'empty-note' }, 'This folder is empty.'));
        }
        async function submit(e) {
          e?.preventDefault();
          const raw = input.value.trim();
          if (!raw) { if (selected?.type === 'folder') open(selected.id); return; }
          const hit = /[\\/]|^[a-z]:/i.test(raw) ? vfs.resolve(raw, at) : vfs.childNamed(at, raw);
          if (hit?.type === 'folder') { open(hit.id); input.value = ''; return; }
          if (mode === 'open') {
            const node = hit || vfs.childNamed(at, raw + (defaultExt ? `.${defaultExt}` : ''));
            if (!node) { dialogs.error(`${raw}\nFile not found.\nCheck the file name and try again.`, title, win); return; }
            done({ node });
            return;
          }
          try {
            let { parent, name: base } = /[\\/]|^[a-z]:/i.test(raw) ? vfs.resolveParent(raw, at) : { parent: vfs.get(at), name: raw };
            base = checkName(base);
            const want = filters[type.value]?.exts;
            if (defaultExt && !(extOf(base) && (!want || filters.some((f) => f.exts?.includes(extOf(base)))))) base = checkName(`${base}.${want?.[0] || defaultExt}`);
            const clash = vfs.childNamed(parent.id, base);
            if (clash?.type === 'folder') { open(clash.id); return; }
            if (clash?.system) { dialogs.error(`"${base}" is a system file and cannot be replaced.`, title, win); return; }
            if (clash && !(await dialogs.confirm({ title, owner: win, icon: 'warning', text: `${base} already exists.\nDo you want to replace it?` }))) return;
            done({ parent: parent.id, name: base });
          } catch (err) { dialogs.error(err.message, title, win); }
        }
        where.addEventListener('change', () => open(where.value));
        up.addEventListener('click', () => open(vfs.get(at).parent));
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
          else if (e.key === 'Backspace' && at !== ROOT) { e.preventDefault(); open(vfs.get(at).parent); }
        });
        win.scope.on(vfs, 'change', () => { if (!vfs.has(at)) at = 'documents'; draw(); });
        win.body.append(h('form', { class: 'file-form', onsubmit: submit },
          h('div', { class: 'file-top' }, h('label', { for: whereId }, mode === 'open' ? 'Look in:' : 'Save in:'), where, up, mk), list,
          h('div', { class: 'file-bottom' },
            h('label', { for: nameId }, 'File name:'), input, go,
            h('label', { for: typeId }, 'Files of type:'), type, button('Cancel', () => done(null)))));
        draw();
      },
    }),
  };
  return dialogs;
}
