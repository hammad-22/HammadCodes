// Larger programs are fetched when they are first opened.
import { test, expect, desk, launch } from './helpers.mjs';

test('a program is fetched once, on its first opening', async ({ page }) => {
  const asked = []; page.on('request', (r) => { if (r.url().endsWith('/js/apps/reversi.js')) asked.push(r.url()); });
  await desk(page); expect(asked).toEqual([]);
  await launch(page, 'reversi'); await expect(page.locator('.window[data-app="reversi"] [role="gridcell"]').first()).toBeVisible(); expect(asked.length).toBe(1);
  await launch(page, 'reversi'); await expect(page.locator('.window[data-app="reversi"]')).toHaveCount(2); expect(asked.length).toBe(1);
});
test('its window waits with an hourglass, keeps the last request, and takes the keyboard', async ({ page }) => {
  let go; const held = new Promise((r) => { go = r; }); await page.route('**/js/apps/help.js', async (r) => { await held; await r.continue(); });
  await desk(page); await page.evaluate(() => { XP.launch('help'); XP.launch('help', { topic: 'keyboard' }); });
  const w = page.locator('.window[data-app="help"]'); await expect(w).toHaveCount(1); await expect(w).toHaveAttribute('aria-busy', 'true');
  go(); await expect(w).not.toHaveAttribute('aria-busy'); await expect(w.locator('.menubar, input, button').first()).toBeVisible();
  expect(await w.evaluate((el) => el.contains(document.activeElement) && document.activeElement !== el)).toBe(true);
});
test('closing the window before it arrives is fine', async ({ page }) => {
  let go; const held = new Promise((r) => { go = r; }); await page.route('**/js/apps/paint.js', async (r) => { await held; await r.continue(); });
  await desk(page); await page.evaluate(() => XP.launch('paint')); const w = page.locator('.window[data-app="paint"]'); await w.getByRole('button', { name: 'Close' }).click(); await expect(w).toHaveCount(0);
  go(); await launch(page, 'paint'); await expect(w).toHaveCount(1); await expect(w.locator('canvas').first()).toBeVisible();
});
test('without a connection it says so, and works once the connection is back', { annotation: { type: 'expects-console' } }, async ({ page }) => {
  await page.route('**/js/apps/hearts.js', (r) => r.abort()); await desk(page); await page.evaluate(() => XP.launch('hearts'));
  await expect(page.getByText('Its files could not be fetched')).toBeVisible(); await expect(page.locator('.window[data-app="hearts"]')).toHaveCount(0); await page.keyboard.press('Enter');
  await page.unroute('**/js/apps/hearts.js'); await page.evaluate(() => XP.launch('hearts')); await expect(page.locator('.window[data-app="hearts"] .menubar')).toBeVisible();
});
test('the rest arrive quietly once the desktop has settled', async ({ page }) => {
  await desk(page); await page.waitForFunction(() => performance.getEntriesByType('resource').some((r) => r.name.endsWith('/js/apps/slideshow-wizard.js')), null, { timeout: 20000 });
});
