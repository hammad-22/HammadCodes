// Spades with a partner, against two computer players.
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { play } from '../core/sound.js';
import { Spades } from '../core/spades.js';
import { cardName } from './card-art.js';
import { NAMES, trickTable, scoreSheet } from './trick-table.js';
import { started, ended, statistics } from './game-options.js';

const SIDES = ['You and Lease', 'Lens and Level'], bidText = (b) => (b === 0 ? 'nil' : String(b));

register({
  id: 'spades', name: 'Spades', icon: 'spades', category: 'Games', width: 700, height: 560, minWidth: 320, minHeight: 440, keywords: 'cards game trick partner bid internet',
  open(win, args, os) {
    let game = null, brokenSaid = false;
    const bids = h('div', { class: 'bid-box', role: 'group', 'aria-label': 'Your bid' }, h('strong', null, 'How many tricks will you take?'), h('div', null, Array.from({ length: 14 }, (_, n) => h('button', { type: 'button', class: 'btn', dataset: { bid: n }, onclick: () => bid(n) }, n ? String(n) : 'Nil'))));
    win.scope.on(bids, 'keydown', (e) => { const l = [...bids.querySelectorAll('.btn')], d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key], to = l[l.indexOf(document.activeElement) + d]; if (!d) return; e.preventDefault(); to?.focus(); });
    const t = trickTable(win, {
      kind: 'spades', label: 'Spades table. Left and right arrows choose a card, Space or Enter plays it. While bidding, Enter goes to the bids.',
      game: () => game, choose, announce: (x) => os.announce(x), enter: () => !bids.hidden && (bids.querySelector('[data-bid="3"]').focus(), true),
      draw() {
        t.who.forEach((e, p) => { e.lastChild.textContent = game.bids[p] === null ? '' : `bid ${bidText(game.bids[p])}, took ${game.tricks[p]}`; });
        bids.hidden = game.phase !== 'bid' || game.turn !== 0 || t.waiting;
        t.status.lastChild.textContent = SIDES.map((n, k) => `${n}: ${game.scores[k]}`).join(' | ');
      },
    });
    const hand = () => game.hands[0], { say, after } = t;

    function fresh() { t.stop(); game = new Spades(); started('spades'); begin(); }
    function begin() { brokenSaid = false; play('card'); t.deal(bids); step(); }
    function bid(n) { if (game.phase !== 'bid' || game.turn !== 0 || !game.bid(n)) return; play('click'); os.announce(`You bid ${bidText(n)}.`); t.table.focus({ preventScroll: true }); step(); }
    function step() {
      t.layout();
      if (game.phase === 'bid') {
        if (game.turn === 0) { const mate = game.bids[2]; say(mate === null ? 'Your bid.' : `Your bid. Lease, your partner, bid ${bidText(mate)}.`); if (t.table.contains(document.activeElement)) bids.querySelector('[data-bid="3"]').focus(); return; }
        say(`${NAMES[game.turn]} is bidding.`); after(550, () => { const p = game.turn, n = game.chooseBid(); game.bid(n); os.announce(`${NAMES[p]} bid ${bidText(n)}.`); step(); }); return;
      }
      if (game.phase === 'trick') {
        const w = game.winner; say(`${w ? `${NAMES[w]} takes` : 'You take'} the trick.`); t.busy = true;
        after(1100, () => { game.collect(); t.busy = false; t.at = Math.min(t.at, Math.max(0, hand().length - 1)); t.layout(); if (game.phase === 'play') after(250, step); else after(500, tally); }); return;
      }
      if (game.phase !== 'play') return;
      if (game.turn === 0) { t.cue(os); say(game.trick.length ? 'Your turn.' : 'Your turn to lead.'); return; }
      say(`${NAMES[game.turn]} is playing.`);
      after(480, () => { const p = game.turn; game.play(game.choosePlay()); sound(); os.announce(`${NAMES[p]} played ${cardName(game.trick.at(-1).card)}.`); step(); });
    }
    function sound() { play('card'); if (game.broken && !brokenSaid) { brokenSaid = true; os.announce('Spades are broken.'); } }
    function choose(i) {
      const c = hand()[i]; if (!c) return; t.at = i; if (!t.myTurn || t.waiting) { t.layout(); return; }
      if (!game.play(c.id)) { play('error'); say(game.trick.length ? 'You must follow suit.' : 'You cannot lead a spade until one has been played.'); return; }
      sound(); t.at = Math.min(i, hand().length - 1); step();
    }
    const showScore = (title, note) => scoreSheet(os, win, { title, note, head: SIDES, rows: game.history, sum: game.scores });
    async function tally() {
      t.layout(); const over = game.phase === 'over', won = over && game.leader === 0, mine = game;
      if (over) { play(won ? 'win' : 'notify'); ended('spades', won); say('Game over.'); }
      const side = (k) => { const b = [game.bids[k], game.bids[k + 2]], took = game.tricks[k] + game.tricks[k + 2]; return `${SIDES[k]} bid ${b[0] + b[1]} and took ${took}.`; };
      await showScore(over ? 'Game Over' : 'Score Sheet', over ? (won ? 'You and Lease won.' : 'Lens and Level won.') : `${side(0)} ${side(1)}`);
      if (win.closed || game !== mine) return;
      if (!over && game.next()) begin();
    }
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', action: fresh }, { sep: true }, { label: '&Score...', shortcut: 'F9', action: () => showScore('Score Sheet') }, { label: 'S&tatistics...', action: () => statistics(os, win, 'spades', 'Spades', () => game.phase !== 'over') }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: 'Spades', owner: win, text: 'You and Lease, across the table, play against Lens and Level.\n\nEach player says how many tricks they expect to take. Follow the suit that was led if you can. Spades beat every other suit, but nobody can lead one until a spade has been played.\n\nTake at least as many tricks as you both bid and you get 10 points for each, plus 1 for each extra trick. Take fewer and you lose 10 for each one you bid. Every ten extra tricks cost 100 points. Bidding nil means taking none: 100 points if you do it, 100 lost if you do not.\n\nThe first side to reach 500 wins. A side that falls to 200 below zero loses.' }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ]);
    win.keys({ F2: fresh, F9: () => { showScore('Score Sheet'); } });
    fresh();
    win.debug = { get game() { return game; }, step };
  },
});
