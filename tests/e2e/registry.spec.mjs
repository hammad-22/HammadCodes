import { test, expect, desk, launch } from './helpers.mjs';
import { readFile } from 'node:fs/promises';

const get = (page, k) => page.evaluate((key) => XP.os.settings.get(key), k);

test('Registry Editor: a changed value takes effect, a wrong one is refused, delete puts the standard back', async ({ page }) => {
  await desk(page); await launch(page, 'regedit'); const w = page.locator('[data-app="regedit"]'), row = (n) => w.getByRole('option', { name: n }), dlg = page.locator('.window.modal');
  await expect(w.locator('.statusbar')).toHaveText('My Computer\\HKEY_CURRENT_USER\\Control Panel\\Desktop');
  await row('desktopColor').dblclick(); await dlg.getByRole('textbox').fill('red'); await dlg.getByRole('button', { name: 'OK' }).click(); await expect(dlg).toContainText('cannot hold'); await dlg.getByRole('textbox').fill('#112233'); await page.keyboard.press('Enter');
  await expect(row('desktopColor')).toContainText('#112233'); expect(await get(page, 'desktopColor')).toBe('#112233');
  await w.getByRole('treeitem', { name: 'Appearance' }).click(); await row('theme').dblclick(); await dlg.getByRole('textbox').fill('classic-wheat'); await page.keyboard.press('Enter'); await expect(page.locator('html')).toHaveAttribute('data-scheme', 'wheat');
  await row('theme').click(); await page.keyboard.press('Delete'); await dlg.getByRole('button', { name: 'Yes' }).click(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'harbor');
  await page.evaluate(() => XP.os.settings.set('fontSize', 'large')); await expect(row('fontSize')).toContainText('large');
});

test('Registry Editor: tree keys, find and export', async ({ page }) => {
  await desk(page); await launch(page, 'regedit'); const w = page.locator('[data-app="regedit"]'), tree = w.getByRole('tree'), dlg = page.locator('.window.modal');
  await tree.focus(); await page.keyboard.press('ArrowLeft'); await expect(w.locator('.statusbar')).toHaveText(/Control Panel$/); await page.keyboard.press('ArrowLeft'); await expect(tree.getByRole('treeitem', { name: 'Desktop' })).toHaveCount(0);
  await page.keyboard.press('Control+f'); await dlg.getByRole('textbox').fill('RegisteredOwner'); await page.keyboard.press('Enter'); await expect(w.getByRole('option', { name: 'RegisteredOwner' })).toHaveAttribute('aria-selected', 'true');
  await w.getByRole('option', { name: 'RegisteredOwner' }).click({ button: 'right' }); await expect(page.getByRole('menuitem', { name: /Modify/ })).toHaveAttribute('aria-disabled', 'true'); await page.keyboard.press('Escape');
  await tree.getByRole('treeitem', { name: 'Software' }).first().dblclick(); await expect(tree.getByRole('treeitem', { name: 'Games' })).toBeVisible();
  await tree.getByRole('treeitem', { name: 'My Computer' }).click();
  const [d] = await Promise.all([page.waitForEvent('download'), (async () => { await w.getByRole('menuitem', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Export...' }).click(); })()]);
  const text = await readFile(await d.path(), 'utf8'); expect(text).toMatch(/^Windows Registry Editor Version 5\.00/); expect(text).toContain('"showClock"=dword:00000001');
});

test('Files and Settings Transfer: a file saved here brings everything to a fresh Windows, and can be undone', async ({ page, browser }) => {
  await desk(page); await page.evaluate(() => { XP.os.vfs.write('documents', 'Trip plan.txt', 'Pack the camera'); XP.os.settings.set('theme', 'graphite'); });
  await launch(page, 'transfer'); const w = page.locator('[data-app="transfer"]'), next = (l) => l.getByRole('button', { name: /^(Next|Finish)$/ }).click();
  await next(w); await next(w); const [d] = await Promise.all([page.waitForEvent('download'), next(w)]); const path = await d.path(); await expect(w).toHaveCount(0);
  const ctx = await browser.newContext(), other = await ctx.newPage(); await desk(other); await launch(other, 'transfer'); const o = other.locator('[data-app="transfer"]');
  await o.getByLabel(/New computer/).check(); await next(o); await next(o); await other.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
  const pick = async (file) => { const [c] = await Promise.all([other.waitForEvent('filechooser'), o.getByRole('button', { name: 'Browse...' }).click()]); await c.setFiles(file); };
  await pick({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await expect(other.getByRole('alertdialog')).toContainText('not a transfer file'); await other.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
  await pick(path); await expect(o).toContainText('files and settings.'); await next(o); await Promise.all([other.waitForEvent('load'), next(o)]);
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'graphite'); expect(await other.evaluate(() => XP.os.vfs.children('documents').some((n) => n.name === 'Trip plan.txt'))).toBe(true);
  expect(await other.evaluate(async () => (await import('/js/core/restore.js')).points()[0].name)).toBe('Before the transfer'); await ctx.close();
});
