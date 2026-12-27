import { test, expect, desk, launch, menu } from './helpers.mjs';

const game = (page, fn, arg) => page.evaluate(([f, a]) => { const w = XP.os.wm.windows.find((q) => q.appId === 'lightleak'); return new Function('g', 'a', 'w', `return (${f})(g, a, w)`)(w.leak.game, a, w); }, [fn.toString(), arg]);
const open = async (page, start = true) => { await launch(page, 'lightleak'); const w = page.locator('[data-app="lightleak"]'); if (start) await w.getByRole('button', { name: 'Start' }).click(); return w; };
const spot = async (w, x, y) => { const b = await w.locator('.leak-room').boundingBox(); return [b.x + ((x + 0.5) / 32) * b.width, b.y + ((y + 0.5) / 20) * b.height]; };
const put = (page, ...lights) => game(page, (g, a) => { g.lights = a.map(([kind, x, y]) => ({ kind, x, y, vx: 0, vy: 0, turn: 99 })); }, lights);

test('Light Leak: curtains darken a room, a torn one is lost, and rooms open one by one', async ({ page }) => {
  await desk(page); const w = await open(page, false); await expect(w).toContainText('The closet'); await page.keyboard.press('Space'); await expect(w.locator('.ink-note')).toBeHidden(); await put(page, ['w', 4.5, 4.5]);
  await page.mouse.click(...await spot(w, 4, 14)); await expect(w.getByLabel('Curtains left')).toHaveText('2'); await expect.poll(() => game(page, (g) => g.arms.length)).toBe(0); expect(await game(page, (g) => g.at(4, 16))).toBe(1);
  await page.mouse.click(...await spot(w, 20, 10), { button: 'right' }); await expect(w.getByRole('button', { name: 'Pull: Across' })).toBeVisible(); await expect(page.locator('.menu')).toHaveCount(0);
  await page.mouse.click(...await spot(w, 20, 12)); await expect.poll(() => game(page, (g) => g.at(31, 19))).toBe(1); await expect(w.getByLabel('Percent dark')).toHaveText('40%');
  await w.getByRole('button', { name: 'Pull: Across' }).click(); await page.mouse.click(...await spot(w, 10, 6)); await expect(w.getByText('The print is made')).toBeVisible();
  expect(await page.evaluate(() => [XP.os.settings.get('leakRoom'), XP.os.settings.get('leakBest')[0] > 100])).toEqual([1, true]); await expect(w.getByRole('button', { name: 'Next Room' })).toBeFocused(); await page.keyboard.press('Enter'); await expect(w).toContainText('Two bulbs');
  await w.getByRole('button', { name: 'Start' }).click(); await game(page, (g) => { g.time = 0.2; }); await expect(w.getByText('Time is up')).toBeVisible(); await w.getByRole('button', { name: 'Try Again' }).click(); await expect(w.locator('.ink-note')).toBeHidden(); expect(await game(page, (g) => g.time > 90)).toBe(true);
});

test('Light Leak: played with the keyboard, waits when left alone, and keeps best scores', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.settings.set('leakRoom', 4); XP.os.settings.set('leakBest', { 0: 300, 3: 210 }); }); const w = await open(page); await expect(w.locator('.leak-room')).toBeFocused(); await put(page, ['w', 4.5, 4.5], ['b', 5.5, 5.5]);
  await page.keyboard.press('Shift+ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('x'); await page.keyboard.press('x'); await page.keyboard.press('Space'); await expect.poll(() => game(page, (g) => [g.at(11, 0), g.at(11, 19), g.at(31, 0), g.at(10, 0)])).toEqual([1, 1, 1, 0]);
  await launch(page, 'calculator'); await expect(w.getByText('Paused')).toBeVisible(); const t = await game(page, (g) => g.time); await page.waitForTimeout(300); expect(await game(page, (g) => g.time)).toBe(t); await w.getByRole('button', { name: 'Continue' }).last().click(); await expect.poll(() => game(page, (g) => g.time)).toBeLessThan(t);
  await menu(page, 'Game', 'Best Scores'); const d = page.getByRole('dialog', { name: 'Best Scores' }); await expect(d.locator('tfoot')).toContainText('510'); await d.getByRole('button', { name: 'Reset Scores' }).click(); await expect(d.locator('tfoot')).toContainText('0'); await d.getByRole('button', { name: 'OK' }).click();
  await w.locator('.menubar-item', { hasText: 'Game' }).click(); await page.getByRole('menuitem', { name: 'Room', exact: true }).hover(); await expect(page.getByRole('menuitemradio', { name: '6 Three trays' })).toHaveAttribute('aria-disabled', 'true'); await page.getByRole('menuitemradio', { name: '4 The enlarger' }).click(); await expect(w).toContainText('4. The enlarger');
  await menu(page, 'Help', 'How to Play'); await expect(page.getByText('Darken 75 percent before')).toBeVisible();
});

test('Light Leak on a phone: a swipe pulls the curtain that way', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, baseURL }), page = await ctx.newPage(); await desk(page); const w = await open(page); await put(page, ['w', 4.5, 4.5]);
  const [x, y] = await spot(w, 16, 12), c = await ctx.newCDPSession(page), touch = (type, px, py) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }] });
  await touch('touchStart', x, y); for (let i = 1; i < 5; i++) await touch('touchMove', x + i * 9, y + i); await touch('touchEnd'); await expect.poll(() => game(page, (g) => [g.at(0, 12), g.at(31, 19), g.at(16, 11)])).toEqual([1, 1, 0]); await ctx.close();
});

test('Volume Control: balance for everything, and lines that can be hidden', async ({ page }) => {
  await desk(page); await launch(page, 'volume'); const w = page.locator('.window[data-app="volume"]'); await page.getByLabel('Volume Control balance').fill('60'); expect(await page.evaluate(() => XP.os.settings.get('balance'))).toBe(0.6);
  const tops = await w.locator('.up input').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top))); expect(new Set(tops).size).toBe(1);
  await menu(page, 'Options', 'Properties'); await page.getByRole('checkbox', { name: 'Music' }).uncheck(); await page.getByRole('button', { name: 'OK' }).click(); await expect(w.getByLabel('Music volume')).toBeHidden(); await expect(w.getByLabel('Games volume')).toBeVisible();
  await menu(page, 'Options', 'Reset'); await expect(page.getByLabel('Volume Control balance')).toHaveValue('0');
});

test('Character Map: Go to Unicode and Help', async ({ page }) => {
  await desk(page); await launch(page, 'charmap'); const w = page.locator('.window[data-app="charmap"]'); await w.getByLabel('Advanced view').check(); await w.getByLabel('Go to Unicode').fill('00e9'); await expect(w.locator('.statusbar')).toContainText('U+00E9'); await expect(w.locator('.cm-grid .on')).toHaveText('\u00e9');
  await w.getByLabel('Go to Unicode').fill('4e00'); await expect(w.locator('.statusbar')).toContainText('not in this list'); await w.getByRole('button', { name: 'Help' }).click(); await expect(page.locator('.window[data-app="help"]')).toContainText('Special characters');
});
