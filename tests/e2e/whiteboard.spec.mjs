import { test, expect, desk, launch, drag, menu } from './helpers.mjs';
const wb = (page) => page.locator('.window[data-app="whiteboard"]'), items = (page, n = 0) => page.evaluate((i) => XP.os.wm.windows.find((w) => w.appId === 'whiteboard').debug.board.pages[i].items.map((v) => ({ k: v.k, c: v.c, p: v.p.map(Math.round), t: v.t })), n);
const use = (page, name) => wb(page).getByRole('button', { name, exact: true }).click();
/** A point on the board, in the board's own measure. */
const spot = (page, x, y) => page.evaluate(([a, b]) => { const r = document.querySelector('.wb-paper').getBoundingClientRect(); return [r.x + a * r.width / 800, r.y + b * r.height / 560]; }, [x, y]);
const stroke = async (page, a, b) => drag(page, await spot(page, ...a), await spot(page, ...b));

test('Whiteboard: draws, selects, moves, colors, erases and undoes', async ({ page }) => {
  await desk(page); await launch(page, 'whiteboard'); await use(page, 'Red'); await use(page, 'Unfilled Rectangle'); await stroke(page, [100, 100], [300, 200]); await use(page, 'Pen'); await stroke(page, [400, 100], [500, 200]); expect((await items(page)).map((v) => v.k)).toEqual(['rect', 'pen']);
  await use(page, 'Selector'); await stroke(page, [100, 150], [150, 180]); let r = (await items(page))[0]; expect(Math.abs(r.p[0] - 150)).toBeLessThan(3); expect(Math.abs(r.p[3] - 230)).toBeLessThan(3); await use(page, 'Green'); expect((await items(page))[0].c).toBe('#12752b');
  await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); r = (await items(page))[0]; expect([r.c, r.p[0]]).toEqual(['#c01818', 100]); await page.keyboard.press('Control+y'); expect((await items(page))[0].p[0]).toBeGreaterThan(140);
  await use(page, 'Eraser'); await page.mouse.click(...await spot(page, 450, 150)); expect((await items(page)).map((v) => v.k)).toEqual(['rect']); await menu(page, 'Edit', 'Undo'); expect((await items(page)).map((v) => v.k)).toEqual(['rect', 'pen']);
});
test('Whiteboard: text, pages and the keyboard', async ({ page }) => {
  await desk(page); await launch(page, 'whiteboard'); const c = wb(page).locator('.wb-paper'); await c.focus(); await page.keyboard.press('Enter'); await page.keyboard.type('First line'); await page.keyboard.press('Escape'); await expect(c).toBeFocused(); await expect(c).toHaveAttribute('aria-label', 'Page 1 of 1. Text: First line');
  await page.keyboard.press('.'); await expect(wb(page).locator('[role="status"]')).toContainText('Text: First line, 1 of 1'); const x = (await items(page))[0].p[0]; await page.keyboard.press('ArrowRight'); expect((await items(page))[0].p[0]).toBe(x + 10); await page.keyboard.press('Enter'); await page.keyboard.press('End'); await page.keyboard.type(' again'); await page.keyboard.press('Escape'); expect((await items(page))[0].t).toBe('First line again');
  await use(page, 'Insert New Page'); await expect(wb(page).locator('.wb-where')).toHaveText('Page 2 of 2'); expect(await items(page, 1)).toEqual([]); await c.focus(); await page.keyboard.press('PageUp'); await expect(wb(page).locator('.wb-where')).toHaveText('Page 1 of 2'); await menu(page, 'Edit', 'Delete Page'); await page.getByRole('button', { name: 'Yes' }).click(); await expect(wb(page).locator('.wb-where')).toHaveText('Page 1 of 1'); await page.keyboard.press('Control+z'); await expect(wb(page).locator('.wb-where')).toHaveText('Page 1 of 2');
});
test('Whiteboard: saves, opens from its file, and asks before losing work', async ({ page }) => {
  await desk(page); await launch(page, 'whiteboard'); await use(page, 'Filled Ellipse'); await stroke(page, [100, 100], [300, 200]); await page.keyboard.press('Control+s'); await page.keyboard.type('Plan'); await page.keyboard.press('Enter'); await expect(wb(page).locator('.titlebar')).toContainText('Plan - Whiteboard');
  await stroke(page, [400, 100], [500, 200]); await wb(page).getByRole('button', { name: 'Close' }).click(); await page.getByRole('button', { name: 'No', exact: true }).click(); await expect(wb(page)).toHaveCount(0);
  await page.evaluate(() => { const n = XP.os.vfs.search('Plan.nmw', { from: 'root' })[0]; XP.os.files.open(n); }); await expect(wb(page).locator('.titlebar')).toContainText('Plan'); await expect.poll(async () => (await items(page)).length).toBe(1);
});
test('Whiteboard: two tabs share it live, with the pointer and the lock', async ({ page, context }) => {
  await desk(page); await launch(page, 'whiteboard'); await use(page, 'Filled Rectangle'); await stroke(page, [100, 100], [200, 200]); await use(page, 'Share'); await page.waitForTimeout(700);
  const two = await context.newPage(); await two.goto('/?boot=skip'); await expect(two.locator('html')).toHaveAttribute('data-state', 'desktop'); await launch(two, 'whiteboard'); await use(two, 'Line'); await stroke(two, [10, 10], [90, 90]); await use(two, 'Share'); await expect(wb(two)).toContainText('Shared with 1 other'); await expect(wb(page)).toContainText('Shared with 1 other');
  await expect.poll(() => items(two)).toEqual(await items(page)); expect((await items(page, 1)).map((v) => v.k)).toEqual(['line']); // what the second tab had drawn is kept, on a page after the first
  await use(two, 'Unfilled Ellipse'); await stroke(two, [300, 300], [400, 400]); await expect.poll(async () => (await items(page)).map((v) => v.k)).toEqual(['fill', 'oval']);
  await use(page, 'Remote Pointer'); await expect(two.locator('.wb-hand.other')).toBeVisible(); const was = await two.locator('.wb-hand.other').getAttribute('style'); await page.keyboard.press('ArrowLeft'); await expect(two.locator('.wb-hand.other')).not.toHaveAttribute('style', was);
  await use(page, 'Lock Contents'); await expect(wb(two).getByRole('button', { name: 'Pen', exact: true })).toBeDisabled(); await stroke(two, [500, 300], [600, 400]); expect((await items(two)).length).toBe(2); await use(page, 'Lock Contents'); await expect(wb(two).getByRole('button', { name: 'Pen', exact: true })).toBeEnabled();
  await two.close({ runBeforeUnload: false }); await expect(wb(page)).toContainText('Nobody else yet');
});
