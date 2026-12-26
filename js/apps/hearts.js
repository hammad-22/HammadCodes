// Hearts, against three computer players.
import { register, launch } from '../core/registry.js';
import { h } from '../core/util.js';
import { settings } from '../core/settings.js';
import { play } from '../core/sound.js';
import { Hearts, points } from '../core/hearts.js';
import { cardName } from './card-art.js';
import { NAMES, trickTable, scoreSheet } from './trick-table.js';
import { started, ended, statistics, heartsOptions } from './game-options.js';

const ARROW = { left: 'left', right: 'right', across: 'across the table' };

register({
  id: 'hearts', name: 'Hearts', icon: 'hearts', category: 'Games', width: 700, height: 540, minWidth: 320, minHeight: 420, keywords: 'cards game trick queen of spades',
  open(win, args, os) {
    const pass = h('button', { type: 'button', class: 'btn hearts-pass', onclick: () => doPass() });
    let game = null, picks = new Set(), brokenSaid = false;
    const t = trickTable(win, {
      kind: 'hearts', label: 'Hearts table. Left and right arrows choose a card, Space or Enter plays it. While passing, Space picks a card and Enter passes three.',
      game: () => game, choose, announce: (x) => os.announce(x), enter: () => game.phase === 'pass' && picks.size === 3 && (doPass(), true),
      lifted: (c) => picks.has(c.id) || (game.phase === 'play' && game.got.includes(c.id) && game.played < 1),
      draw() {
        const got = game.handPoints(); t.who.forEach((e, p) => { e.lastChild.textContent = `${game.scores[p]}${got[p] && game.phase !== 'scored' && game.phase !== 'over' ? ` + ${got[p]}` : ''}`; });
        pass.hidden = game.phase !== 'pass'; pass.disabled = picks.size !== 3; pass.textContent = `Pass ${game.pass === 'across' ? 'Across' : game.pass === 'left' ? 'Left' : 'Right'}`;
        t.status.lastChild.textContent = game.broken ? 'Hearts are broken' : `Hand ${game.round + (['scored', 'over'].includes(game.phase) ? 0 : 1)}`;
      },
    });
    const hand = () => game.hands[0], { say, after } = t;

    function fresh() { t.stop(); game = new Hearts(); started('hearts'); begin(); }
    function begin() { picks = new Set(); play('card'); t.deal(pass); step(); }
    /** Moves the game along whenever it is not waiting for the person. */
    function step() {
      t.layout();
      if (game.phase === 'pass') { say(picks.size === 3 ? 'Press the button to pass these cards.' : `Select three cards to pass ${ARROW[game.pass]}.`); return; }
      if (game.phase === 'trick') {
        const w = game.winner, bad = game.trick.reduce((a, x) => a + points(x.card), 0); say(`${w ? NAMES[w] : 'You'} ${w ? 'takes' : 'take'} the trick${bad ? `, ${bad} point${bad === 1 ? '' : 's'}` : ''}.`); t.busy = true;
        after(1100, () => { game.collect(); t.busy = false; t.at = Math.min(t.at, Math.max(0, hand().length - 1)); t.layout(); if (game.phase === 'play') after(250, step); else after(500, tally); }); return;
      }
      if (game.phase !== 'play') return;
      if (game.turn === 0) { t.cue(os); say(!game.played ? 'Your turn. Start with the two of clubs.' : 'Your turn.'); return; }
      say(`${NAMES[game.turn]} is playing.`);
      after(480, () => { const p = game.turn, id = game.choosePlay(); game.play(id); sound(); os.announce(`${NAMES[p]} played ${cardName(game.trick.at(-1).card)}.`); step(); });
    }
    function sound() { play('card'); if (game.broken && !brokenSaid) { brokenSaid = true; os.announce('Hearts are broken.'); } if (!game.broken) brokenSaid = false; }
    function doPass() { if (picks.size !== 3 || !game.passCards([...picks])) return; picks.clear(); t.at = 0; play('card'); t.layout(); os.announce(`You received ${game.got.map((id) => cardName(hand().find((c) => c.id === id))).join(', ')}.`); t.table.focus({ preventScroll: true }); say('These are the cards you were given.'); after(900, step); }
    function choose(i) {
      const c = hand()[i]; if (!c) return; t.at = i;
      if (game.phase === 'pass') { if (picks.has(c.id)) picks.delete(c.id); else if (picks.size < 3) picks.add(c.id); else { play('error'); return; } play('click'); step(); os.announce(`${cardName(c)} ${picks.has(c.id) ? 'selected' : 'not selected'}. ${picks.size} of 3.`); return; }
      if (!t.myTurn || t.waiting) return;
      if (!game.play(c.id)) { play('error'); say(!game.played ? 'You must lead the two of clubs.' : game.trick.length && hand().some((x) => x.s === game.trick[0].card.s) ? 'You must follow suit.' : game.trick.length ? 'You cannot play points on the first trick.' : 'Hearts have not been broken yet.'); return; }
      sound(); t.at = Math.min(i, hand().length - 1); step();
    }
    const showScore = (title, note) => scoreSheet(os, win, { title, note, head: NAMES, rows: game.history, sum: game.scores });
    async function tally() {
      t.layout(); const over = game.phase === 'over', lead = game.leaders, won = over && lead.includes(0);
      if (over) { play(won ? 'win' : 'notify'); ended('hearts', won); say('Game over.'); }
      const moon = game.moon >= 0 ? `${game.moon ? `${NAMES[game.moon]} took` : 'You took'} every point, so everyone else gets 26. ` : '';
      const mine = game;
      await showScore(over ? 'Game Over' : 'Score Sheet', over ? `${moon}${won ? (lead.length > 1 ? 'You tied for first place.' : 'You won.') : `${lead.map((p) => NAMES[p]).join(' and ')} won.`}` : moon || null);
      if (win.closed || game !== mine) return;
      if (!over && game.next()) begin();
    }
    const options = async () => { const o = await heartsOptions(os, win); if (o) settings.set('heartsOptions', o); };
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', action: fresh }, { sep: true }, { label: '&Score...', shortcut: 'F9', action: () => showScore('Score Sheet') }, { label: 'S&tatistics...', action: () => statistics(os, win, 'hearts', 'Hearts', () => game.phase !== 'over') }, { label: '&Options...', shortcut: 'F5', action: options }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: 'Hearts', owner: win, text: 'Try to take as few points as you can. Each heart is worth 1 point and the queen of spades is worth 13.\n\nFirst pass three cards. Whoever holds the two of clubs leads it. Follow the suit that was led if you can; the highest card of that suit takes the trick and leads next. Hearts cannot be led until one has been played.\n\nIf you take every point in a hand, everyone else gets 26 instead. When someone reaches 100, the lowest score wins.' }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ]);
    win.keys({ F2: fresh, F5: () => { options(); }, F9: () => { showScore('Score Sheet'); } });
    fresh();
    win.debug = { get game() { return game; }, step };
  },
});
