import { test, expect, desk, launch, menu } from './helpers.mjs';

const game = (page, fn, arg) => page.evaluate(([f, a]) => { const w = XP.os.wm.windows.find((q) => q.appId === 'inkwell'); return new Function('g', 'a', 'w', `return (${f})(g, a, w)`)(w.ink.game, a, w); }, [fn.toString(), arg]);
const open = async (page, start = true) => { await launch(page, 'inkwell'); const w = page.locator('[data-app="inkwell"]'); if (start) await w.getByRole('button', { name: 'Start' }).click(); return w; };
const spot = async (w, x, y) => { const b = await w.locator('.ink-page').boundingBox(); return [b.x + (x / 16) * b.width, b.y + (y / 16) * b.height]; };

test('Inkwell: a drawn line turns the marble, and wells, spills and time end a board', async ({ page }) => {
  await desk(page); const w = await open(page, false); await expect(w).toContainText('First drop'); expect(await game(page, (g) => g.balls.length)).toBe(0); await page.keyboard.press('Space'); await expect(w.locator('.ink-note')).toBeHidden();
  await expect.poll(() => game(page, (g) => g.balls.length)).toBe(1);
  // One marble crossing the page, and a line drawn in its way.
  await game(page, (g) => { g.queue = []; g.balls = [{ x: 2, y: 10, vx: 1.2, vy: 0, color: 1, turn: 0 }]; g.board = { ...g.board, speed: 1.2 }; });
  await page.mouse.move(...await spot(w, 5, 8.5)); await page.mouse.down(); await page.mouse.move(...await spot(w, 5, 11.5), { steps: 6 }); await page.mouse.up(); expect(await game(page, (g) => g.strokes.length)).toBe(1);
  await expect.poll(() => game(page, (g) => g.balls[0].vx < 0)).toBe(true); expect(await game(page, (g) => g.strokes.length)).toBe(0);
  await game(page, (g) => { g.balls[0].color = 2; g.balls[0].x = 4; g.balls[0].y = 4; }); await expect(w.getByRole('img', { name: '1 of 3 spills' })).toBeVisible(); await expect(w.getByRole('img', { name: 'Waiting: blue' })).toBeVisible();
  await game(page, (g) => { g.queue = []; g.balls = [{ x: 4, y: 4, vx: 0, vy: 0, color: 1, turn: 0 }]; }); await expect(w.getByText('Board cleared')).toBeVisible(); expect(await page.evaluate(() => [XP.os.settings.get('inkBoard'), XP.os.settings.get('inkBest')[0] > 100])).toEqual([1, true]);
  await expect(w.getByRole('button', { name: 'Next Board' })).toBeFocused(); await page.keyboard.press('Enter'); await expect(w).toContainText('Two wells'); await w.getByRole('button', { name: 'Start' }).click();
  await game(page, (g) => { g.time = 0.2; }); await expect(w.getByText('Time is up')).toBeVisible(); await w.getByRole('button', { name: 'Try Again' }).click(); await expect(w.locator('.ink-note')).toBeHidden(); expect(await game(page, (g) => g.time > 100)).toBe(true);
});

test('Inkwell: the keyboard draws, the eraser rubs out, and the game waits when left alone', async ({ page }) => {
  await desk(page); const w = await open(page); await expect(w.locator('.ink-page')).toBeFocused(); await game(page, (g) => { g.queue = [1]; g.next = 99; g.balls = [{ x: 2, y: 13, vx: 0.01, vy: 0, color: 1, turn: 0 }]; g.board = { ...g.board, speed: 0.01 }; });
  await page.keyboard.press('Space'); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space'); expect(await game(page, (g) => [g.strokes.length, g.strokes[0].points.at(-1).x])).toEqual([1, 10]);
  await page.keyboard.press('Delete'); expect(await game(page, (g) => g.strokes.length)).toBe(0);
  const line = async () => { await page.mouse.move(...await spot(w, 5, 5)); await page.mouse.down(); await page.mouse.move(...await spot(w, 8, 5), { steps: 4 }); await page.mouse.up(); };
  await line(); await page.mouse.click(...await spot(w, 6, 5.1), { button: 'right' }); expect(await game(page, (g) => g.strokes.length)).toBe(0); await expect(page.locator('.menu')).toHaveCount(0);
  await line(); await w.getByRole('button', { name: 'Eraser' }).click(); await page.mouse.click(...await spot(w, 6, 5)); expect(await game(page, (g) => g.strokes.length)).toBe(0);
  await launch(page, 'calculator'); await expect(w.getByText('Paused')).toBeVisible(); const t = await game(page, (g) => g.time); await page.waitForTimeout(300); expect(await game(page, (g) => g.time)).toBe(t);
  await w.getByRole('button', { name: 'Continue' }).last().click(); await expect.poll(() => game(page, (g) => g.time)).toBeLessThan(t); await page.keyboard.press('p'); await expect(w.getByText('Paused')).toBeVisible();
});

test('Inkwell: boards open one by one, and best scores can be read and reset', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.settings.set('inkBoard', 5); XP.os.settings.set('inkBest', { 0: 310, 4: 420 }); }); const w = await open(page, false); await expect(w).toContainText('Color gates');
  await w.locator('.menubar-item', { hasText: 'Game' }).click(); await page.getByRole('menuitem', { name: 'Intermediate' }).hover(); await expect(page.getByRole('menuitemradio', { name: '3 Four corners' })).toHaveAttribute('aria-disabled', 'true'); await page.getByRole('menuitemradio', { name: '1 Cracks' }).click(); await expect(w).toContainText('5. Cracks');
  await menu(page, 'Game', 'Best Scores'); const d = page.getByRole('dialog', { name: 'Best Scores' }); await expect(d.locator('tfoot')).toContainText('730'); await d.getByRole('button', { name: 'Reset Scores' }).click(); await expect(d.locator('tfoot')).toContainText('0'); await d.getByRole('button', { name: 'OK' }).click();
  await menu(page, 'Help', 'How to Play'); await expect(page.getByText('three spills spoil the page')).toBeVisible();
});

test('Inkwell on a phone: a finger draws and nothing scrolls', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, baseURL }), page = await ctx.newPage(); await desk(page); const w = await open(page);
  const [x, y] = await spot(w, 5, 9), c = await ctx.newCDPSession(page), touch = (type, px, py) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }] });
  await game(page, (g) => { g.queue = [1]; g.next = 99; g.balls = [{ x: 2, y: 13, vx: 0.01, vy: 0, color: 1, turn: 0 }]; g.board = { ...g.board, speed: 0.01 }; });
  await touch('touchStart', x, y); for (let i = 1; i < 6; i++) await touch('touchMove', x + i * 15, y - i * 8); await touch('touchEnd'); expect(await game(page, (g) => [g.strokes.length, g.strokes[0].points.length > 3])).toEqual([1, true]); await ctx.close();
});
