// The taskbar's Links, Desktop and folder toolbars. Each is a name and a ›› button that opens a menu, as XP shows a toolbar with no room to spare.
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { openMenu } from '../core/menu.js';
import { iconFor, isShown, launch, shownName } from '../core/registry.js';
import { builtIn, ownFavorites } from '../apps/internet.js';

const esc = (t) => t.replace(/&/g, '&&'), none = [{ label: '(Empty)', disabled: true }];
export const toggleBar = (id) => { const l = settings.get('toolbars'); settings.set('toolbars', l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-6)); };

export function installToolbars(os) {
  const { vfs } = os, live = new Map();
  /** A folder as a menu: its folders open to the side, its files open. */
  const inside = (id) => { const l = vfs.children(id).filter((n) => isShown(n) && n.id !== 'trash').sort((a, b) => (b.type === 'folder') - (a.type === 'folder') || a.name.localeCompare(b.name, undefined, { numeric: true })).slice(0, 60);
    return l.length ? l.map((n) => (n.type === 'folder' ? { label: esc(n.name), icon: iconFor(n), items: () => inside(n.id) } : { label: esc(shownName(n)), icon: iconFor(n), action: () => os.files.open(n) })) : none; };
  const place = (label, ic, folder) => ({ label, icon: ic, action: () => launch('explorer', { folder }) });
  const KINDS = {
    links: ['Links', () => { const l = [...builtIn(), ...ownFavorites()]; return l.length ? l.slice(0, 40).map((f) => ({ label: esc(f.name), icon: 'webpage', action: () => launch('browser', { url: f.url }) })) : none; }],
    desktop: ['Desktop', () => [{ label: 'My &Documents', icon: 'documents', items: () => inside('documents') }, place('My &Computer', 'computer', 'computer'), place('My &Network Places', 'network', 'network'), place('&Recycle Bin', 'recycle', 'trash'), { sep: true }, ...inside('desktop')]],
  };
  const nameOf = (id) => KINDS[id]?.[0] || vfs.get(id)?.name;
  function make(id) {
    const open = (keep) => { const items = KINDS[id]?.[1]() || inside(id); openMenu(items, { anchor: btn, side: 'above' }, { label: nameOf(id) }); return keep; };
    const btn = h('button', { type: 'button', class: 'desk-btn', 'aria-haspopup': 'menu', title: `Show what is on the ${nameOf(id)} toolbar`, onclick: () => open() }, h('span', null, nameOf(id)), h('b', { 'aria-hidden': 'true' }, '\u00bb'));
    const el = h('div', { class: 'desk-band link-band', role: 'group', 'aria-label': `${nameOf(id)} toolbar` }, btn);
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); openMenu([KINDS[id] ? null : { label: '&Open Folder', icon: 'folder-open', action: () => launch('explorer', { folder: id }) }, { label: '&Close Toolbar', action: () => toggleBar(id) }].filter(Boolean), { x: e.clientX, y: e.clientY }, { label: `${nameOf(id)} toolbar menu` }); });
    return el;
  }
  function paint() {
    const want = os.wm.compact ? [] : settings.get('toolbars').filter((id) => nameOf(id));
    for (const [id, b] of live) if (!want.includes(id) || b.name !== nameOf(id)) { os.taskbar.band(b.el, false); live.delete(id); }
    for (const id of want) if (!live.has(id)) { const el = make(id); live.set(id, { el, name: nameOf(id) }); os.taskbar.band(el, true); }
  }
  settings.on('toolbars', paint); vfs.on('change', paint); matchMedia('(max-width: 640px), (max-height: 460px)').addEventListener('change', () => setTimeout(paint)); paint();
  /** The part of the taskbar's Toolbars menu that this file looks after. */
  os.toolbarItems = () => [
    ...['desktop', 'links'].map((id) => ({ label: id === 'links' ? '&Links' : 'D&esktop', checked: settings.get('toolbars').includes(id), action: () => toggleBar(id) })),
    ...settings.get('toolbars').filter((id) => !KINDS[id] && nameOf(id)).map((id) => ({ label: esc(nameOf(id)), checked: true, action: () => toggleBar(id) })), { sep: true },
    { label: '&New Toolbar...', action: async () => { const id = await os.files.pickFolder({ title: 'New Toolbar', verb: 'OK', text: 'Choose a folder. What is in it shows in a menu on the taskbar.', start: 'documents' }); if (id && !settings.get('toolbars').includes(id)) toggleBar(id); } },
  ];
}
