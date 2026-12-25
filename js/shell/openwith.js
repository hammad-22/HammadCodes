// Open With: which programs can open a file, for this once or for every file of its kind.
import { h } from '../core/util.js';
import { icon } from '../core/icons.js';
import { settings } from '../core/settings.js';
import { appForFile, iconFor, kindOf, openers } from '../core/registry.js';
import { extOf } from '../core/vfs.js';

/** Makes a program the one that opens files with this ending. The usual one needs no note. */
export function associate(types, ext, id) {
  const next = { ...types }; delete next[ext];
  if (id && appForFile(`x.${ext}`, next)?.id !== id) next[ext] = id;
  return next;
}
/** A list of programs with one picked. */
function programs(list, at, onPick, onOpen) {
  const el = h('div', { class: 'ow-list scroll', role: 'listbox', 'aria-label': 'Programs', tabIndex: 0, 'data-autofocus': '' });
  const uid = `ow${Math.random().toString(36).slice(2, 8)}`;
  const draw = () => {
    el.replaceChildren(...list.map((a) => h('div', { class: 'pick', role: 'option', id: `${uid}-${a.id}`, 'aria-selected': String(a.id === at), onclick: () => pick(a.id), ondblclick: onOpen }, icon(a.icon, 16), h('span', null, a.name))));
    el.setAttribute('aria-activedescendant', `${uid}-${at}`); el.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  };
  const pick = (id) => { at = id; draw(); onPick(id); };
  el.addEventListener('keydown', (e) => { const i = list.findIndex((a) => a.id === at), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); if (list[to]) pick(list[to].id); } else if (e.key === 'Enter') { e.preventDefault(); onOpen(); } });
  draw(); return el;
}
/**
 * The Open With window. Resolves { id, always } or null. With `kind` it is about
 * every file of that kind, so there is nothing to ask about always.
 */
export function chooseProgram(os, node, { owner, kind = false, now } = {}) {
  const ext = extOf(node.name), list = openers(node.name, node.content); let id = now || appForFile(node.name)?.id; if (!list.some((a) => a.id === id)) id = list[0]?.id;
  if (!list.length) return os.dialogs.alert({ title: 'Open With', owner, icon: 'info', text: `No program on this computer can open "${node.name}".` }).then(() => null);
  return os.dialogs.modal({ title: 'Open With', owner, width: 360, build(win, done) {
    const always = h('input', { type: 'checkbox' }), ok = () => done({ id, always: kind || always.checked });
    win.body.append(h('div', { class: 'ow' }, h('div', { class: 'ow-head' }, icon(iconFor(node), 32), h('p', null, kind ? 'Choose the program that opens files of this kind:' : 'Choose the program you want to use to open this file:', h('br'), h('b', null, kind ? `${kindOf(node)} (.${ext})` : node.name))),
      programs(list, id, (v) => { id = v; }, ok), kind || !ext ? null : h('label', { class: 'check-row' }, always, ' Always use the selected program to open this kind of file')),
    h('div', { class: 'button-row' }, os.dialogs.button('OK', ok), os.dialogs.button('Cancel', () => done(null))));
  } });
}
/** Remembers the choice for good. */
export const setAlways = (name, id) => settings.set('fileTypes', associate(settings.get('fileTypes'), extOf(name), id));
