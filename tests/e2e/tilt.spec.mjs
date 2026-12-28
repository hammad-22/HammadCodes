import { test, expect, desk, launch, menu } from './helpers.mjs';

const W = '[data-app="tilt"]', ask = (page, fn) => page.evaluate((f) => { const t = XP.os.wm.windows.find((q) => q.appId === 'tilt').tilt; return new Function('t', `return (${f})(t)`)(t); }, fn.toString());
test('the arrow keys tilt the tray, a hole costs a ball, and five end the board', async ({ page }) => {
  await desk(page); await launch(page, 'tilt'); const w = page.locator(W), tray = w.locator('canvas'); await expect(tray).toBeFocused(); await expect(w.locator('.tilt-hint')).toBeVisible(); await ask(page, (t) => { t.board.holes = [[t.x + 14, t.y]]; });
  await page.keyboard.down('ArrowRight'); await expect(w.locator('.tilt-bar')).toContainText('Balls: 4'); await expect(tray).toHaveAttribute('aria-label', /4 balls left/); await expect(w.locator('.tilt-hint')).toBeHidden(); await expect(w.locator('.ink-note strong')).toHaveText('No balls left', { timeout: 20000 }); await page.keyboard.up('ArrowRight'); await expect(w.getByRole('button', { name: 'Play Again' })).toBeFocused();
  await page.keyboard.press('Enter'); await expect(w.locator('.ink-note')).toBeHidden(); await expect(w.locator('.tilt-bar')).toContainText('Balls: 5'); await expect(tray).toBeFocused();
});
test('the mouse leans it after a click, reaching the print keeps the time, and the next board comes', async ({ page }) => {
  await desk(page); await launch(page, 'tilt'); const w = page.locator(W), r = await w.locator('.tilt-stage').boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; await page.mouse.move(cx + 100, cy); await page.waitForTimeout(150); expect(await ask(page, (t) => t.state)).toBe('ready');
  await ask(page, (t) => { t.board.holes = []; t.board.end = [t.x + 40, t.y]; t.board.walls = t.board.walls.slice(0, 4); }); await page.mouse.click(cx + 120, cy); await expect(w.locator('.ink-note strong')).toHaveText('Board 1 done'); const kept = await page.evaluate(() => XP.os.settings.get('tiltBest')); expect(kept[1]).toBeGreaterThan(0); await expect(w.locator('.tilt-bar')).toContainText(/Best: 0:0\d\.\d/);
  await w.getByRole('button', { name: 'Next Board' }).click(); await expect(w.locator('.tilt-bar')).toContainText('Board: 2'); await menu(page, 'Game', 'Select Board'); await page.getByLabel('Board number').fill('10000'); await page.keyboard.press('Enter'); await expect(page.getByText('Type a number from 1 to 9999.')).toBeVisible(); await page.getByLabel('Board number').fill('777'); await page.keyboard.press('Enter'); await expect(w.locator('.tilt-bar')).toContainText('Board: 777');
  await w.getByRole('button', { name: 'Close' }).click(); await launch(page, 'tilt'); await expect(w.locator('.tilt-bar')).toContainText('Board: 777');
});
test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } });
  test('the phone itself can tilt the tray', async ({ page }) => {
    await desk(page); await launch(page, 'tilt'); const w = page.locator(W); await menu(page, 'Game', 'Tilt with Phone'); await expect(w.locator('.tilt-hint')).toHaveText('Tilt your phone'); await ask(page, (t) => { t.board.holes = []; t.board.walls = t.board.walls.slice(0, 4); });
    const feel = (beta, gamma) => page.evaluate(([b, g]) => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: b, gamma: g })), [beta, gamma]); await feel(40, 0); await feel(40, 20); await expect.poll(() => ask(page, (t) => t.x)).toBeGreaterThan(60); expect(await ask(page, (t) => Math.abs(t.y - 24))).toBeLessThan(3);
  });
});
