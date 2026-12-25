// Desktop Cleanup Wizard: puts shortcuts nobody uses into one folder. Nothing is deleted.
import { register, iconFor } from '../core/registry.js';
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { dress } from '../core/wizard.js';

const FOLDER = 'Unused Desktop Shortcuts';
register({
  id: 'unused', name: 'Desktop Cleanup Wizard', icon: 'cleanup', category: null, width: 440, height: 380, minWidth: 300, minHeight: 320, resizable: false, single: true,
  open(win, args, os) {
    const { vfs } = os, recent = settings.get('recentApps'), links = vfs.children('desktop').filter((n) => n.link || n.app), boxes = new Map();
    const body = h('div', { class: 'wizard' }), back = h('button', { type: 'button', class: 'btn' }, 'Back'), next = h('button', { type: 'button', class: 'btn default', 'data-autofocus': '' }), cancel = h('button', { type: 'button', class: 'btn', onclick: () => win.close() }, 'Cancel');
    for (const n of links) boxes.set(n.id, h('input', { type: 'checkbox', checked: false }));
    const chosen = () => links.filter((n) => boxes.get(n.id).checked && vfs.has(n.id)); let at = 0;
    const steps = [
      () => [h('h2', null, 'Clean up your desktop'), h('p', null, `This wizard moves shortcuts you do not use into a folder on the desktop called "${FOLDER}".`), h('p', null, 'Nothing is deleted. You can drag a shortcut back out whenever you want it.')],
      () => [h('h2', null, 'Shortcuts'), h('p', null, links.length ? 'Check the shortcuts you want to move.' : 'There are no shortcuts on your desktop.'), h('div', { class: 'wizard-list scroll' }, links.map((n) => h('label', { class: 'check-row' }, boxes.get(n.id), icon(iconFor(n), 16), h('span', null, n.name), h('small', null, recent.includes(n.app?.id) ? 'Used recently' : 'Not used recently'))))],
      () => [h('h2', null, 'Finish'), h('p', null, chosen().length ? 'These shortcuts will be moved:' : 'No shortcuts will be moved.'), h('ul', null, chosen().map((n) => h('li', null, n.name)))],
    ];
    const draw = () => { body.replaceChildren(...steps[at]()); back.disabled = !at; next.textContent = at === 2 ? 'Finish' : 'Next'; dress(body, at !== 1, 'cleanup', back, next); };
    back.onclick = () => { at--; draw(); if (!at) next.focus(); };
    next.onclick = () => {
      if (at < 2) { at++; draw(); return; }
      const move = chosen(); if (move.length) { const folder = vfs.childNamed('desktop', FOLDER) || vfs.mkdir('desktop', FOLDER); os.files.transfer(move.map((n) => n.id), folder.id, 'move'); }
      win.close();
    };
    win.keys({ Escape: () => { win.close(); } }); win.body.append(body, h('div', { class: 'button-row' }, back, next, cancel)); draw();
  },
});
