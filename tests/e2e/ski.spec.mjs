import { test, expect, desk, launch, menu } from './helpers.mjs';

const W = '[data-app="ski"]', ask = (page, fn) => page.evaluate((f) => { const t = XP.os.wm.windows.find((q) => q.appId === 'ski').ski; return new Function('t', `return (${f})(t)`)(t); }, fn.toString());
test('the keys ski, pause and hop, three falls end a free run, and the result is kept', async ({ page }) => {
  await desk(page); await launch(page, 'ski'); const w = page.locator(W), bar = w.locator('.tilt-bar'); await expect(w.locator('canvas')).toBeFocused(); await expect(w.locator('.ski-hint')).toBeVisible(); await ask(page, (t) => { t.things = () => []; });
  await page.keyboard.down('ArrowDown'); await expect(bar).toContainText(/Distance: [2-9]\d m/); await expect(w.locator('.ski-hint')).toBeHidden(); await page.keyboard.up('ArrowDown'); await page.keyboard.press('p'); await expect(w.locator('.ski-hint')).toHaveText('Paused. Press P to go on.'); const y = await ask(page, (t) => t.y); await page.waitForTimeout(200); expect(await ask(page, (t) => t.y)).toBe(y); await page.keyboard.press('p');
  await page.keyboard.down('ArrowUp'); await expect.poll(() => ask(page, (t) => t.z), { intervals: [20] }).toBeGreaterThan(0); await page.keyboard.up('ArrowUp'); await page.keyboard.down('ArrowLeft'); await expect.poll(() => ask(page, (t) => t.x)).toBeLessThan(-20); await page.keyboard.up('ArrowLeft'); await page.keyboard.press('ArrowDown');
  await ask(page, (t) => { t.falls = 2; t.things = () => [{ kind: 'pine', x: t.x, y: t.y, id: 'one' }]; }); await expect(w.locator('.ink-note strong')).toHaveText('That was the last fall'); await expect(w.locator('.ink-note')).toContainText('your first result'); expect((await page.evaluate(() => XP.os.settings.get('skiBest'))).free).toBeGreaterThan(20);
  await expect(w.getByRole('button', { name: 'Ski Again' })).toBeFocused(); await w.getByRole('button', { name: 'Try Slalom' }).click(); await expect(bar).toContainText('Gates: 0 of 26'); await expect(w.locator('.ink-note')).toBeHidden();
});
test('the mouse steers a whole slalom, and freestyle ends on time', async ({ page }) => {
  await desk(page); await launch(page, 'ski'); const w = page.locator(W); await menu(page, 'Game', 'Slalom'); const r = await w.locator('.ski-stage').boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height * 0.34;
  await page.mouse.move(cx, cy + 150); await page.mouse.click(cx, cy + 150); const end = Date.now() + 5000; while (Date.now() < end && await ask(page, (t) => t.gate) < 3) { const a = await ask(page, (t) => { const g = t.gates[t.gate]; return Math.atan2(g.x - t.x, Math.max(30, g.y - t.y)); }); await page.mouse.move(cx + Math.sin(a) * 140, cy + Math.cos(a) * 140); }
  expect(await ask(page, (t) => t.passed)).toEqual([true, true, true]); await ask(page, (t) => { t.gate = 26; t.missed = 2; t.y = t.end - 5; }); await expect(w.locator('.ink-note strong')).toHaveText('Finish!'); await expect(w.locator('.ink-note')).toContainText('6 seconds for 2 missed gates'); await expect(w.locator('.tilt-bar')).toContainText(/Best: \d:\d\d/);
  await w.getByRole('button', { name: 'Try Freestyle' }).click(); await page.keyboard.press('ArrowDown'); await ask(page, (t) => { t.things = () => []; t.points = 120; t.time = 59.8; }); await page.keyboard.press('ArrowDown'); await expect(w.locator('.ink-note')).toContainText('You scored 120 points');
  await w.getByRole('button', { name: 'Close' }).click(); await launch(page, 'ski'); await expect(w.locator('.tilt-bar')).toContainText('Best: 120');
});
test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } });
  test('a finger steers, and Tuck and Hop are buttons', async ({ page }) => {
    await desk(page); await launch(page, 'ski'); const w = page.locator(W); await ask(page, (t) => { t.things = () => []; }); const r = await w.locator('.ski-stage').boundingBox(); await page.touchscreen.tap(r.x + r.width * 0.75, r.y + r.height * 0.6); await expect.poll(() => ask(page, (t) => t.x)).toBeGreaterThan(20); await expect.poll(() => ask(page, (t) => t.v)).toBeGreaterThan(100);
    await w.getByRole('button', { name: 'Hop' }).tap(); await expect.poll(() => ask(page, (t) => t.z), { intervals: [20] }).toBeGreaterThan(0);
  });
});
