import { test, expect } from '@playwright/test';
import { desk, launch, menu } from './helpers.mjs';

test('a drawn character is kept, listed in Character Map and shown in Notepad', async ({ page }) => {
  await desk(page); const w = await launch(page, 'eudcedit'), grid = w.locator('.eu-grid'); await expect(grid).toHaveAttribute('aria-label', /U\+E000.* 0 filled/);
  await w.getByRole('radio', { name: 'Filled Rectangle' }).click(); const b = await grid.boundingBox(), at = (n) => [b.x + b.width * (n + 0.5) / 50, b.y + b.height * (n + 0.5) / 50];
  await page.mouse.move(...at(10)); await page.mouse.down(); await page.mouse.move(...at(19), { steps: 4 }); await page.mouse.up(); await expect(grid).toHaveAttribute('aria-label', / 100 filled/);
  await page.keyboard.press('Control+z'); await expect(grid).toHaveAttribute('aria-label', / 0 filled/); await page.keyboard.press('Control+y'); await expect(grid).toHaveAttribute('aria-label', / 100 filled/);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Space'); await expect(grid).toHaveAttribute('aria-label', / 99 filled/); await page.keyboard.press('Space');
  await page.keyboard.press('Control+s'); expect(await page.evaluate(() => Object.keys(window.XP.os.settings.get('eudc')))).toEqual(['E000']);
  // It has to be a font the browser accepts, with ink where the drawing has it.
  await expect.poll(() => page.evaluate(() => [...document.fonts].some((f) => /XP Private/.test(f.family) && f.status === 'loaded'))).toBe(true);
  const ink = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 100; const x = c.getContext('2d', { willReadFrequently: true }); x.font = '100px "XP Private"'; x.fillText('\ue000', 0, 90); return x.getImageData(0, 0, 100, 100).data.filter((v, i) => i % 4 === 3 && v > 127).length; });
  expect(ink).toBeGreaterThan(300); expect(ink).toBeLessThan(500);
  await menu(page, 'File', 'Character Map'); const map = page.locator('.window[data-app="charmap"]'); await expect(map.locator('[role="option"]')).toHaveCount(1); await expect(map).toContainText('Private Character');
  await page.reload(); await page.waitForFunction(() => window.XP?.os?.wm); await expect.poll(() => page.evaluate(() => [...document.fonts].some((f) => /XP Private/.test(f.family)))).toBe(true);
});

test('Private Character Editor asks before losing a drawing, turns it, and starts from a letter', async ({ page }) => {
  await desk(page); const w = await launch(page, 'eudcedit'), grid = w.locator('.eu-grid');
  await menu(page, 'Edit', 'Copy Character...'); const d = page.getByRole('dialog', { name: 'Copy Character' }); await expect(d.getByLabel('Character:')).toBeFocused(); await d.getByLabel('Character:').fill('L'); await page.keyboard.press('Enter');
  await expect(grid).not.toHaveAttribute('aria-label', / 0 filled/); const count = async () => +/ (\d+) filled/.exec(await grid.getAttribute('aria-label'))[1], n = await count(); expect(n).toBeGreaterThan(80);
  await page.keyboard.press('Control+o'); const ask = page.getByRole('alertdialog').or(page.locator('.window.modal')).last(); await expect(ask).toContainText('U+E000'); await page.getByRole('button', { name: 'Yes', exact: true }).or(page.getByRole('button', { name: 'Save', exact: true })).first().click();
  const pick = page.getByRole('dialog', { name: 'Select Code' }); await expect(pick.getByRole('listbox')).toBeFocused(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await expect(grid).toHaveAttribute('aria-label', /U\+E001.* 0 filled/);
});

test('ClipBook Viewer shows, saves and clears the Clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await desk(page); const w = await launch(page, 'clipbrd'); await page.evaluate(() => navigator.clipboard.writeText('Hello from the Clipboard'));
  await w.getByRole('button', { name: 'Show Clipboard' }).click(); await expect(w.locator('pre')).toHaveText('Hello from the Clipboard'); await expect(w.getByRole('status')).toHaveText('Text, 24 characters');
  await menu(page, 'File', 'Save As...'); await page.getByRole('button', { name: 'Save', exact: true }).click(); expect(await page.evaluate(() => window.XP.os.vfs.children('documents').find((n) => n.name === 'Clipboard.txt')?.content)).toBe('Hello from the Clipboard');
  await menu(page, 'Edit', 'Delete'); await page.getByRole('button', { name: 'Yes' }).click(); await expect(w).toContainText('The Clipboard is empty.'); expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('');
});

test('the compatibility wizard tries settings, and keeps them only when told to', async ({ page }) => {
  await desk(page); const kept = () => page.evaluate(() => window.XP.os.settings.get('compat'));
  for (const yes of [false, true]) {
    await launch(page, 'compat'); const w = page.locator('.window[data-app="compat"]'); await w.getByRole('button', { name: 'Next' }).click(); await w.getByRole('listbox', { name: 'Programs' }).selectOption('calculator'); await w.getByRole('button', { name: 'Next' }).click();
    await w.getByLabel('Run in 256 colors').check(); await w.getByRole('button', { name: 'Next' }).click(); await expect(page.locator('.window[data-app="calculator"]').first()).toHaveClass(/colors-256/);
    if (!yes) await w.getByLabel(/No, put the old/).check(); await w.getByRole('button', { name: 'Finish' }).click(); await expect(w).toHaveCount(0); expect(await kept()).toEqual(yes ? { calculator: { colors: true } } : {});
  }
});

test('a program shortcut has a Compatibility tab', async ({ page }) => {
  await desk(page); const id = await page.evaluate(() => window.XP.os.vfs.children('desktop').find((n) => n.app && !n.system)?.id ?? null); test.skip(!id, 'no program shortcut on the desktop');
  await page.evaluate(async (i) => (await import('/js/shell/properties.js')).showProperties(window.XP.os, i), id); const d = page.locator('.window.modal'); await d.getByRole('tab', { name: 'Compatibility' }).click(); await d.getByLabel(/640 x 480/).check(); await d.getByRole('button', { name: 'Apply' }).click(); await expect(d.getByRole('button', { name: 'Apply' })).toBeDisabled(); await d.getByRole('button', { name: 'OK' }).click();
  const size = await page.evaluate((i) => { const { os } = window.XP, w = os.launch(os.vfs.get(i).app.id); return [w.rect.w, w.rect.h]; }, id); expect(size).toEqual([640, 480]);
});
