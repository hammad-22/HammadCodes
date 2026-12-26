import { test, expect, desk, launch, menu } from './helpers.mjs';

const get = (page, k) => page.evaluate((x) => XP.os.settings.get(x), k), set = (page, o) => page.evaluate((x) => { for (const [k, v] of Object.entries(x)) XP.os.settings.set(k, v); }, o);

test('Folder Options: single click with underlines, and Restore Defaults', async ({ page }) => {
  await desk(page); const o = await launch(page, 'folderopts'), line = o.getByLabel('Underline icon titles all the time'); await expect(line).toBeDisabled();
  await o.getByLabel('Single-click to open an item (point to select)').check(); await line.check(); await o.getByLabel('Open each folder in its own window').check(); await o.getByRole('button', { name: 'Apply' }).click();
  expect(await page.locator('#icons .fv-name').first().evaluate((e) => getComputedStyle(e).textDecorationLine)).toBe('underline'); const e = await launch(page, 'explorer', { folder: 'documents' }), item = e.locator('.fv-item').nth(1); await item.hover(); await expect(item).toHaveAttribute('aria-selected', 'true');
  await e.locator('.title-text').click(); await page.evaluate(() => XP.os.launch('folderopts')); await o.getByRole('button', { name: 'Restore Defaults' }).click(); await expect(line).toBeDisabled(); await o.getByRole('button', { name: 'OK' }).click(); expect([await get(page, 'singleClick'), await get(page, 'newWindow'), await get(page, 'linkLines')]).toEqual([false, false, 'hover']);
});

test('folders can open in their own window, with the path in the title bar only', async ({ page }) => {
  await desk(page); await set(page, { newWindow: true, pathInTitle: true, pathInAddress: false }); await launch(page, 'explorer', { folder: 'root' }); const all = page.locator('.window[data-app="explorer"]'); await all.first().locator('.fv-item[data-id="documents"], .fv-item[aria-selected]').first().dblclick(); await expect(all).toHaveCount(2);
  const w = page.locator('.window[data-app="explorer"].active'); await expect(w.locator('.title-text')).toContainText('C:\\'); await expect(w.getByLabel('Address', { exact: true })).not.toHaveValue(/C:/); await w.getByLabel('Address', { exact: true }).press('Enter'); await expect(page.locator('.window[data-app="dialog"]')).toHaveCount(0);
});

test('hidden file endings stay on the file when it is renamed', async ({ page }) => {
  await desk(page); const id = await page.evaluate(() => XP.os.vfs.write('documents', 'plan.txt', 'hello').id); const w = await launch(page, 'explorer', { folder: 'documents' }), item = w.locator(`.fv-item[data-id="${id}"]`), name = () => page.evaluate((x) => XP.os.vfs.get(x).name, id); await expect(item).toContainText('plan.txt');
  await set(page, { hideExt: true, infoTips: false }); await expect(item.locator('.fv-name')).toHaveText('plan'); expect(await item.getAttribute('title')).toBeNull(); await item.click(); await page.keyboard.press('F2'); await expect(w.locator('.fv-rename')).toHaveValue('plan'); await w.locator('.fv-rename').fill('trip'); await page.keyboard.press('Enter'); expect(await name()).toBe('trip.txt'); await expect(item.locator('.fv-name')).toHaveText('trip');
});

test('Fonts: views, listing by similarity, and the keyboard', async ({ page }) => {
  await desk(page); const w = await launch(page, 'fonts'), rows = w.locator('.font-card'); await menu(page, 'View', 'Details'); await expect(w.locator('.font-grid')).toHaveClass(/details/); await expect(rows.first().locator('small')).toBeVisible();
  await menu(page, 'View', 'List Fonts By Similarity'); const like = w.getByLabel('List fonts by similarity to'), last = await like.locator('option').last().innerText(); await like.selectOption(last); await expect(rows.first()).toContainText(last); await expect(rows.first()).toContainText('Very similar');
  await w.getByRole('listbox', { name: 'Fonts' }).focus(); await page.keyboard.press('End'); await expect(rows.last()).toHaveAttribute('aria-selected', 'true'); const name = await rows.last().locator('b').innerText(); await page.keyboard.press('Enter'); await expect(page.locator('.window.active .title-text')).toHaveText(`${name} (Font sample)`);
});
