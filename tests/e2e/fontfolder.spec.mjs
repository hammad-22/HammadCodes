import { test, expect, desk, launch, menu } from './helpers.mjs';
import { blank, buildFont, pack } from '../../js/core/eudc.js';

const font = (family, style = 'Regular') => ({ name: `${family}-${style}.ttf`, mimeType: 'font/ttf', buffer: Buffer.from(buildFont({ 41: pack(blank().fill(1, 600, 1900)), 61: pack(blank().fill(1, 900, 1600)) }, family, style)) });
const install = async (page, files) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), menu(page, 'File', 'Install New Font...')]); await c.setFiles(files); };

test('a font from your computer is installed, used by the programs, kept, and deleted', async ({ page }) => {
  await desk(page); const w = await launch(page, 'fonts'), one = w.locator('[data-font="Box Letters"]'); await expect(w.locator('.font-card').first()).toBeVisible();
  await install(page, [font('Box Letters'), font('Box Letters', 'Bold')]); await expect(one).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => [...document.fonts].filter((f) => f.family.includes('Box Letters')).map((f) => `${f.weight} ${f.status}`).sort())).toEqual(['400 loaded', '700 loaded']);
  await page.keyboard.press('Enter'); const sheet = page.locator('.font-sheet'); await expect(sheet).toContainText('Typeface name: Box Letters, Box Letters Bold'); await expect(sheet).toContainText('Version: 1.0'); await page.keyboard.press('Escape');
  await install(page, font('Box Letters')); await expect(page.getByRole('alertdialog')).toContainText('already installed'); await page.keyboard.press('Enter');
  await install(page, { name: 'notes.ttf', mimeType: 'font/ttf', buffer: Buffer.from('only some words, no font') }); await expect(page.getByRole('alertdialog')).toContainText('notes.ttf: not a font file'); await page.keyboard.press('Enter');

  await page.reload(); await page.waitForFunction(() => window.XP?.os.shell?.state === 'desktop'); await launch(page, 'wordpad'); const pad = page.locator('.window[data-app="wordpad"]'); await pad.getByLabel('Font', { exact: true }).selectOption('Box Letters');
  await page.keyboard.press('Escape'); await launch(page, 'charmap'); await page.locator('.window[data-app="charmap"]').getByLabel('Font', { exact: true }).selectOption('Box Letters');

  await launch(page, 'fonts'); await one.click(); await page.keyboard.press('Delete'); await page.getByRole('button', { name: 'Yes' }).click(); await expect(one).toHaveCount(0);
  await w.locator('.font-card').first().click(); await w.locator('.menubar-item', { hasText: /^File$/ }).click(); await expect(page.locator('.menu').getByRole('menuitem', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true');
  expect(await page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Box Letters')))).toBe(false);
});
