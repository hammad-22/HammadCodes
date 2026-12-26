import { test, expect, desk, launch, menu, drag, center } from './helpers.mjs';

const box = (page, name) => page.getByRole('dialog', { name }).last();
const dbg = (page, fn, arg) => page.evaluate(([f, a]) => (0, eval)(`(${f})`)(XP.os.wm.active.debug, a), [fn.toString(), arg]);
const bar = (page) => page.locator('.window.active .statusbar');
const ok = (d) => d.getByRole('button', { name: 'OK' }).click();

test('Solitaire: the Options window changes the deal, the scoring and the table', async ({ page }) => {
  await desk(page); await launch(page, 'solitaire'); await menu(page, 'Game', 'Options'); const o = box(page, 'Options');
  await expect(o.getByLabel('Keep score')).toBeDisabled(); await o.getByLabel('Draw Three').check(); await o.getByLabel('Vegas').check(); await o.getByLabel('Keep score').check(); await o.getByLabel('Outline dragging').check(); await ok(o);
  await expect(bar(page)).toContainText('Score: -$52'); await page.locator('.slot-stock').click({ force: true, position: { x: 20, y: 20 } }); expect(await dbg(page, (d) => d.game.waste.length)).toBe(3); await page.keyboard.press('F2'); await expect(bar(page)).toContainText('Score: -$104');
  await dbg(page, (d) => { const g = d.game, all = [...g.tab, g.stock, g.waste], from = all.find((p) => p.some((c) => c.id === 0)), i = from.findIndex((c) => c.id === 0), first = g.tab[0][0], ace = from[i]; from[i] = first; g.tab[0] = [Object.assign(ace, { up: true })]; if (from !== g.tab[0]) first.up = i === from.length - 1 && from !== g.stock; d.layout(false); }); const ace = page.locator('.card[aria-label="Ace of spades"]').first(), from = await center(ace), to = await center(page.locator('.slot-found').first());
  await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(to[0], to[1], { steps: 6 }); await expect(page.locator('.card-ghost')).toHaveCount(1); await page.mouse.up(); await expect(page.locator('.card-ghost')).toHaveCount(0);
  expect(await dbg(page, (d) => d.game.found[0].length)).toBe(1); await expect(bar(page)).toContainText('Score: -$99');
  await menu(page, 'Game', 'Options'); await box(page, 'Options').getByLabel('Status bar').uncheck(); await ok(box(page, 'Options')); await expect(bar(page)).toBeHidden();
});
test('Solitaire: twelve card backs, and the shortcut that wins', async ({ page }) => {
  await desk(page); await launch(page, 'solitaire'); await page.keyboard.press('F5'); const d = box(page, 'Select Card Back'); await expect(d.getByRole('radio')).toHaveCount(12); await d.getByRole('radio', { name: 'Robot' }).check(); await ok(d); expect(await page.locator('.card-back .back-lamp').count()).toBeGreaterThan(50);
  await page.keyboard.press('Alt+Shift+Digit2'); await expect(bar(page)).toContainText('You won!'); await expect(page.locator('.party')).toHaveCount(1); expect((await page.evaluate(() => XP.os.settings.get('cardStats').solitaire)).won).toBe(0);
  await page.reload(); await launch(page, 'hearts'); expect(await page.locator('.card-back .back-lamp').count()).toBeGreaterThan(50);
});
test('FreeCell: messages, resigning, double-click to a free cell and statistics', async ({ page }) => {
  await desk(page); await launch(page, 'freecell'); await dbg(page, (d) => { const c = (s, r) => ({ s, r, up: true, id: s * 13 + r - 1 }), g = d.game, used = new Set(['0-9', '1-5']); g.tab = [[c(0, 9)], [c(1, 5)], [], [], [], [], [], []]; const rest = []; for (let s = 0; s < 4; s++) for (let r = 13; r > 0; r--) if (!used.has(`${s}-${r}`)) rest.push(c(s, r)); rest.forEach((x, i) => g.tab[2 + (i % 6)].push(x)); d.layout(false); });
  const nine = page.locator('.card[aria-label="9 of spades"]'), five = page.locator('.card[aria-label="5 of hearts"]'); await drag(page, await center(five), await center(nine)); await expect(page.getByText('That move is not allowed.')).toBeVisible(); await page.keyboard.press('Enter');
  await nine.dblclick(); expect(await dbg(page, (d) => d.game.cell[0].length)).toBe(1); await page.keyboard.press('F2'); await expect(page.getByText('Do you want to resign this game?')).toBeVisible(); await page.getByRole('button', { name: 'Yes' }).click(); await page.keyboard.press('F4');
  const s = box(page, 'FreeCell Statistics'); await expect(s).toContainText('Games played:1'); await expect(s).toContainText('Most losses:1'); await expect(s).toContainText('Current:1 loss'); await s.getByRole('button', { name: 'Clear' }).click(); await page.getByRole('button', { name: 'Yes' }).click(); await expect(s).toContainText('Games played:0'); await ok(s);
  await menu(page, 'Game', 'Options'); await box(page, 'FreeCell Options').getByLabel('Display messages on illegal moves').uncheck(); await box(page, 'FreeCell Options').getByLabel('Quick play').check(); await ok(box(page, 'FreeCell Options')); await expect(page.locator('.cards')).toHaveClass(/still/);
});
test('Spider: a game is saved, opened again after a reload and restarted', async ({ page }) => {
  await desk(page); await launch(page, 'spider'); await page.keyboard.press('F3'); await box(page, 'Difficulty').getByLabel('Medium: Two Suits').check(); await ok(box(page, 'Difficulty')); await page.keyboard.press('d'); const tab = await dbg(page, (d) => JSON.stringify(d.game.tab)); await page.keyboard.press('Control+s'); expect(await page.evaluate(() => XP.os.settings.get('spiderSaved').length)).toBeGreaterThan(300);
  await page.reload(); await launch(page, 'spider'); await page.keyboard.press('Control+o'); await page.getByRole('button', { name: 'Yes' }).click(); expect(await dbg(page, (d) => JSON.stringify(d.game.tab))).toBe(tab); expect((await page.evaluate(() => XP.os.settings.get('cardStats').spider)).played).toBe(1);
  await menu(page, 'Game', 'Restart This Game'); expect(await dbg(page, (d) => d.game.stock.length)).toBe(50);
  await page.keyboard.press('F5'); const o = box(page, 'Spider Options'); await o.getByLabel('Automatically save game on exit').check(); await o.getByLabel('Automatically open last saved game at startup').check(); await ok(o); await page.keyboard.press('d'); await page.keyboard.press('d'); await page.evaluate(() => XP.os.wm.active.close()); await launch(page, 'spider'); expect(await dbg(page, (d) => d.game.stock.length)).toBe(30);
});
test('Minesweeper: custom field, color, reset scores and the old secret', async ({ page }) => {
  await desk(page); const w = await launch(page, 'mines'); await menu(page, 'Game', 'Custom'); const d = box(page, 'Custom Field'); await d.getByLabel('Height:').fill('99'); await d.getByLabel('Width:').fill('12'); await d.getByLabel('Mines:').fill('5'); await ok(d); await expect(w.locator('.mine')).toHaveCount(24 * 12); await expect(w.locator('.led').first()).toHaveText('010');
  await menu(page, 'Game', 'Color'); await expect(w.locator('.mines')).toHaveClass(/mono/); await page.evaluate(() => XP.os.settings.set('minesBest', { beginner: { time: 7, name: 'Al' } })); await menu(page, 'Game', 'Best Times'); const b = box(page, 'Fastest Mine Sweepers'); await expect(b).toContainText('7 seconds'); await b.getByRole('button', { name: 'Reset Scores' }).click(); await expect(b).not.toContainText('7 seconds'); await ok(b);
  await w.locator('.mine-grid').focus(); await page.keyboard.type('xyzzy'); await page.keyboard.press('Shift+Enter'); await expect(page.locator('.mine-pixel')).toHaveCount(1); await expect(w.locator('.mine.open')).toHaveCount(0); await w.locator('.mine').nth(5).hover(); await w.locator('.mine').nth(6).hover(); await expect(page.locator('.mine-pixel')).not.toHaveClass(/mined/);
});
test('Hearts: the players take new names', async ({ page }) => {
  await desk(page); await launch(page, 'hearts'); await page.keyboard.press('F5'); const o = box(page, 'Hearts Options'); await o.getByLabel('Left:').fill(' '); await ok(o); await expect(o.getByRole('alert')).toHaveText('Every player needs a name.'); await o.getByLabel('Left:').fill('Pauline'); await o.getByLabel('Fast').check(); await ok(o); await expect(page.locator('.seat-1 b')).toHaveText('Pauline');
  await page.keyboard.press('F9'); await expect(box(page, 'Score Sheet')).toContainText('Pauline'); await page.keyboard.press('Escape'); await page.reload(); await launch(page, 'hearts'); await expect(page.locator('.seat-1 b')).toHaveText('Pauline');
});
