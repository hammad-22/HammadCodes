// Hearts, against three computer players.
import { register, launch } from '../core/registry.js';
import { h, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { play } from '../core/sound.js';
import { Hearts, points } from '../core/hearts.js';
import { cardEl, cardName } from './card-art.js';

// The other players are named after the desktop's three projects' own tools: a lens, a lease and a level.
const NAMES = ['You', 'Lens', 'Lease', 'Level'];
const ARROW = { left: 'left', right: 'right', across: 'across the table' };

register({
  id: 'hearts', name: 'Hearts', icon: 'hearts', category: 'Games', width: 700, height: 540, minWidth: 320, minHeight: 420, keywords: 'cards game trick queen of spades',
  open(win, args, os) {
    const s = win.scope, table = h('div', { class: 'cards hearts', tabIndex: 0, role: 'application', 'data-autofocus': '', 'aria-label': 'Hearts table. Left and right arrows choose a card, Space or Enter plays it. While passing, Space picks a card and Enter passes three.' });
    const status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span')), els = new Map(), who = NAMES.map((n, p) => h('div', { class: `seat seat-${p}` }, h('b', null, n), h('span')));
    const pass = h('button', { type: 'button', class: 'btn hearts-pass', onclick: () => doPass() });
    let game, picks, at = 0, W = 80, H = 112, beat = null, busy = false;
    const stats = () => settings.get('cardStats').hearts || { played: 0, won: 0 };
    const say = (t) => { if (status.firstChild.textContent !== t) status.firstChild.textContent = t; };
    const after = (ms, fn) => { beat?.dispose(); beat = s.child('beat'); beat.timeout(() => { beat = null; fn(); }, reducedMotion() ? Math.min(ms, 350) : ms); };
    const hand = () => game.hands[0], myTurn = () => game.phase === 'play' && game.turn === 0 && !busy;

    function fresh() { beat?.dispose(); beat = null; game = new Hearts(); settings.set('cardStats', { ...settings.get('cardStats'), hearts: { ...stats(), played: stats().played + 1 } }); begin(); }
    function begin() {
      picks = new Set(); at = 0; busy = false; els.clear();
      for (const c of game.hands.flat()) els.set(c.id, cardEl(c));
      table.replaceChildren(...who, ...els.values(), pass);
      play('card'); layout(false); step();
    }
    function layout(animate = true) {
      const w = table.clientWidth, t = table.clientHeight; if (!w || !t) return;
      table.classList.toggle('still', !animate);
      W = Math.round(Math.min(92, Math.max(46, w / (w < 500 ? 6.2 : 8)), t / 5.200)); H = Math.round(W * 1.400);
      table.style.setProperty('--cw', `${W}px`); table.style.setProperty('--ch', `${H}px`);
      const put = (c, x, y, z, up, turn = 0) => { const e = els.get(c.id); if (!e) return; e.classList.toggle('up', up); e.hidden = false; e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)${turn ? ` rotate(${turn}deg)` : ''}`; e.style.zIndex = z; };
      const mine = hand(), gap = Math.min(W * 0.62, (w - W - 16) / Math.max(1, mine.length - 1)), x0 = (w - W - gap * (mine.length - 1)) / 2, legal = new Set(myTurn() ? game.legal().map((c) => c.id) : []);
      mine.forEach((c, i) => { const e = els.get(c.id), lift = picks.has(c.id) || (game.phase === 'play' && game.got.includes(c.id) && game.played < 1); put(c, x0 + i * gap, t - H - 10 - (lift ? 16 : 0), 100 + i, true); e.classList.toggle('cursor', i === at && document.activeElement === table); e.classList.toggle('dim', myTurn() && !legal.has(c.id)); e.setAttribute('aria-label', cardName(c)); });
      const small = (n, room) => Math.min(W * 0.24, room / Math.max(1, n));
      for (const [p, spot] of [[1, (i, n) => [8 - W * 0.35, t * 0.44 - H / 2 + (i - n / 2) * small(n, t * 0.38), 90]], [2, (i, n) => [w / 2 - W / 2 + (i - n / 2) * small(n, w * 0.4), 24 - H * 0.42, 0]], [3, (i, n) => [w - W * 0.65 - 8, t * 0.44 - H / 2 + (i - n / 2) * small(n, t * 0.38), 90]]]) game.hands[p].forEach((c, i, l) => { const [x, y, r] = spot(i, l.length); put(c, x, y, 10 + i, false, r); els.get(c.id).classList.remove('cursor', 'dim'); });
      const cx = w / 2 - W / 2, cy = t * 0.46 - H / 2, off = [[0, H * 0.3], [-W * 0.8, 0], [0, -H * 0.46], [W * 0.8, 0]];
      game.trick.forEach(({ p, card }, i) => { put(card, cx + off[p][0], cy + off[p][1], 60 + i, true); els.get(card.id).classList.remove('cursor', 'dim'); });
      game.taken.forEach((l, p) => l.forEach((c) => { const e = els.get(c.id); if (!e) return; const to = [[w / 2 - W / 2, t + 20], [-W - 20, cy], [cx, -H - 20], [w + 20, cy]][p]; e.classList.remove('cursor', 'dim'); e.style.transform = `translate(${to[0]}px, ${to[1]}px)`; }));
      const got = game.handPoints(); who.forEach((e, p) => { e.lastChild.textContent = `${game.scores[p]}${got[p] && game.phase !== 'scored' && game.phase !== 'over' ? ` + ${got[p]}` : ''}`; e.classList.toggle('on', game.phase === 'play' && game.turn === p); });
      pass.hidden = game.phase !== 'pass'; pass.disabled = picks.size !== 3; pass.textContent = `Pass ${game.pass === 'across' ? 'Across' : game.pass === 'left' ? 'Left' : 'Right'}`;
      status.lastChild.textContent = game.broken ? 'Hearts are broken' : `Hand ${game.round + (['scored', 'over'].includes(game.phase) ? 0 : 1)}`;
    }
    /** Moves the game along whenever it is not waiting for the person. */
    function step() {
      layout();
      if (game.phase === 'pass') { say(picks.size === 3 ? 'Press the button to pass these cards.' : `Select three cards to pass ${ARROW[game.pass]}.`); return; }
      if (game.phase === 'trick') {
        const w = game.winner, bad = game.trick.reduce((a, x) => a + points(x.card), 0); say(`${w ? NAMES[w] : 'You'} ${w ? 'takes' : 'take'} the trick${bad ? `, ${bad} point${bad === 1 ? '' : 's'}` : ''}.`); busy = true;
        after(1100, () => { game.collect(); busy = false; at = Math.min(at, Math.max(0, hand().length - 1)); layout(); if (game.phase === 'play') after(250, step); else after(500, tally); }); return;
      }
      if (game.phase !== 'play') return;
      if (game.turn === 0) { const l = game.legal(); if (!l.some((c) => c.id === hand()[at]?.id)) at = Math.max(0, hand().findIndex((c) => c.id === l[0].id)); layout(); say(!game.played ? 'Your turn. Start with the two of clubs.' : 'Your turn.'); os.announce(`Your turn. ${cardName(hand()[at])}.`); return; }
      say(`${NAMES[game.turn]} is playing.`);
      after(480, () => { const p = game.turn, id = game.choosePlay(); game.play(id); sound(); os.announce(`${NAMES[p]} played ${cardName(game.trick.at(-1).card)}.`); step(); });
    }
    let brokenSaid = false;
    const sound = () => { play('card'); if (game.broken && !brokenSaid) { brokenSaid = true; os.announce('Hearts are broken.'); } if (!game.broken) brokenSaid = false; };
    function doPass() { if (picks.size !== 3 || !game.passCards([...picks])) return; picks.clear(); at = 0; play('card'); layout(); os.announce(`You received ${game.got.map((id) => cardName(hand().find((c) => c.id === id))).join(', ')}.`); table.focus({ preventScroll: true }); say('These are the cards you were given.'); after(900, step); }
    function choose(i) {
      const c = hand()[i]; if (!c) return; at = i;
      if (game.phase === 'pass') { if (picks.has(c.id)) picks.delete(c.id); else if (picks.size < 3) picks.add(c.id); else { play('error'); return; } play('click'); step(); os.announce(`${cardName(c)} ${picks.has(c.id) ? 'selected' : 'not selected'}. ${picks.size} of 3.`); return; }
      if (!myTurn() || beat) return;
      if (!game.play(c.id)) { play('error'); say(!game.played ? 'You must lead the two of clubs.' : game.trick.length && hand().some((x) => x.s === game.trick[0].card.s) ? 'You must follow suit.' : game.trick.length ? 'You cannot play points on the first trick.' : 'Hearts have not been broken yet.'); return; }
      sound(); at = Math.min(i, hand().length - 1); step();
    }
    const sheet = () => h('table', { class: 'score-sheet' }, h('thead', null, h('tr', null, NAMES.map((n) => h('th', null, n)))), h('tbody', null, game.history.map((r) => h('tr', null, r.map((v) => h('td', null, String(v))))), h('tr', { class: 'sum' }, game.scores.map((v) => h('td', null, String(v))))));
    const showScore = (title, note, ok = 'OK') => os.dialogs.modal({ title, owner: win, width: 320, build(w, done) { w.body.append(h('div', { class: 'tool-pad' }, note ? h('p', null, note) : null, sheet()), h('div', { class: 'button-row' }, h('button', { type: 'button', class: 'btn', 'data-autofocus': '', onclick: () => done(true) }, ok))); } });
    async function tally() {
      layout(); const over = game.phase === 'over', lead = game.leaders, won = over && lead.includes(0);
      if (over) { play(won ? 'win' : 'notify'); if (won) settings.set('cardStats', { ...settings.get('cardStats'), hearts: { ...stats(), won: stats().won + 1 } }); say('Game over.'); }
      const moon = game.moon >= 0 ? `${game.moon ? `${NAMES[game.moon]} took` : 'You took'} every point, so everyone else gets 26. ` : '';
      const mine = game;
      await showScore(over ? 'Game Over' : 'Score Sheet', over ? `${moon}${won ? (lead.length > 1 ? 'You tied for first place.' : 'You won.') : `${lead.map((p) => NAMES[p]).join(' and ')} won.`}` : moon || null);
      if (win.closed || game !== mine) return;
      if (!over && game.next()) begin();
    }
    s.on(table, 'pointerdown', (e) => { if (e.button) return; const c = e.target.closest('.card'); if (!c) return; const i = hand().findIndex((x) => x.id === c._id); if (i < 0) return; e.preventDefault(); table.focus({ preventScroll: true }); choose(i); });
    s.on(table, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target !== table) return; const n = hand().length; if (!n) return;
      const usable = () => (myTurn() ? hand().map((c, i) => (game.legal().includes(c) ? i : -1)).filter((i) => i >= 0) : hand().map((_, i) => i));
      const go = (d) => { const l = usable(), k = l.indexOf(at); at = l[(k + d + l.length) % l.length]; layout(); os.announce(cardName(hand()[at])); };
      const f = { ArrowLeft: () => go(-1), ArrowRight: () => go(1), Home: () => { at = 0; layout(); }, End: () => { at = n - 1; layout(); }, ' ': () => choose(at), Enter: () => (game.phase === 'pass' && picks.size === 3 ? doPass() : choose(at)) }[e.key];
      if (f) { e.preventDefault(); f(); }
    });
    for (const t of ['focus', 'blur']) s.on(table, t, () => layout());
    const showStats = async () => { const a = stats(); await os.dialogs.alert({ title: 'Hearts Statistics', owner: win, text: `Games started: ${a.played}\nGames won: ${a.won}` }); };
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New Game', shortcut: 'F2', action: fresh }, { sep: true }, { label: '&Score...', shortcut: 'F9', action: () => showScore('Score Sheet') }, { label: 'S&tatistics...', action: showStats }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: 'Hearts', owner: win, text: 'Try to take as few points as you can. Each heart is worth 1 point and the queen of spades is worth 13.\n\nFirst pass three cards. Whoever holds the two of clubs leads it. Follow the suit that was led if you can; the highest card of that suit takes the trick and leads next. Hearts cannot be led until one has been played.\n\nIf you take every point in a hand, everyone else gets 26 instead. When someone reaches 100, the lowest score wins.' }) }, { label: '&All shortcuts', action: () => launch('help') }] },
    ]);
    win.keys({ F2: fresh, F9: () => { showScore('Score Sheet'); } });
    win.body.append(table, status);
    const ro = new ResizeObserver(() => { if (game) layout(false); }); ro.observe(table); s.add(() => ro.disconnect());
    fresh();
    win.debug = { get game() { return game; }, step };
  },
});
