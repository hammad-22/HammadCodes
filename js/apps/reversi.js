// Reversi, against the computer. The person plays black and moves first.
import { register, launch } from '../core/registry.js';
import { h, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { play } from '../core/sound.js';
import { Reversi, LEVELS } from '../core/reversi.js';

const NAME = { 1: 'black', '-1': 'white' }, cap = (t) => t[0].toUpperCase() + t.slice(1);
register({
  id: 'reversi', name: 'Reversi', icon: 'reversi', category: 'Games', width: 420, height: 500, minWidth: 290, minHeight: 360, keywords: 'game othello board discs',
  open(win, args, os) {
    const s = win.scope, status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span'));
    const cells = Array.from({ length: 64 }, (_, i) => h('div', { class: 'rv-cell', role: 'gridcell', id: `rv${win.id}-${i}`, dataset: { i } }, h('span', { class: 'disc' })));
    const board = h('div', { class: 'rv-board', role: 'grid', tabIndex: 0, 'data-autofocus': '', 'aria-label': 'Reversi board' }, Array.from({ length: 8 }, (_, y) => h('div', { role: 'row', class: 'rv-row' }, cells.slice(y * 8, y * 8 + 8))));
    let game = new Reversi(), at = 19, beat = null;
    const mine = () => !game.over && game.turn === 1;
    const say = (t) => { status.firstChild.textContent = t; };
    const spot = (i) => `${'ABCDEFGH'[i & 7]}${(i >> 3) + 1}`;
    function draw() {
      const legal = new Set(mine() ? game.legal() : []), hints = settings.get('reversiHints');
      cells.forEach((c, i) => {
        const v = game.board[i], ok = legal.has(i);
        c.className = `rv-cell${v ? ` ${NAME[v]}` : ''}${ok ? ' ok' : ''}${ok && hints ? ' hint' : ''}${i === game.last ? ' last' : ''}${i === at ? ' cursor' : ''}`;
        c.setAttribute('aria-label', `${spot(i)}: ${v ? NAME[v] : ok ? 'empty, you can play here' : 'empty'}`);
      });
      board.setAttribute('aria-activedescendant', cells[at].id);
      const { black, white } = game.score; status.lastChild.textContent = `Black ${black}, White ${white}`;
    }
    function step(note = '') {
      draw();
      if (game.over) {
        const { black, white } = game.score, t = black === white ? 'The game is a draw' : black > white ? 'You win' : 'White wins';
        say(`${t}, ${Math.max(black, white)} to ${Math.min(black, white)}.`); os.announce(status.firstChild.textContent); play(black > white ? 'win' : 'ding'); return;
      }
      if (mine()) { say(`${note}${game.passed === -1 ? 'White has no move. ' : ''}Your turn.`); return; }
      say(`${game.passed === 1 ? 'You have no move. ' : ''}White is thinking.`);
      beat?.dispose(); beat = s.child('beat');
      beat.timeout(() => { beat = null; const i = game.choose(settings.get('reversiLevel')); game.play(i); play('click'); os.announce(`White played ${spot(i)}.`); step(`White played ${spot(i)}. `); }, reducedMotion() ? 250 : 650);
    }
    const fresh = () => { beat?.dispose(); beat = null; game = new Reversi(); at = 19; step(); };
    const undo = () => { if (!game.past.length) return; beat?.dispose(); beat = null; if (game.undo(1)) step(); };
    function put(i) { at = i; if (!mine()) { draw(); return; } if (!game.play(i)) { draw(); play('ding'); say('You must turn over at least one white disc.'); return; } play('click'); step(); }
    s.on(board, 'click', (e) => { const c = e.target.closest('.rv-cell'); if (c) put(+c.dataset.i); });
    s.on(board, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const x = at & 7, y = at >> 3, to = { ArrowLeft: x > 0 && at - 1, ArrowRight: x < 7 && at + 1, ArrowUp: y > 0 && at - 8, ArrowDown: y < 7 && at + 8, Home: y * 8, End: y * 8 + 7 }[e.key];
      if (typeof to === 'number') { at = to; draw(); } else if (e.key === 'Enter' || e.key === ' ') put(at); else if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
    });
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New', shortcut: 'F2', action: fresh }, { label: '&Undo', shortcut: 'Ctrl+Z', disabled: !game.past.length, action: undo }, { sep: true }, ...Object.keys(LEVELS).map((k) => ({ label: `&${cap(k)}`, radio: settings.get('reversiLevel') === k, action: () => settings.set('reversiLevel', k) })), { sep: true }, { label: '&Show legal moves', checked: settings.get('reversiHints'), action: () => { settings.set('reversiHints', !settings.get('reversiHints')); draw(); } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: 'Reversi', owner: win, text: 'You are black. Place a disc so that a line of white discs is caught between it and another of yours. Every white disc in between turns black.\n\nIf you cannot turn any over, you miss a turn. When nobody can move, whoever has the most discs wins.' }) }, { label: '&Help and Support', action: () => launch('help') }] },
    ]);
    win.keys({ F2: fresh, 'Mod+Z': undo });
    win.body.append(h('div', { class: 'reversi' }, board), status);
    fresh();
  },
});
