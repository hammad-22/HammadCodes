import { test, expect, desk, launch, menu } from './helpers.mjs';

const W = '[data-app="swatchbook"]';
const inside = (page, fn, arg) => page.evaluate(([f, a]) => { const w = XP.os.wm.windows.find((q) => q.appId === 'swatchbook').swatch; return new Function('w', 'g', 'a', `return (${f})(w, w.game, a)`)(w, w.game, a); }, [fn.toString(), arg]);
/** Stripes with nothing lined up, then some cells by hand: 40, 41 and 50 red, 42 blue, so 50 up to 42 is a move. */
const page1 = (page, extra = {}) => inside(page, (w, g, a) => { g.cells = g.cells.map((c, i) => ({ id: 9000 + i, kind: ((i % 8) + 2 * Math.floor(i / 8)) % 7, power: '' })); Object.assign(g.cells[40], { kind: 0 }); g.cells[41].kind = 0; g.cells[42].kind = 1; g.cells[43].kind = 5; g.cells[50].kind = 0; for (const [i, c] of Object.entries(a)) Object.assign(g.cells[i], c); w.sync(); }, extra);
const spot = async (page, i) => { const b = await page.locator('.sw-board').boundingBox(); return [b.x + ((i % 8) + 0.5) * b.width / 8, b.y + (Math.floor(i / 8) + 0.5) * b.height / 8]; };
const still = (page) => expect.poll(() => inside(page, (w) => w.busy)).toBe(false);

test('Swatchbook: click two or drag one, a useless swap goes back, and points are kept', async ({ page }) => {
  await desk(page); await launch(page, 'swatchbook'); const w = page.locator(W); await expect(w.locator('.sw-tile')).toHaveCount(64); await page1(page); const at = (i) => inside(page, (x, g, k) => g.cells[k].id, i);
  await page.mouse.click(...await spot(page, 0)); await expect(w.locator('.held')).toHaveCount(1); await page.mouse.click(...await spot(page, 1)); await still(page); expect(await at(0)).toBe(9000); await expect(w.getByLabel('Score', { exact: true })).toHaveText('0');
  await page.mouse.click(...await spot(page, 50)); await page.mouse.click(...await spot(page, 42)); await still(page); const n = +(await w.getByLabel('Score', { exact: true }).textContent()); expect(n).toBeGreaterThanOrEqual(30); await expect(w.locator('.sw-tile')).toHaveCount(64); expect(await inside(page, (x, g) => g.moves)).toBe(1);
  await page1(page); const [x, y] = await spot(page, 50), [, up] = await spot(page, 42); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 3, (y + up) / 2 - 8, { steps: 4 }); await page.mouse.up(); await still(page); expect(await inside(page, (q, g) => g.moves)).toBe(2);
  // The tiles stand where the rules say.
  expect(await page.evaluate(() => [...document.querySelectorAll('.sw-tile')].map((t) => t.style.transform).sort().filter((v, i, a) => a.indexOf(v) === i).length)).toBe(64);
});

test('Swatchbook: the keyboard, a wild swatch, a hint, and the end of a classic game', async ({ page }) => {
  await desk(page); await launch(page, 'swatchbook'); const w = page.locator(W), board = w.locator('.sw-board'); await expect(board).toBeFocused(); await page1(page, { 27: { kind: 7 } });
  await expect(board).toHaveAttribute('aria-label', /Row 4, column 4: wild swatch/); await page.keyboard.press('h'); await expect(w.locator('.hint')).toHaveCount(2); await expect(board).toHaveAttribute('aria-label', /Row 7, column 3: red square/);
  await inside(page, (x, g) => { g.got = 50; }); for (const k of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'Space']) await page.keyboard.press(k); await expect(board).toHaveAttribute('aria-label', /wild swatch, picked up/); await page.keyboard.press('ArrowRight'); await still(page);
  await expect(w.getByLabel('Level', { exact: true })).toHaveText('2'); expect(await inside(page, (x, g) => g.score)).toBeGreaterThan(80);
  await page1(page); await inside(page, (x, g) => { g.settle = () => { g.state = 'over'; return 'over'; }; }); await page.mouse.click(...await spot(page, 50)); await page.mouse.click(...await spot(page, 42)); await expect(w.getByText('No more moves')).toBeVisible(); await expect(w).toContainText('That is your best yet');
  expect(await page.evaluate(() => XP.os.settings.get('swatchBest').classic)).toBeGreaterThan(100); await expect(w.getByRole('button', { name: 'Play Again' })).toBeFocused(); await page.keyboard.press('Enter'); await expect(w.getByLabel('Score', { exact: true })).toHaveText('0'); await menu(page, 'Game', 'Best Scores...'); await expect(page.locator('.window.dialog')).toContainText('Classic'); await page.keyboard.press('Enter');
});

test('Swatchbook against the light: it fades, waits when left alone, and runs out', async ({ page }) => {
  await desk(page); await launch(page, 'swatchbook'); const w = page.locator(W); await menu(page, 'Game', 'Against the light'); const left = () => inside(page, (x, g) => g.light), one = await left(); await expect.poll(left).toBeLessThan(one);
  await w.getByRole('button', { name: 'Pause' }).click(); await expect(w).toContainText('The light waits'); const two = await left(); await page.waitForTimeout(400); expect(await left()).toBe(two); await page.keyboard.press('p'); await w.getByRole('button', { name: 'Continue' }).first().click(); await expect(w.locator('.ink-note')).toBeHidden();
  await launch(page, 'notepad'); await expect(w).toContainText('Paused'); await w.locator('.titlebar').click(); await w.locator('.ink-note button').click(); await inside(page, (x, g) => { g.light = 0.001; }); await expect(w.getByText('The light is gone')).toBeVisible(); expect(await page.evaluate(() => XP.os.settings.get('swatchMode'))).toBe('timed');
});

test('Network Connections and Scheduled Tasks have the standard buttons and an Address bar', async ({ page }) => {
  await desk(page); for (const [id, name] of [['netconn', 'Network Connections'], ['tasks', 'Scheduled Tasks']]) { await launch(page, id); const w = page.locator(`.window[data-app="${id}"]`); await expect(w.getByLabel('Address')).toHaveValue(name); await expect(w.getByRole('button', { name: 'Back' })).toBeDisabled(); await expect(w.locator('.statusbar')).toContainText(/object|scheduled/); }
  const n = page.locator('.window[data-app="netconn"]'); await n.locator('.titlebar').click(); await n.getByRole('button', { name: 'Views' }).click(); await page.getByRole('menuitemradio', { name: 'Icons' }).click(); await expect(n.locator('.drives')).toHaveAttribute('data-view', 'icons'); await n.getByRole('button', { name: 'Up', exact: true }).click(); await expect(page.locator('.window.active .title-text')).toHaveText('Control Panel');
});
