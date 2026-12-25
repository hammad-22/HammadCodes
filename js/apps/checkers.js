// Checkers, against the computer. The person plays black, from the bottom.
import { register, launch } from '../core/registry.js';
import { h, reducedMotion } from '../core/util.js';
import { settings } from '../core/settings.js';
import { play } from '../core/sound.js';
import { Checkers, LEVELS, apply, isDark } from '../core/checkers.js';

const cap = (t) => t[0].toUpperCase() + t.slice(1), spot = (i) => `${'ABCDEFGH'[i & 7]}${8 - (i >> 3)}`;
const NAME = { 1: 'black piece', 2: 'black king', '-1': 'red piece', '-2': 'red king' };
register({
  id: 'checkers', name: 'Checkers', icon: 'checkers', category: 'Games', width: 420, height: 500, minWidth: 290, minHeight: 360, keywords: 'game board draughts jump king',
  open(win, args, os) {
    const s = win.scope, status = h('div', { class: 'statusbar', role: 'status' }, h('span'), h('span'));
    const cells = Array.from({ length: 64 }, (_, i) => h('div', { class: `ck-cell${isDark(i) ? ' dark' : ''}`, role: 'gridcell', id: `ck${win.id}-${i}`, dataset: { i } }));
    const board = h('div', { class: 'rv-board ck-board', role: 'grid', tabIndex: 0, 'data-autofocus': '', 'aria-label': 'Checkers board' }, Array.from({ length: 8 }, (_, y) => h('div', { role: 'row', class: 'rv-row' }, cells.slice(y * 8, y * 8 + 8))));
    let game = new Checkers(), at = 40, path = [], beat = null;
    const mine = () => !game.over && game.turn === 1, say = (t) => { status.firstChild.textContent = t; };
    /** The person's legal moves that begin with the squares chosen so far. */
    const open = () => (mine() ? game.legal().filter((m) => path.every((p, k) => m.path[k] === p)) : []);
    function draw() {
      const list = open(), starts = new Set(list.map((m) => m.path[0])), ends = new Set(path.length ? list.flatMap((m) => m.path.slice(path.length)) : []);
      const shown = path.length > 1 ? apply(game.board, { path, taken: list[0].taken.slice(0, path.length - 1) }) : game.board, hints = settings.get('checkersHints');
      cells.forEach((c, i) => {
        const v = shown[i], can = path.length ? ends.has(i) : starts.has(i);
        c.className = `ck-cell${isDark(i) ? ' dark' : ''}${can ? ' can' : ''}${can && hints ? ' hint' : ''}${i === path.at(-1) ? ' held' : ''}${game.last?.path.includes(i) && !path.length ? ' trail' : ''}${i === at ? ' cursor' : ''}`;
        c.replaceChildren(v ? h('span', { class: `piece ${v > 0 ? 'black' : 'red'}${Math.abs(v) === 2 ? ' king' : ''}` }) : '');
        c.setAttribute('aria-label', `${spot(i)}: ${v ? NAME[v] : 'empty'}${can ? path.length ? ', you can move here' : ', can move' : ''}`); c.setAttribute('aria-selected', String(i === path.at(-1)));
      });
      board.setAttribute('aria-activedescendant', cells[at].id); status.lastChild.textContent = `Black ${game.count(1)}, Red ${game.count(-1)}`;
    }
    function step(note = '') {
      path = []; draw();
      if (game.over) { say(game.winner === 1 ? 'You win.' : game.winner ? 'Red wins.' : 'The game is a draw.'); os.announce(status.firstChild.textContent); play(game.winner === 1 ? 'win' : 'ding'); return; }
      if (mine()) { say(`${note}${game.legal()[0].taken.length ? 'You must jump.' : 'Your turn.'}`); return; }
      say('Red is thinking.'); beat?.dispose(); beat = s.child('beat');
      beat.timeout(() => { beat = null; const m = game.choose(settings.get('checkersLevel')); game.play(m); play('click'); const t = `Red ${m.taken.length ? 'jumped' : 'moved'} from ${spot(m.path[0])} to ${spot(m.path.at(-1))}. `; os.announce(t); step(t); }, reducedMotion() ? 250 : 600);
    }
    const fresh = () => { beat?.dispose(); beat = null; game = new Checkers(); at = 40; step(); };
    const undo = () => { if (!game.past.length) return; beat?.dispose(); beat = null; if (game.undo(1)) step(); };
    function touch(i) {
      at = i; if (!mine()) { draw(); return; }
      if (path.length) {
        const list = open().filter((m) => m.path.indexOf(i, path.length) > 0);
        if (list.length) {
          const cut = list[0].path.indexOf(i, path.length) + 1, head = list[0].path.slice(0, cut).join();
          if (list.length === 1) { game.play(list[0]); play('click'); step(); return; }
          if (list.every((m) => m.path.slice(0, cut).join() === head)) { path = list[0].path.slice(0, cut); play('click'); draw(); say('Choose where to jump next.'); return; }
          say('Choose the next square on the way.'); draw(); return;
        }
        if (path.length > 1) { draw(); return; } // in the middle of a jump
      }
      if (game.legal().some((m) => m.path[0] === i)) { path = path[0] === i ? [] : [i]; draw(); return; }
      if (game.board[i] > 0) { play('ding'); say(game.legal()[0].taken.length ? 'You must jump with another piece.' : 'That piece cannot move.'); }
      path = []; draw();
    }
    s.on(board, 'click', (e) => { const c = e.target.closest('.ck-cell'); if (c) touch(+c.dataset.i); });
    s.on(board, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const x = at & 7, y = at >> 3, to = { ArrowLeft: x > 0 && at - 1, ArrowRight: x < 7 && at + 1, ArrowUp: y > 0 && at - 8, ArrowDown: y < 7 && at + 8, Home: y * 8, End: y * 8 + 7 }[e.key];
      if (typeof to === 'number') { at = to; draw(); } else if (e.key === 'Enter' || e.key === ' ') touch(at); else if (e.key === 'Escape' && path.length) { path = []; draw(); e.stopPropagation(); } else if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
    });
    win.setMenu(() => [
      { label: '&Game', items: [{ label: '&New', shortcut: 'F2', action: fresh }, { label: '&Undo', shortcut: 'Ctrl+Z', disabled: !game.past.length, action: undo }, { sep: true }, ...LEVELS.map((k) => ({ label: `&${cap(k)}`, radio: settings.get('checkersLevel') === k, action: () => settings.set('checkersLevel', k) })), { sep: true }, { label: '&Show legal moves', checked: settings.get('checkersHints'), action: () => { settings.set('checkersHints', !settings.get('checkersHints')); draw(); } }, { sep: true }, { label: 'E&xit', action: () => win.close() }] },
      { label: '&Help', items: [{ label: '&How to play', icon: 'help', action: () => os.dialogs.alert({ title: 'Checkers', owner: win, text: 'You are black. Click a piece, then the square to move it to. Pieces move diagonally forward, one square at a time.\n\nJump over a red piece to take it. If you can jump, you must, and one piece may make several jumps in a turn. A piece that reaches the far side becomes a king and can also move backward.\n\nYou win when red cannot move.' }) }, { label: '&Help and Support', action: () => launch('help') }] },
    ]);
    win.keys({ F2: fresh, 'Mod+Z': undo }); win.body.append(h('div', { class: 'reversi checkers' }, board), status); win.game = () => game; win.redraw = () => step();
    fresh();
  },
});
