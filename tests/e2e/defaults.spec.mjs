import { test, expect, desk, launch } from './helpers.mjs';

test('Add or Remove Programs sorts by use and says when a program was last used', async ({ page }) => {
  await desk(page); for (let i = 0; i < 4; i++) { await launch(page, 'mines'); await page.evaluate(() => { XP.os.wm.active.destroy(); }); await page.waitForTimeout(620); }
  const w = await launch(page, 'programs'); await w.getByLabel('Sort by:').selectOption({ label: 'Frequency of Use' });
  const first = w.locator('.prog-name').first(); await expect(first).toContainText('Minesweeper'); await first.click(); await expect(w.locator('.prog-more')).toContainText('Used: occasionally'); await expect(w.locator('.prog-more')).toContainText('Last used on: ');
  expect(await w.getByRole('button', { name: 'Remove', exact: true }).evaluate((b) => getComputedStyle(b).color)).not.toBe('rgb(255, 255, 255)');
  await w.getByLabel('Sort by:').selectOption({ label: 'Name' }); await expect(first).toContainText('Address Book'); await w.getByRole('tab', { name: 'Add New Programs' }).click(); await expect(w.getByLabel('Sort by:')).toBeHidden();
});
test('Set Program Access and Defaults changes what opens a file, and puts it back', async ({ page }) => {
  await desk(page); await page.click('#start-button'); await page.getByRole('button', { name: 'All Programs' }).click(); await page.getByRole('menuitem', { name: 'Set Program Access and Defaults' }).click();
  let w = page.locator('.window[data-app="programs"]'); await expect(w.getByRole('radio', { name: 'Microsoft Windows' })).toBeChecked(); await expect(w.getByText('Choose a default program for pictures:')).toBeHidden();
  await w.getByRole('radio', { name: 'Custom' }).check(); await w.getByRole('group', { name: 'Choose a default program for pictures:' }).getByRole('radio', { name: 'Paint' }).check(); await w.getByRole('button', { name: 'OK' }).click(); await expect(w).toHaveCount(0);
  await page.evaluate(() => { XP.os.files.open(XP.os.vfs.get('pic-meadow')); }); await expect(page.locator('.window[data-app="paint"]')).toBeVisible();
  w = await launch(page, 'programs', { view: 'defaults' }); await expect(w.getByRole('radio', { name: 'Custom' })).toBeChecked(); await expect(w.getByRole('group', { name: 'Choose a default program for pictures:' }).getByRole('radio', { name: 'Paint' })).toBeChecked();
  await w.getByRole('radio', { name: 'Microsoft Windows' }).check(); await w.getByRole('button', { name: 'OK' }).click(); expect(await page.evaluate(() => XP.os.settings.get('fileTypes'))).toEqual({});
});
test('Shared Documents has shortcuts to the sample pictures and music', async ({ page }) => {
  await desk(page); const w = await launch(page, 'explorer', { folder: 'shared-pictures' }); await w.getByText('Sample Pictures', { exact: true }).first().dblclick(); await expect(page.locator('.window.active .title-text')).toHaveText('Sample Pictures');
  expect(await page.evaluate(() => XP.os.vfs.children('shared-music').map((n) => n.name))).toEqual(['Sample Music']);
});
test('Run remembers commands, lists them, and opens above the Start button', async ({ page }) => {
  await desk(page); const w = page.locator('.window[data-app="run"]'), box = w.getByLabel('Open:'), run = async (t) => { await launch(page, 'run'); await page.keyboard.type(t); await page.keyboard.press('Enter'); await expect(w).toHaveCount(0); };
  await run('calc'); await run('winver'); await run('CALC'); await launch(page, 'run'); await expect(box).toHaveValue('CALC'); const r = await w.boundingBox(), bar = await page.locator('#taskbar').boundingBox(); expect(r.x).toBeLessThan(20); expect(bar.y - r.y - r.height).toBeLessThan(20); expect(bar.y - r.y - r.height).toBeGreaterThanOrEqual(0);
  await page.keyboard.press('ArrowDown'); await expect(box).toHaveValue('winver'); await w.getByRole('button', { name: 'Commands you used' }).click(); await expect(page.locator('.menu').getByRole('menuitem')).toHaveText(['CALC', 'winver']); await page.getByRole('menuitem', { name: 'CALC' }).click(); await expect(box).toHaveValue('CALC'); expect(await page.evaluate(() => XP.os.settings.get('runHistory'))).toEqual(['CALC', 'winver']);
});
