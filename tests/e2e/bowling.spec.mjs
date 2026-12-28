import { test, expect, desk, launch, menu } from './helpers.mjs';

const W = '[data-app="bowling"]', ask = (page, fn) => page.evaluate((f) => { const b = XP.os.wm.windows.find((q) => q.appId === 'bowling').bowl; return new Function('b', `return (${f})(b)`)(b); }, fn.toString());
test('the keyboard aims and rolls, the cans fall, and the sheet is marked', async ({ page }) => {
  await desk(page); await launch(page, 'bowling'); const w = page.locator(W), lane = w.locator('canvas'); await expect(lane).toBeFocused(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowUp'); await expect(w.getByRole('slider', { name: 'Position' })).toHaveValue('4'); await expect(w.getByRole('slider', { name: 'Speed' })).toHaveValue('64');
  await page.keyboard.press('Space'); await expect(w.getByRole('button', { name: 'Roll' })).toBeDisabled(); await expect.poll(() => ask(page, (b) => b.sheets[0].frames.flat().length), { timeout: 15000 }).toBe(1); const n = await ask(page, (b) => b.sheets[0].frames[0][0]);
  await expect(w.locator('.marks').first()).toHaveText(n === 10 ? 'X' : n ? String(n) : '-'); await expect.poll(() => ask(page, (b) => b.state)).toBe('aim'); expect(await ask(page, (b) => b.alley.up.length)).toBe(n === 10 ? 10 : 10 - n); await expect(lane).toHaveAttribute('aria-label', n === 10 ? /frame 2/ : /frame 1/);
});
test('pushing the ball up the lane rolls it', async ({ page }) => {
  await desk(page); await launch(page, 'bowling'); const r = await page.locator(`${W} canvas`).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height - 30; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 30, y); expect(Number(await page.getByRole('slider', { name: 'Position' }).inputValue())).toBeGreaterThan(5);
  await page.mouse.move(x + 30, y - 60, { steps: 4 }); await page.mouse.move(x + 32, y - 150, { steps: 4 }); await page.mouse.up(); expect(await ask(page, (b) => b.state)).toBe('roll');
});
test('a game against the computer goes to the end and keeps the best score', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await desk(page); await launch(page, 'bowling'); await menu(page, 'Game', 'Against the computer'); const w = page.locator(W); await expect(w.locator('tbody tr')).toHaveCount(2);
  for (let i = 0; i < 60 && !(await ask(page, (b) => b.ended)); i++) { await expect.poll(() => ask(page, (b) => b.ended || (b.state === 'aim' && b.who === 0)), { timeout: 8000, intervals: [30] }).toBe(true); if (!(await ask(page, (b) => b.ended))) await w.getByRole('button', { name: 'Roll' }).click(); }
  await expect(w.getByRole('button', { name: 'Play Again' })).toBeFocused(); const [a, b] = await ask(page, (q) => q.sheets.map((z) => z.total)); expect(await page.evaluate(() => XP.os.settings.get('bowlBest'))).toBe(a); await expect(w.locator('.ink-note strong')).toHaveText(a > b ? 'You win' : a < b ? 'Computer wins' : 'A tie');
  await page.keyboard.press('Enter'); await expect(w.locator('.ink-note')).toBeHidden(); expect(await ask(page, (q) => q.sheets[0].frames.flat().length)).toBe(0);
});
