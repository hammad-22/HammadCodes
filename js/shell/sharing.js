// The Sharing tab of a folder, as Windows XP has it with simple file sharing.
import { h } from '../core/util.js';
import { launch } from '../core/registry.js';
import { settings } from '../core/settings.js';
import { services } from '../core/services.js';
import { badShareName, setShare, shareOf } from '../core/shares.js';

/** Fills the tab. Returns { dirty(), commit() }; commit answers what is wrong, or null. */
export function sharingTab(os, id, host, { win, changed, leave }) {
  const { vfs } = os, was = () => shareOf(vfs, id), now = was(), draft = { on: !!now, name: now?.name || vfs.get(id).name, change: now ? now.change : false };
  const dirty = () => { const w = was(); return draft.on !== !!w || (draft.on && (draft.name.trim() !== w.name || draft.change !== w.change)); };
  const name = h('input', { class: 'field', type: 'text', value: draft.name, maxLength: 80, autocomplete: 'off', spellcheck: false, 'aria-label': 'Share name' }), box = (k, label) => { const c = h('input', { type: 'checkbox', checked: draft[k] }); c.addEventListener('change', () => { draft[k] = c.checked; paint(); changed(); }); return [c, h('label', { class: 'check-row' }, c, ` ${label}`)]; };
  const [, on] = box('on', 'Share this folder on the network'), [change, may] = box('change', 'Allow network users to change my files'), paint = () => { name.disabled = change.disabled = !draft.on; };
  name.addEventListener('input', () => { draft.name = name.value; changed(); });
  const link = (text, fn) => h('button', { type: 'button', class: 'inline-link', onclick: fn }, text);
  function draw() {
    const off = !settings.get('netSharing'), stopped = !off && !services.running('server');
    host.replaceChildren(h('fieldset', null, h('legend', null, 'Network sharing and security'), ...(off || stopped ? [h('p', null, off ? 'File sharing is turned off on this computer, so nobody can open its folders from the workgroup.' : 'The Server service is stopped, so nobody can open the folders of this computer.'), h('p', null, link(off ? 'Network Setup Wizard' : 'Services', () => { leave(); launch(off ? 'netsetup' : 'services'); }))]
      : [h('p', null, 'To share this folder with the other computers of the workgroup, select the first check box below and type a share name.'), on, h('label', { class: 'share-name' }, h('span', null, 'Share name:'), name), may])),
    h('p', { class: 'hint' }, 'The workgroup is every tab of this browser that has this Windows open. ', link('Learn more about sharing', () => launch('help', { topic: 'sharing' })))); paint();
  }
  win.scope.on(settings, 'netSharing', draw); win.scope.on(services, 'server', draw); draw();
  return { dirty, commit() { if (!dirty()) return null; const bad = draft.on && badShareName(vfs, draft.name, id); if (bad) { return bad; } setShare(vfs, id, draft.on ? { name: draft.name, note: was()?.note || '', change: draft.change } : null); return null; } };
}
