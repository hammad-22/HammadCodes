// Solitaire, FreeCell and Spider Solitaire.
import { Klondike } from '../core/klondike.js';
import { FreeCell, LAST_GAME } from '../core/freecell.js';
import { Spider } from '../core/spider.js';
import { registerCards } from './card-table.js';
import { solitaireOptions, cardBack, freecellOptions, spiderLevel, spiderOptions } from './game-options.js';

const some = (kind, n) => Array.from({ length: n }, (_, i) => [kind, i]);

registerCards({
  id: 'solitaire', name: 'Solitaire', icon: 'solitaire', width: 680, height: 520, keywords: 'cards klondike game',
  piles: [['stock'], ['waste'], ...some('found', 4), ...some('tab', 7)], cols: 7,
  col: (p) => ({ stock: 0, waste: 1, found: 3 + p[1], tab: p[1] })[p[0]],
  deal: (settings) => { const { scoring, timed, keep } = settings.get('solitaireOptions'); return new Klondike({ draw: settings.get('solitaireDraw'), scoring, timed, bank: keep && scoring === 'vegas' ? settings.get('solitaireBank') : 0 }); },
  status: (g) => (g.scoring === 'none' ? '' : g.scoring === 'vegas' ? `Score: ${g.score < 0 ? '-' : ''}$${Math.abs(g.score)}` : `Score: ${g.score}`),
  look: (settings) => { const o = settings.get('solitaireOptions'); return { bar: o.status, clock: o.timed, outline: o.outline }; },
  tick: (g, secs) => g.tick(secs),
  over: (g, secs) => { g.bonus(secs); return g.scoring === 'standard' ? g.score : undefined; },
  ends: (g, settings) => { if (g.scoring === 'vegas' && settings.get('solitaireOptions').keep) settings.set('solitaireBank', g.score); },
  keys: ({ os, win }) => ({ F5: () => cardBack(os, win) }),
  options: ({ fresh, layout, os, win, settings }) => [
    { label: 'De&ck...', shortcut: 'F5', action: () => cardBack(os, win) },
    { label: '&Options...', action: async () => {
      const o = await solitaireOptions(os, win), was = settings.get('solitaireOptions'); if (!o) return;
      const { draw, ...rest } = o, deal = draw !== settings.get('solitaireDraw') || rest.scoring !== was.scoring || rest.timed !== was.timed;
      settings.set('solitaireDraw', draw); settings.set('solitaireOptions', rest); if (!rest.keep) settings.set('solitaireBank', 0);
      if (deal) fresh(); else layout(false);
    } },
  ],
  help: 'Build each foundation up from ace to king in one suit. Build columns down in alternating colors. Only a king can fill an empty column.\n\nDrag cards, or double-click to send one to a foundation. Right-click the table to send every card that can go.\n\nKeyboard: arrows to move, Space to pick up and put down, Enter to send to a foundation, D to deal, H for a hint.\n\nGame, Options sets how many cards you draw and how the game is scored. In Vegas scoring you pay $52 for the deck and get $5 back for every card that reaches a foundation.',
});

const pickGame = async ({ game: now, fresh, os, win }) => {
  const game = now();
  const v = await os.dialogs.prompt({ title: 'Game Number', owner: win, text: `Type a game number from 1 to ${LAST_GAME.toLocaleString('en-US')}.`, value: String(game.number), validate: (x) => (/^\d+$/.test(x.trim()) && +x >= 1 && +x <= LAST_GAME ? '' : 'That is not a game number.') });
  if (v) fresh(+v);
};

const freecellSetup = async (c) => { const o = await freecellOptions(c.os, c.win); if (o) { c.settings.set('freecellOptions', o); c.layout(false); } };

registerCards({
  id: 'freecell', name: 'FreeCell', icon: 'freecell', width: 720, height: 540, keywords: 'cards solitaire game', newLabel: '&New Game', edges: true, king: true,
  piles: [...some('cell', 4), ...some('found', 4), ...some('tab', 8)], cols: 8,
  col: (p) => (p[0] === 'found' ? 4 + p[1] : p[1]),
  deal: (settings, number) => new FreeCell(number ? { number } : {}),
  look: (settings) => { const o = settings.get('freecellOptions'); return { messages: o.messages, still: o.quick, double: o.cell, resign: true }; },
  keys: (c) => ({ F3: () => pickGame(c), F5: () => freecellSetup(c) }),
  title: (g) => `FreeCell Game #${g.number}`,
  status: (g) => `Cards left: ${52 - g.found.reduce((a, f) => a + f.length, 0)}`,
  options: (c) => [
    { label: '&Select Game...', shortcut: 'F3', action: () => pickGame(c) },
    { label: '&Restart Game', action: () => c.fresh(c.game().number) }, { sep: true },
    { label: '&Options...', shortcut: 'F5', action: () => freecellSetup(c) },
  ],
  help: 'Move every card to the four foundations at the top right, each from ace to king in one suit.\n\nThe four free cells at the top left each hold one card. Build columns down in alternating colors. Any card can fill an empty column. The more free cells and empty columns you have, the longer the run you can move at once.\n\nDouble-click a card to send it to a foundation, or to a free cell when it cannot go there. Every game has a number, so you can play it again.',
});

const spiderSuits = async (c) => { const n = await spiderLevel(c.os, c.win); if (n && n !== c.settings.get('spiderSuits')) { c.settings.set('spiderSuits', n); c.fresh(); } };
const spiderSetup = async (c) => { const o = await spiderOptions(c.os, c.win); if (o) c.settings.set('spiderOptions', o); };
const keepSpider = (c) => { c.settings.set('spiderSaved', c.game().save(c.secs())); c.saved(); };
/** One game can be kept. Saving over it, and leaving a game to open it, asks first unless that is turned off. */
async function saveSpider(c) {
  if (c.game().won) return;
  if (c.settings.get('spiderSaved') && c.settings.get('spiderOptions').askSave && !(await c.os.dialogs.confirm({ title: 'Spider Solitaire', owner: c.win, icon: 'question', text: 'Saving this game replaces the game you saved before.\nDo you want to save it?' }))) return;
  if (!c.win.closed) { keepSpider(c); c.os.announce('Game saved.'); }
}
async function openSpider(c) {
  const text = c.settings.get('spiderSaved'); if (!text) return;
  const saved = Spider.load(text); if (!saved) { c.settings.set('spiderSaved', ''); c.os.dialogs.error('The saved game is damaged and cannot be opened.', 'Spider Solitaire', c.win); return; }
  if (c.settings.get('spiderOptions').askOpen && !(await c.os.dialogs.confirm({ title: 'Spider Solitaire', owner: c.win, icon: 'question', text: 'Do you want to leave this game and open the one you saved?' }))) return;
  if (!c.win.closed) c.restart(saved);
}

registerCards({
  id: 'spider', name: 'Spider Solitaire', icon: 'spider', width: 800, height: 580, keywords: 'cards game', newLabel: '&New Game', bottom: true,
  piles: [...some('tab', 10), ...some('found', 8), ['stock']], cols: 10,
  col: (p) => ({ tab: p[1], found: p[1] * 0.28, stock: 9 })[p[0]],
  deal: (settings, from) => from?.game || new Spider({ suits: settings.get('spiderSuits') }),
  look: (settings) => { const o = settings.get('spiderOptions'); return { bar: false, dealing: o.deal, suit: o.suit }; }, dealMenu: true, score: (g) => [['Score:', g.score], ['Moves:', g.moves]],
  over: (g) => g.score,
  startup: (settings) => (settings.get('spiderOptions').autoOpen && Spider.load(settings.get('spiderSaved'))) || undefined,
  leave: (c) => { if (c.settings.get('spiderOptions').autoSave) keepSpider(c); },
  keys: (c) => ({ F3: () => spiderSuits(c), F5: () => spiderSetup(c), 'Mod+S': () => saveSpider(c), 'Mod+O': () => openSpider(c) }),
  status: (g) => `Score: ${g.score}   Deals left: ${g.stock.length / 10}`,
  blocked: 'Put at least one card in every column before you deal a new row.',
  options: (c) => [
    { label: '&Restart This Game', action: () => c.restart(Spider.load(c.game().first)) },
    { label: 'Deal &Next Row', shortcut: 'D', disabled: !c.game().canDeal, action: () => c.win.debug.deal() }, { sep: true },
    { label: 'Di&fficulty...', shortcut: 'F3', action: () => spiderSuits(c) },
    { label: '&Options...', shortcut: 'F5', action: () => spiderSetup(c) },
    { label: '&Save This Game', shortcut: 'Ctrl+S', disabled: c.game().won, action: () => saveSpider(c) },
    { label: 'Open &Last Saved Game', shortcut: 'Ctrl+O', disabled: !c.settings.get('spiderSaved'), action: () => openSpider(c) }, { sep: true },
  ],
  help: 'Build runs from king down to ace in one suit. A finished run leaves the table, and eight runs win the game.\n\nA card goes on any card one higher, but you can only move several together when they share a suit. Any card can fill an empty column. Click the stock at the bottom right to deal one card to every column.\n\nYou start with 500 points. Each move costs one, and each finished run earns 100.',
});
