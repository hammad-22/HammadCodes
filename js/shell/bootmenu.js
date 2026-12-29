// Windows Advanced Options Menu: F8 while Windows is starting.
import { h } from '../core/util.js';

export const START_MODES = [
  { id: 'safe', name: 'Safe Mode', text: 'Starts with the plain look, no sound, and nothing that opens by itself.' },
  { id: 'cmd', name: 'Safe Mode with Command Prompt', text: 'The same, but with Command Prompt in place of the desktop.' },
  { id: 'good', name: 'Last Known Good Configuration (your most recent settings that worked)', text: 'Puts the settings back to how they were when you last signed in. Your files stay as they are.' },
  { id: 'normal', name: 'Start Windows Normally', text: 'Starts Windows with everything turned on.' },
  { id: 'console', name: 'Recovery Console', text: 'A text screen with commands for files, services and how Windows starts.' },
  { id: 'reboot', name: 'Reboot', text: 'Starts the computer again.' },
];

/** Builds the menu. `pick` hears the id of the choice; the scope ends with the screen. */
export function advancedMenu(scope, pick, { good }) {
  const list = START_MODES.filter((m) => good || m.id !== 'good'); let at = 'normal';
  const box = h('div', { class: 'adv-list', role: 'listbox', tabIndex: 0, 'aria-label': 'Windows Advanced Options Menu' }), note = h('p', { class: 'adv-note', role: 'status' });
  const draw = () => {
    box.replaceChildren(...list.map((m) => h('div', { role: 'option', class: m.id === 'good' || m.id === 'normal' ? 'gap' : null, id: `adv-${m.id}`, 'aria-selected': String(m.id === at), onclick: () => pick(m.id), onpointerenter: () => { if (at !== m.id) { at = m.id; mark(); } } }, m.name))); mark();
  };
  const mark = () => { for (const el of box.children) el.setAttribute('aria-selected', String(el.id === `adv-${at}`)); box.setAttribute('aria-activedescendant', `adv-${at}`); note.textContent = list.find((m) => m.id === at).text; };
  scope.on(box, 'keydown', (e) => {
    const i = list.findIndex((m) => m.id === at), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); if (list[to]) { at = list[to].id; mark(); } } else if (e.key === 'Enter') { e.preventDefault(); pick(at); } else if (e.key === 'Escape') { e.preventDefault(); pick('normal'); }
  });
  draw();
  return { box, content: h('div', { class: 'adv' }, h('h1', null, 'Windows Advanced Options Menu'), h('p', null, 'Please select an option:'), box, note, h('p', null, 'Use the up and down arrow keys to move the highlight to your choice, then press Enter. You can also click or tap one.')) };
}
