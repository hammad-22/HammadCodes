// Solitaire, FreeCell and Spider Solitaire.
import { Klondike } from '../core/klondike.js';
import { FreeCell, LAST_GAME } from '../core/freecell.js';
import { Spider } from '../core/spider.js';
import { registerCards } from './card-table.js';

const some = (kind, n) => Array.from({ length: n }, (_, i) => [kind, i]);

registerCards({
  id: 'solitaire', name: 'Solitaire', icon: 'solitaire', width: 680, height: 520, keywords: 'cards klondike game',
  piles: [['stock'], ['waste'], ...some('found', 4), ...some('tab', 7)], cols: 7,
  col: (p) => ({ stock: 0, waste: 1, found: 3 + p[1], tab: p[1] })[p[0]],
  deal: (settings) => new Klondike({ draw: settings.get('solitaireDraw') }),
  status: (g) => `Score: ${g.score}`,
  options: ({ fresh, settings }) => [...[1, 3].map((n) => ({ label: `Draw ${n === 1 ? '&One' : '&Three'}`, radio: settings.get('solitaireDraw') === n, action: () => { settings.set('solitaireDraw', n); fresh(); } }))],
  help: 'Build each foundation up from ace to king in one suit. Build columns down in alternating colors. Only a king can fill an empty column.\n\nDrag cards, or double-click to send one to a foundation. Right-click the table to send every card that can go.\n\nKeyboard: arrows to move, Space to pick up and put down, Enter to send to a foundation, D to deal, H for a hint.',
});

const pickGame = async ({ game, fresh, os, win }) => {
  const v = await os.dialogs.prompt({ title: 'Game Number', owner: win, text: `Type a game number from 1 to ${LAST_GAME.toLocaleString('en-US')}.`, value: String(game.number), validate: (x) => (/^\d+$/.test(x.trim()) && +x >= 1 && +x <= LAST_GAME ? '' : 'That is not a game number.') });
  if (v) fresh(+v);
};

registerCards({
  id: 'freecell', name: 'FreeCell', icon: 'freecell', width: 720, height: 540, keywords: 'cards solitaire game', newLabel: '&New Game',
  piles: [...some('cell', 4), ...some('found', 4), ...some('tab', 8)], cols: 8,
  col: (p) => (p[0] === 'found' ? 4 + p[1] : p[1]),
  deal: (settings, number) => new FreeCell(number ? { number } : {}),
  keys: ({ game, ...rest }) => ({ F3: () => pickGame({ game: game(), ...rest }) }),
  title: (g) => `FreeCell Game #${g.number}`,
  status: (g) => `Cards left: ${52 - g.found.reduce((a, f) => a + f.length, 0)}`,
  options: ({ game, fresh, os, win }) => [
    { label: '&Select Game...', shortcut: 'F3', action: () => pickGame({ game, fresh, os, win }) },
    { label: '&Restart Game', action: () => fresh(game.number) }, { sep: true },
  ],
  help: 'Move every card to the four foundations at the top right, each from ace to king in one suit.\n\nThe four free cells at the top left each hold one card. Build columns down in alternating colors. Any card can fill an empty column. The more free cells and empty columns you have, the longer the run you can move at once.\n\nDouble-click a card to send it to a foundation. Every game has a number, so you can play it again.',
});

registerCards({
  id: 'spider', name: 'Spider Solitaire', icon: 'spider', width: 800, height: 580, keywords: 'cards game', newLabel: '&New Game', bottom: true,
  piles: [...some('tab', 10), ...some('found', 8), ['stock']], cols: 10,
  col: (p) => ({ tab: p[1], found: p[1] * 0.28, stock: 9 })[p[0]],
  deal: (settings) => new Spider({ suits: settings.get('spiderSuits') }),
  status: (g) => `Score: ${g.score}   Deals left: ${g.stock.length / 10}`,
  blocked: 'Put at least one card in every column before you deal a new row.',
  options: ({ fresh, settings }) => [[1, '&Easy: One Suit'], [2, '&Medium: Two Suits'], [4, 'Di&fficult: Four Suits']].map(([n, label]) => ({ label, radio: settings.get('spiderSuits') === n, action: () => { settings.set('spiderSuits', n); fresh(); } })).concat({ sep: true }),
  help: 'Build runs from king down to ace in one suit. A finished run leaves the table, and eight runs win the game.\n\nA card goes on any card one higher, but you can only move several together when they share a suit. Any card can fill an empty column. Click the stock at the bottom right to deal one card to every column.\n\nYou start with 500 points. Each move costs one, and each finished run earns 100.',
});
