// Tic Tac Toe for a Windows Messenger conversation. The board is nine cells of
// 'X', 'O' or ''. No DOM.
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const blank = () => Array(9).fill('');
/** { who, line } once somebody has three in a row, { who: 'draw' } when the board is full, or null. */
export function result(b) {
  const line = LINES.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]);
  return line ? { who: b[line[0]], line } : b.every(Boolean) ? { who: 'draw', line: [] } : null;
}
const gap = (b, who) => { for (const l of LINES) { const open = l.filter((i) => !b[i]); if (open.length === 1 && l.filter((i) => b[i] === who).length === 2) return open[0]; } return -1; };
/** A friendly opponent: it takes a win and stops yours, but two threats at once beat it. */
export function move(b, me, rnd = Math.random) {
  const you = me === 'X' ? 'O' : 'X', win = gap(b, me); if (win >= 0) return win;
  const stop = gap(b, you); if (stop >= 0) return stop;
  const free = b.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0); if (!free.length) return -1;
  if (!b[4] && rnd() < 0.7) return 4;
  const corners = free.filter((i) => i !== 4 && i % 2 === 0), list = corners.length && rnd() < 0.7 ? corners : free;
  return list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
}
