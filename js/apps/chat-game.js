// Tic Tac Toe beside a conversation in Windows Messenger.
import { h, svg } from '../core/util.js';
import { play } from '../core/sound.js';
import { blank, move, result } from '../core/tictactoe.js';

const sign = (c) => svg(c === 'X' ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" fill="none"/></svg>' : '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="3.400" fill="none"/></svg>');

/** The game pane. `note` writes a line in the conversation, `says` lets the other side speak. */
export function chatGame(scope, { other, note, says, close }) {
  let board = blank(), first = 'X', busy = null, at = 4; const score = { X: 0, O: 0, draw: 0 };
  const turn = h('p', { role: 'status' }), tally = h('p'), cells = board.map((_, i) => h('button', { type: 'button', tabIndex: i === at ? 0 : -1, onclick: () => put(i) }));
  const grid = h('div', { class: 'ttt-board', role: 'group', 'aria-label': 'Tic Tac Toe board' }, cells);
  const el = h('section', { class: 'ttt', 'aria-label': 'Tic Tac Toe' }, h('h2', null, 'Tic Tac Toe'), turn, grid, tally, h('div', { class: 'ttt-buttons' }, h('button', { type: 'button', class: 'btn', onclick: () => again() }, 'New Game'), h('button', { type: 'button', class: 'btn', onclick: () => close() }, 'Quit')));
  const step = (i) => { cells[at].tabIndex = -1; at = i; cells[at].tabIndex = 0; cells[at].focus(); };
  function draw() {
    const end = result(board);
    cells.forEach((c, i) => {
      if (c.dataset.sign !== board[i]) { c.dataset.sign = board[i]; c.replaceChildren(...(board[i] ? [sign(board[i])] : [])); }
      c.classList.toggle('o', board[i] === 'O'); c.classList.toggle('won', !!end?.line.includes(i)); c.setAttribute('aria-disabled', String(!!board[i] || !!end || !!busy));
      c.setAttribute('aria-label', `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${board[i] || 'empty'}`);
    });
    turn.textContent = !end ? (busy ? `${other} is thinking.` : 'It is your turn. You are X.') : end.who === 'draw' ? 'The game is a draw.' : end.who === 'X' ? 'You won!' : `${other} won.`;
    tally.textContent = `You ${score.X}, ${other} ${score.O}, draws ${score.draw}`;
  }
  function done() {
    const end = result(board); if (!end) return false;
    score[end.who]++; first = first === 'X' ? 'O' : 'X'; play(end.who === 'X' ? 'notify' : 'click');
    note(end.who === 'draw' ? 'Tic Tac Toe ended in a draw.' : end.who === 'X' ? 'You won the game of Tic Tac Toe.' : `${other} won the game of Tic Tac Toe.`);
    says(end.who === 'X' ? 'Well played! Two threats at once is how to beat me. :)' : end.who === 'O' ? 'Three in a row! Want another try? ;)' : 'A draw. Nobody gives anything away here.'); return true;
  }
  function answer() { busy = scope.timeout(() => { busy = null; board[move(board, 'O')] = 'O'; if (!done()) play('click'); draw(); }, 550); }
  function put(i) { step(i); if (board[i] || busy || result(board)) return; board[i] = 'X'; play('click'); if (!done()) answer(); draw(); }
  function again() { busy?.(); busy = null; board = blank(); if (first === 'O') answer(); draw(); cells[at].focus(); }
  grid.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key]; if (!d) return; e.preventDefault(); const to = at + d; if (to < 0 || to > 8 || (Math.abs(d) === 1 && Math.floor(to / 3) !== Math.floor(at / 3))) return; step(to); });
  draw(); return { el, focus: () => cells[at].focus(), stop: () => busy?.() };
}
