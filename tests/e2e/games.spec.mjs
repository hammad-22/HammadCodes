import { test, expect, desk, launch, menu, center, drag } from './helpers.mjs';

const dbg = (page, fn, arg) => page.evaluate(([f, a]) => new Function('d', 'a', `return (${f})(d, a)`)(XP.os.wm.windows.find((w) => w.debug).debug, a), [fn.toString(), arg]);

test('Minesweeper: open, flag, keyboard, levels', async ({ page }) => {
  await desk(page); await launch(page, 'mines'); await page.locator('.mine').nth(0).click({ button: 'right' }); await expect(page.locator('.led').first()).toHaveText('009'); await page.locator('.mine').nth(0).click(); await expect(page.locator('.mine').nth(0)).not.toHaveClass(/open/); await page.locator('.mine').nth(40).click(); expect(await page.locator('.mine.open').count()).toBeGreaterThan(8); await expect.poll(async () => page.locator('.led').last().innerText()).not.toBe('000');
  await page.keyboard.press('F2'); await expect(page.locator('.mine.open')).toHaveCount(0); await page.locator('.mine-grid').focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('f'); await expect(page.locator('.led').first()).toHaveText('009'); await menu(page, 'Game', 'Expert'); await expect(page.locator('.mine')).toHaveCount(480); const w = await page.locator('.window.active').boundingBox(), g = await page.locator('.mine-grid').boundingBox(); expect(w.width).toBeGreaterThan(g.width);
});
test('Solitaire: deal, drag, undo, resize', async ({ page }) => {
  await desk(page); await launch(page, 'solitaire'); await page.locator('.slot-stock').click({ force: true, position: { x: 20, y: 20 } }); expect(await dbg(page, (d) => d.game.waste.length)).toBe(1); await page.keyboard.press('Control+z'); expect(await dbg(page, (d) => d.game.waste.length)).toBe(0);
  await dbg(page, (d) => { const g = d.game; g.tab = [[{ s: 0, r: 13, up: true, id: 12 }], [{ s: 1, r: 12, up: true, id: 24 }], [], [], [], [], []]; g.waste = []; g.stock = Array.from({ length: 52 }, (_, id) => ({ s: Math.floor(id / 13), r: (id % 13) + 1, up: false, id })).filter((c) => c.id !== 12 && c.id !== 24); d.layout(false); });
  const at = await center(page.locator('.card.up[aria-label="Queen of hearts"]')), to = await center(page.locator('.card.up[aria-label="King of spades"]')); await drag(page, at, [900, 500]); expect(await dbg(page, (d) => d.game.tab[1].length)).toBe(1); await page.waitForTimeout(250); await drag(page, at, to); expect(await dbg(page, (d) => d.game.tab[0].length)).toBe(2);
});
test('Solitaire: winning celebrates and a new game stops the party', async ({ page }) => { await desk(page); await launch(page, 'solitaire'); await dbg(page, (d) => { const g = d.game; g.stock = []; g.waste = []; g.tab = [0, 1, 2, 3].map((s) => Array.from({ length: 13 }, (_, i) => ({ s, r: 13 - i, up: true, id: s * 13 + 12 - i }))).concat([[], [], []]); d.layout(false); }); await menu(page, 'Game', 'Finish Game'); await expect(page.locator('.statusbar').last()).toContainText('You won!', { timeout: 12000 }); await expect(page.locator('.party')).toBeVisible(); await page.keyboard.press('F2'); await expect(page.locator('.party')).toHaveCount(0); });
test('FreeCell: pick a numbered game, drag to a free cell, undo, long move, statistics', async ({ page }) => {
  await desk(page); await launch(page, 'freecell'); await page.keyboard.press('F3'); await page.locator('.window.active input').fill('0'); await page.keyboard.press('Enter'); await expect(page.locator('.field-error')).toHaveText('That is not a game number.'); await page.locator('.window.active input').fill('1'); await page.keyboard.press('Enter');
  await expect(page.locator('section.window.active')).toContainText('FreeCell Game #1'); expect(await dbg(page, (d) => d.game.number)).toBe(1); await page.waitForTimeout(400);
  const last = await dbg(page, (d) => d.game.tab[0].at(-1).id); const cell = await center(page.locator('.slot-cell').nth(1)), tail = async (i) => { const b = await page.locator('.slot-tab').nth(i).boundingBox(); const all = await page.locator('.card.up').all(); let best = null; for (const e of all) { const q = await e.boundingBox(); if (Math.abs(q.x - b.x) < 3 && (!best || q.y > best.y)) best = q; } return [best.x + best.width / 2, best.y + best.height / 2]; };
  await drag(page, await tail(0), cell); expect(await dbg(page, (d) => d.game.cell[1][0]?.id)).toBe(last); await page.keyboard.press('Control+z'); expect(await dbg(page, (d) => d.game.cell[1].length)).toBe(0);
  await menu(page, 'Game', 'Statistics'); await expect(page.locator('.window.active')).toContainText('Games played:1'); await page.keyboard.press('Escape');
});
test('FreeCell: finishing wins and counts the win', async ({ page }) => {
  await desk(page); await launch(page, 'freecell'); await dbg(page, (d) => { const g = d.game; g.found = [[], [], [], []]; g.cell = [[], [], [], []]; g.tab = [0, 1, 2, 3].map((s) => Array.from({ length: 13 }, (_, i) => ({ s, r: 13 - i, up: true, id: s * 13 + 12 - i }))).concat([[], [], [], []]); d.layout(false); });
  await menu(page, 'Game', 'Finish Game'); await expect(page.locator('.statusbar').last()).toContainText('You won!', { timeout: 12000 }); expect(await page.evaluate(() => XP.os.settings.get('cardStats').freecell.won)).toBe(1);
});
test('Spider: deal a row, refuse a deal over an empty column, collect a run, change suits', async ({ page }) => {
  await desk(page); await launch(page, 'spider'); await page.locator('.slot-stock').click({ force: true, position: { x: 20, y: 20 } }); expect(await dbg(page, (d) => d.game.stock.length)).toBe(40);
  await dbg(page, (d) => { const g = d.game, all = [...g.tab.flat(), ...g.stock].sort((a, b) => a.id - b.id); g.tab = Array.from({ length: 10 }, () => []); g.tab[0] = all.slice(1, 13).reverse(); g.tab[1] = [all[0]]; g.tab[0].concat(g.tab[1]).forEach((k) => { k.up = true; }); g.stock = all.slice(13, 63); g.tab[3] = all.slice(63).map((k) => ({ ...k, up: false })); g.tab[3].at(-1).up = true; d.layout(false); });
  await page.waitForTimeout(300); await page.locator('.slot-stock').click({ force: true, position: { x: 20, y: 20 } }); await expect(page.locator('.window.active')).toContainText('at least one card in every column'); await page.keyboard.press('Enter');
  await drag(page, await center(page.locator('.slot-tab').nth(1)), await center(page.locator('.slot-tab').nth(0))); expect(await dbg(page, (d) => d.game.found[0].length)).toBe(13);
  await menu(page, 'Game', 'Difficulty'); await page.getByLabel('Difficult: Four Suits').check(); await page.getByRole('button', { name: 'OK' }).click(); expect(await dbg(page, (d) => new Set([...d.game.tab.flat(), ...d.game.stock].map((k) => k.s)).size)).toBe(4);
});
test('Card games play from the keyboard', async ({ page }) => {
  await desk(page); for (const id of ['freecell', 'spider']) { await launch(page, id); await page.locator('.window.active .cards').focus(); for (const k of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'h']) await page.keyboard.press(k); await expect(page.locator('.window.active .hint')).toHaveCount(1); await page.locator('.window.active .cards').focus(); }
  await page.keyboard.press('d'); expect(await dbg(page, () => XP.os.wm.active.debug.game.stock.length)).toBe(40);
});
test('Hearts: pass three, play by the rules, finish a hand, see the score', async ({ page }) => {
  await desk(page); await launch(page, 'hearts'); const btn = page.locator('.hearts-pass'), hand = page.locator('.hearts .card.up'); await expect(btn).toBeDisabled(); await page.waitForTimeout(300);
  for (const i of [0, 1, 2]) { const id = await dbg(page, (d, k) => d.game.hands[0][k].id, i); const spot = await page.evaluate((x) => { const e = [...document.querySelectorAll('.hearts .card')].find((c) => c._id === x), b = e.getBoundingClientRect(); return [b.x + 8, b.y + 30]; }, id); await page.mouse.click(...spot); }
  await expect(btn).toBeEnabled(); await btn.click(); await expect.poll(() => dbg(page, (d) => [d.game.phase, d.game.hands[0].length, d.game.got.length])).toEqual(['play', 13, 3]);
  await dbg(page, (d) => { const g = d.game; while (g.played < 49 || g.turn !== 0 || g.phase !== 'play') { if (g.phase === 'trick') { if (g.played >= 48) break; g.collect(); } else g.play(g.choosePlay()); if (g.played > 48 && g.turn === 0) break; } d.step(); });
  await page.locator('.hearts').focus(); await expect.poll(async () => { if (await dbg(page, (d) => d.game.phase === 'play' && d.game.turn === 0)) await page.keyboard.press('Enter'); return page.locator('.score-sheet').count(); }, { timeout: 20000 }).toBe(1); await expect(page.locator('.score-sheet tbody tr')).toHaveCount(2); await page.keyboard.press('Enter'); await expect(page.locator('.score-sheet')).toHaveCount(0); await expect.poll(() => dbg(page, (d) => [d.game.round, d.game.hands[0].length])).toEqual([1, 13]); await expect(hand).toHaveCount(13);
});
test('Pinball: launch, flip, pause on blur, resume, minimize', async ({ page }) => {
  await desk(page); await launch(page, 'pinball'); await page.locator('.pb-cover .btn').click(); await expect.poll(() => dbg(page, (d) => d.game.waiting)).toBe(true); await page.keyboard.down('Space'); await page.waitForTimeout(700); await page.keyboard.up('Space'); await expect.poll(() => dbg(page, (d) => d.game.balls[0]?.y ?? 0)).toBeLessThan(700);
  await page.keyboard.down('z'); await expect.poll(() => dbg(page, (d) => d.game.world.flippers[0].angle)).toBeLessThan(-0.4); await page.keyboard.up('z'); await expect.poll(() => dbg(page, (d) => d.game.world.flippers[0].angle)).toBeGreaterThan(0.45);
  await launch(page, 'calculator'); expect(await dbg(page, (d) => d.paused)).toBe(true); const t = await dbg(page, (d) => d.game.time); await page.waitForTimeout(300); expect(await dbg(page, (d) => d.game.time)).toBe(t); await page.locator('.window', { hasText: 'Darkroom Pinball' }).locator('.titlebar').first().click({ position: { x: 100, y: 12 } }); await page.locator('.pb-cover .btn').click(); await expect.poll(() => dbg(page, (d) => d.game.time)).toBeGreaterThan(t);
  await page.locator('.window.active').getByRole('button', { name: 'Minimize' }).click(); expect(await dbg(page, (d) => d.paused && !d.running)).toBe(true);
});
test('Pinball: changes keys and saves a high score', async ({ page }) => {
  await desk(page); await launch(page, 'pinball'); await menu(page, 'Options', 'Controls'); await page.getByRole('button', { name: /^Left flipper/ }).click(); await page.keyboard.press('a'); await page.getByRole('button', { name: 'OK' }).click(); await page.locator('.pb-cover .btn').click(); await page.keyboard.down('a'); await expect.poll(() => dbg(page, (d) => d.game.input.left)).toBe(true); await page.keyboard.up('a');
  await dbg(page, (d) => { d.game.score = 123456; d.game.ball = 3; d.game.balls = []; d.game.pending = []; }); await page.locator('.window.active input').fill('Ansel <b>', { timeout: 9000 }); await page.keyboard.press('Enter'); await expect(page.locator('.pb-board')).toContainText('Ansel <b>'); await page.reload(); await launch(page, 'pinball'); await expect(page.locator('.pb-board')).toContainText('123,456');
});
test('Pinball: the launch prompt goes away once the ball is in play', async ({ page }) => {
  await desk(page); await launch(page, 'pinball'); await page.locator('.pb-cover .btn').click(); const message = page.locator('.pb-message'); await expect(message).toContainText('Load the camera');
  // Keep the ball in play and out of trouble, so no other message can replace the prompt.
  await dbg(page, (d) => { const b = d.game.balls[0]; Object.defineProperty(d.game, 'waiting', { get: () => false }); d.game.advance = () => 1; return !!b; });
  await expect(message).toHaveText('', { timeout: 5000 });
});

test('Deep Orbit: launch, fly a mission, keep its own scores', async ({ page }) => {
  await desk(page); await launch(page, 'orbit'); await expect(page.locator('.pb-cover')).toContainText('Deep Orbit Pinball'); await page.locator('.pb-cover .btn').click(); await expect.poll(() => dbg(page, (d) => d.game.waiting)).toBe(true);
  await page.keyboard.down('Space'); await page.waitForTimeout(900); await page.keyboard.up('Space'); await expect.poll(() => dbg(page, (d) => d.game.waiting)).toBe(false);
  await dbg(page, (d) => { d.game.crested(); }); await expect(page.locator('.pb-shot')).toContainText('Shakedown Flight'); await expect(page.locator('.pb-dots.cyan .on')).toHaveCount(5);
  await dbg(page, (d) => { d.game.progress('ramp'); d.game.progress('ramp'); }); await expect(page.locator('.pb-dots.gold .on')).toHaveCount(3);
  await dbg(page, (d) => { d.game.saving = false; d.game.saveUntil = 0; d.game.score = 777; d.game.bonus = 0; d.game.ball = 3; d.game.balls = []; d.game.pending = []; }); await page.locator('.window.active input').fill('Ada', { timeout: 9000 }); await page.keyboard.press('Enter'); await expect(page.locator('.pb-board')).toContainText('Ada');
  expect(await page.evaluate(() => [XP.os.settings.get('orbitScores').length, XP.os.settings.get('pinballScores').length])).toEqual([1, 0]);
});
test('Spades: bid, follow suit, finish a hand, see both sides\' scores', async ({ page }) => {
  await desk(page); await launch(page, 'spades'); const box = page.locator('.bid-box'), table = page.locator('.spades'); await expect(box).toBeVisible();
  await table.focus(); await page.keyboard.press('Enter'); await expect(box.getByRole('button', { name: '3', exact: true })).toBeFocused(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await expect(box).toBeHidden(); await expect(page.locator('.seat-0')).toContainText('bid 4, took 0');
  await expect.poll(() => dbg(page, (d) => [d.game.phase, d.game.bids.every((b) => b !== null), d.game.turn])).toEqual(['play', true, 0]); await expect(page.locator('.seat-2')).toContainText('bid');
  const spade = await dbg(page, (d) => d.game.hands[0].findIndex((c) => c.s === 0)); if (spade >= 0) { await page.keyboard.press('End'); expect(await dbg(page, (d) => d.game.legal().every((c) => c.s))).toBe(true); }
  await dbg(page, (d) => { const g = d.game; while (g.played < 49 || g.turn !== 0 || g.phase !== 'play') { if (g.phase === 'trick') { if (g.played >= 48) break; g.collect(); } else g.play(g.choosePlay()); } d.step(); });
  await expect.poll(async () => { if (await dbg(page, (d) => d.game.phase === 'play' && d.game.turn === 0)) await page.keyboard.press('Enter'); return page.locator('.score-sheet').count(); }, { timeout: 20000 }).toBe(1);
  await expect(page.locator('.score-sheet th')).toHaveText(['You and Lease', 'Lens and Level']); expect(await dbg(page, (d) => d.game.tricks.reduce((a, b) => a + b))).toBe(13); await page.keyboard.press('Enter'); await expect.poll(() => dbg(page, (d) => [d.game.round, d.game.hands[0].length, d.game.dealer])).toEqual([1, 13, 0]);
  await expect(box).toBeVisible({ timeout: 6000 }); await expect(page.locator('.spades .card.up')).toHaveCount(13);
});
test('Backgammon: choose, move, undo, drag, let red play, and win', async ({ page }) => {
  await desk(page); await launch(page, 'backgammon'); const w = page.locator('[data-app="backgammon"]'), table = w.locator('.bg-table');
  const roll = (dice, more = '') => dbg(page, (d, [r, x]) => { const g = d.game; if (x) g.board = JSON.parse(x); const G = g.constructor, n = new G(); n.board = g.board; n.turn = 1; n.left = []; n.options = []; n.past = []; let k = 0; n.rng = () => [(r[0] - 0.5) / 6, (r[1] - 0.5) / 6][k++] ?? 0.4; n.pass(); d.game = n; d.step(); }, [dice, more]);
  await roll([6, 5]); await expect(w.locator('.statusbar')).toContainText('Your turn: 6 and 5');
  await table.focus(); for (let i = 0; i < 8 && !(await w.locator('.bg-point.cursor[data-p="24"]').count()); i++) await page.keyboard.press('ArrowRight'); /* the first, random roll decides where the mark starts */ await page.keyboard.press('Enter'); await expect(w.locator('.bg-man.held')).toHaveCount(1); await expect(w.locator('.bg-point.can')).toHaveCount(2); await page.keyboard.press('Escape'); await expect(w.locator('.bg-man.held')).toHaveCount(0);
  const spot = (p) => page.evaluate((n) => { const b = document.querySelector(`.bg-point[data-p="${n}"]`).getBoundingClientRect(); return [b.x + b.width / 2, n > 12 ? b.y + 14 : b.bottom - 14]; }, p);
  await page.mouse.click(...await spot(24)); await page.mouse.click(...await spot(18)); await expect.poll(() => dbg(page, (d) => [d.game.board[0][24], d.game.board[0][18], d.game.left])).toEqual([1, 1, [5]]);
  await page.keyboard.press('Control+z'); expect(await dbg(page, (d) => [d.game.board[0][24], d.game.left.length])).toEqual([2, 2]);
  await drag(page, await spot(24), await spot(13)); await expect.poll(() => dbg(page, (d) => [d.game.board[0][24], d.game.board[0][13]])).toEqual([1, 6]);
  await expect.poll(() => dbg(page, (d) => d.game.turn === 0 && !d.waiting), { timeout: 15000 }).toBe(true); expect(await dbg(page, (d) => d.game.board[1].reduce((a, c, p) => a + c * p, 0))).not.toBe(167);
  const end = [Array(26).fill(0), Array(26).fill(0)]; end[0][0] = 13; end[0][1] = 2; end[1][6] = 15; await roll([2, 1], JSON.stringify(end));
  await table.focus(); for (let i = 0; i < 4; i++) await page.keyboard.press('Enter'); await expect(page.getByRole('alertdialog')).toContainText('You win! It was a gammon'); await page.getByRole('alertdialog').getByRole('button', { name: 'Yes' }).click(); await expect.poll(() => dbg(page, (d) => d.game.board[0][0])).toBe(0);
});

test('Minesweeper and cards: the keyboard mark shows only while the keyboard is in use', async ({ page }) => {
  await desk(page); const w = await launch(page, 'mines'), mark = (sel) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).outlineStyle); expect(await mark('.mine.cursor')).toBe('none'); await page.keyboard.press('ArrowRight'); expect(await mark('.mine.cursor')).toBe('dotted'); await w.locator('.mine').nth(40).click(); expect(await mark('.mine.cursor')).toBe('none');
  await expect(w.locator('.mine-led svg g')).toHaveCount(6); await launch(page, 'solitaire'); expect(await mark('.card.cursor, .slot.cursor')).toBe('none'); await page.keyboard.press('ArrowRight'); expect(await mark('.card.cursor, .slot.cursor')).toBe('solid');
});

test('Spider: Deal! in the menu bar deals at once, and the score on the table points out a move', async ({ page }) => {
  await desk(page); const w = await launch(page, 'spider'); await expect(w.locator('.score-box')).toContainText('500'); await expect(w.locator('.statusbar')).toBeHidden(); await w.locator('.score-box').click(); await expect(w.locator('.card.hint, .slot.hint').first()).toBeVisible();
  await w.getByRole('menuitem', { name: 'Deal!' }).click(); await expect.poll(() => dbg(page, (d) => d.game.stock.length)).toBe(40); await expect(page.locator('.menu')).toHaveCount(0); await w.getByRole('menuitem', { name: 'Game', exact: true }).click(); await page.keyboard.press('ArrowRight'); await expect(page.locator('.menu')).toContainText('How to play');
});

test('FreeCell keeps a king who watches the pointer, and Spider shows a pile for each deal left', async ({ page }) => {
  await desk(page); const w = await launch(page, 'freecell'), king = w.locator('.card-king'), b = await w.locator('.cards').boundingBox(); await page.mouse.move(b.x + 40, b.y + 40); await expect(king).toHaveClass(/left/); await page.mouse.move(b.x + b.width - 40, b.y + 40); await expect(king).not.toHaveClass(/left/);
  const [k, l, r] = await Promise.all([king, w.locator('[data-pile="cell3"]'), w.locator('[data-pile="found0"]')].map((e) => e.boundingBox())); expect(k.x).toBeGreaterThanOrEqual(l.x + l.width - 1); expect(k.x + k.width).toBeLessThanOrEqual(r.x + 1);
  const s = await launch(page, 'spider'), piles = () => s.locator('.card').evaluateAll((l2) => new Set(l2.filter((e) => e._pile[0] === 'stock').map((e) => e.style.transform)).size); expect(await piles()).toBe(5); await page.keyboard.press('d'); await expect.poll(piles).toBe(4);
});
