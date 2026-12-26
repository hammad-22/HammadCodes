import { test, expect, desk, launch, menu } from './helpers.mjs';

const start = async (page) => { await launch(page, 'powercalc'); const w = page.locator('[data-app="powercalc"]'), i = w.getByLabel('Formula'); return { w, i, type: async (...all) => { for (const t of all) { await i.fill(t); await i.press('Enter'); } } }; };
/** How many pixels of a color the graph holds. */
const ink = (page, hex) => page.locator('.pc-graph').evaluate((c, k) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(k.slice(i, i + 2), 16)), o = new OffscreenCanvas(c.width, c.height).getContext('2d', { willReadFrequently: true }), d = (o.drawImage(c, 0, 0), o).getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b) < 12) n++; return n; }, hex);
const RED = '#c23b2a', BLUE = '#1f5fc9';

test('Power Calculator: formulas, variables, functions and mistakes', async ({ page }) => {
  await desk(page); const { w, i, type } = await start(page), last = w.locator('.pc-log p').last();
  await type('2+3*4'); await expect(last).toHaveText('= 14'); await type('r = 5'); await expect(last).toHaveText('r = 5'); await type('2pi r'); await expect(last).toHaveText('= 31.4159265359');
  await type('f(x) = r x^2'); await expect(last).toHaveText('f is ready. It is on the graph.'); await type('f(2) + ans'); await expect(last).toHaveText('= 51.4159265359');
  await type('2 +'); await expect(last).toHaveText('The formula stops too soon.'); await expect(i).toHaveValue('2 +'); await i.press('ArrowUp'); await i.press('ArrowUp'); await expect(i).toHaveValue('f(2) + ans');
  await menu(page, 'Angles', 'Degrees'); await type('sin(30)'); await expect(last).toHaveText('= 0.5');
  await i.fill('2'); await w.locator('.menubar-item', { hasText: 'Insert' }).click(); await page.getByRole('menuitem', { name: 'Roots and logs' }).hover(); await page.getByRole('menuitem', { name: 'sqrt()' }).click(); await page.keyboard.type('9'); await expect(i).toHaveValue('2sqrt(9)'); await i.press('Enter'); await expect(last).toHaveText('= 6');
  await w.getByRole('button', { name: 'Close' }).click(); const again = await start(page); await expect(again.w.getByRole('button', { name: 'f(x) = r x^2' })).toBeVisible(); await again.type('f(1)'); await expect(again.w.locator('.pc-log p').last()).toHaveText('= 5');
  await again.w.getByRole('button', { name: 'Remove r' }).click(); await again.type('f(1)'); await expect(again.w.locator('.pc-log p').last()).toHaveText('There is no variable r.');
});

test('Power Calculator: the graph draws, follows the mouse and keyboard, moves and zooms', async ({ page }) => {
  await desk(page); const { w, type } = await start(page), g = w.locator('.pc-graph'), spot = w.locator('.pc-spot'); expect(await ink(page, RED)).toBe(0);
  await type('f(x) = x', 'g(x) = 2'); expect(await ink(page, RED)).toBeGreaterThan(300); expect(await ink(page, BLUE)).toBeGreaterThan(300);
  await w.getByLabel('Draw g').uncheck(); expect(await ink(page, BLUE)).toBe(0); await w.getByLabel('Draw g').check();
  const b = await g.boundingBox(), mid = [b.x + b.width / 2, b.y + b.height / 2]; await page.mouse.move(mid[0] + 28, mid[1] - 27); await expect(spot).toHaveText(/^f\(1(\.0\d+)?\) = 1/); await page.mouse.move(mid[0] + 28, mid[1] - 60); await expect(spot).toHaveText(/^g\(.* = 2$/);
  await page.mouse.move(...mid); await page.mouse.down(); await page.mouse.move(mid[0] + 56, mid[1], { steps: 4 }); await page.mouse.up(); await page.mouse.move(mid[0] + 57, mid[1]); await page.mouse.move(mid[0] + 56, mid[1]); await expect(spot).toHaveText(/^f\(-?0(\.0\d+)?\)|^f\(-?\de-\d+\)/);
  await w.getByRole('button', { name: 'Back to the middle' }).click(); await page.mouse.move(b.x + 5, b.y + 5); await g.focus(); await page.keyboard.press('0'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await expect(spot).toHaveText('f(0.2) = 0.2'); await page.keyboard.press('ArrowDown'); await expect(spot).toHaveText('g(0.2) = 2');
  await page.mouse.move(...mid); for (let k = 0; k < 12; k++) await page.mouse.wheel(0, -100); await page.keyboard.press('ArrowRight'); await expect(spot).toHaveText(/\(0\.0\d/);
  await w.getByRole('button', { name: 'Back to the middle' }).click(); await type('t(x) = 1/x'); expect(await ink(page, '#2b7a17')).toBeGreaterThan(50);
});

test('Power Calculator: conversions, and clearing', async ({ page }) => {
  await desk(page); const { w, i, type } = await start(page); await type('a = 1', 'f(x) = x'); await menu(page, 'Conversions', 'Temperature'); const d = page.getByRole('dialog', { name: 'Conversions' });
  await d.getByLabel('Value').fill('50 * 2'); await expect(d.locator('output')).toHaveText('212 Fahrenheit'); await d.getByLabel('Value').fill('oops'); await expect(d.getByRole('button', { name: 'Insert' })).toBeDisabled(); await d.getByLabel('Value').fill('0'); await d.getByLabel('To').selectOption('Kelvin'); await d.getByRole('button', { name: 'Insert' }).click(); await expect(i).toHaveValue('273.15');
  await menu(page, 'File', 'Remove All Functions'); await page.getByRole('button', { name: 'Yes' }).click(); await expect(w.getByText('Try f(x) = sin(x)')).toBeVisible(); await expect(w.getByRole('button', { name: 'a = 1' })).toBeVisible();
  await i.fill('clear'); await i.press('Enter'); await expect(w.locator('.pc-log p')).toHaveCount(0);
});
