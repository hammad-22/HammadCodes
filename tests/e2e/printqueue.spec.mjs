import { test, expect, desk, launch, menu } from './helpers.mjs';

const printed = (page) => page.evaluate(() => XP.os.vfs.children('documents').filter((n) => n.name.includes('(printed)')).map((n) => n.name));
const printText = (page, name) => page.evaluate((n) => XP.os.printText(n, `${n} text`), name);
const setup = async (page) => { await page.addInitScript(() => { window.print = () => { window.printed = (window.printed || 0) + 1; }; }); await desk(page); await page.evaluate(() => XP.os.settings.set('printers', { text: 'Text Files', def: 'text' })); };

test('a paused printer keeps documents until it is resumed; one can be held back or cancelled', async ({ page }) => {
  await setup(page); const p = await launch(page, 'printers'); await p.getByRole('button', { name: 'Pause printing' }).click(); for (const n of ['One', 'Two', 'Three']) await printText(page, n); await expect(p.locator('.drive', { hasText: 'Text Files' })).toContainText('Paused, 3 waiting');
  await page.locator('#tray-print').click(); const q = page.locator('.window[data-app="printqueue"]'), rows = q.getByRole('option'); await expect(q.locator('.title-text')).toHaveText('Text Files - Paused'); await expect(rows).toHaveCount(3); await expect(rows.first()).toContainText('Paused');
  await rows.nth(1).click(); await page.keyboard.press('Delete'); await expect(rows).toHaveCount(2); await rows.first().click(); await menu(page, 'Document', 'Pause'); await menu(page, 'Printer', 'Pause Printing'); await expect(rows).toHaveCount(1); expect(await printed(page)).toEqual(['Three (printed).txt']);
  await menu(page, 'Document', 'Resume'); await expect(rows).toHaveCount(0); expect((await printed(page)).sort()).toEqual(['One (printed).txt', 'Three (printed).txt']); await expect(page.locator('#tray-print')).toHaveCount(0);
});

test('documents wait while the Print Spooler is stopped, and the browser printer goes one at a time', async ({ page }) => {
  await setup(page); await page.evaluate(() => { XP.os.printQueue.pause('web', true); XP.os.print(null, '', 'web'); XP.os.print(null, 'Second', 'web'); }); expect(await page.evaluate(() => window.printed)).toBeUndefined(); const q = await launch(page, 'printqueue', { printer: 'web' }); await expect(q.getByRole('option').first()).toContainText('Resume');
  await page.evaluate(() => XP.os.printQueue.pause('web', false)); await expect.poll(() => page.evaluate(() => window.printed)).toBe(2); await expect(q.getByRole('status')).toHaveText('0 documents in queue');
});

test('each folder keeps its own view, and Folder Options can apply one to all or reset them', async ({ page }) => {
  await desk(page); const w = await launch(page, 'explorer', { folder: 'documents' }), view = () => page.evaluate(() => document.querySelector('.window[data-app="explorer"] .explorer-files [role="listbox"]:not([hidden])').className.match(/mode-(\w+)/)[1]), go = (id) => page.evaluate((x) => XP.launch('explorer', { folder: x }), id);
  await menu(page, 'View', 'Details'); await w.getByRole('button', { name: 'Close' }).click(); const e = await launch(page, 'explorer', { folder: 'projects' }); expect(await view()).toBe('tiles'); await e.getByRole('button', { name: 'Close' }).click(); await go('documents'); expect(await view()).toBe('details');
  await menu(page, 'Tools', 'Folder Options'); const o = page.locator('.window[data-app="folderopts"]'); await o.getByRole('tab', { name: 'View' }).click(); await o.getByRole('button', { name: 'Apply to All Folders' }).click(); await page.getByRole('button', { name: 'Yes', exact: true }).click(); expect(await page.evaluate(() => [XP.os.settings.get('explorerView'), XP.os.settings.get('folderViews')])).toEqual(['details', {}]);
  await o.getByRole('button', { name: 'Reset All Folders' }).click(); await page.getByRole('button', { name: 'Yes', exact: true }).click(); expect(await view()).toBe('tiles');
});
