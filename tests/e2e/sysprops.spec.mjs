import { test, expect, desk, launch } from './helpers.mjs';

const get = (page, k) => page.evaluate((x) => XP.os.settings.get(x), k), active = (page) => page.locator('section.window.active');

test('Performance Options turns the visual effects on and off, together or one by one', async ({ page }) => {
  await desk(page); const w = await launch(page, 'system', { tab: 'advanced' }), open = () => w.getByRole('button', { name: 'Performance settings' }).click(); await open(); const d = active(page); await expect(d.getByLabel('Adjust for best appearance')).toBeChecked();
  await d.getByLabel('Adjust for best performance').check(); await d.getByRole('button', { name: 'OK' }).click(); await expect(page.locator('html')).toHaveAttribute('data-theme', /classic/); expect(await Promise.all(['winMotion', 'menuEffect', 'menuShadow', 'dragFull', 'explorerPane', 'iconShadow'].map((k) => get(page, k)))).toEqual([false, 'none', false, false, false, false]); expect(await page.locator('#icons .fv-name').first().evaluate((e) => getComputedStyle(e).textShadow)).toBe('none');
  await open(); const e = active(page); await expect(e.getByLabel('Adjust for best performance')).toBeChecked(); await e.getByLabel('Show shadows under menus').check(); await expect(e.getByLabel('Custom:')).toBeChecked(); await e.getByRole('button', { name: 'Cancel' }).click(); expect(await get(page, 'menuShadow')).toBe(false);
});

test('Environment Variables: add, refuse, edit and delete, and the Command Prompt reads them', async ({ page }) => {
  await desk(page); const w = await launch(page, 'system', { tab: 'advanced' }); await w.getByRole('button', { name: 'Environment Variables' }).click(); const d = page.locator('section.window', { hasText: 'System variables' }).last();
  const add = async (n, v) => { await d.getByRole('button', { name: 'New...' }).click(); const a = active(page); await a.getByLabel('Variable name:').fill(n); await a.getByLabel('Variable value:').fill(v); await page.keyboard.press('Enter'); return a; };
  const a = await add('BAD NAME', 'x'); await expect(a.getByRole('alert')).toContainText('no spaces'); await a.getByRole('button', { name: 'Cancel' }).click(); await add('COLOR', 'olive'); await add('COMPUTERNAME', 'MINE'); await expect(d.getByRole('listbox', { name: 'User variables' }).getByRole('option')).toHaveCount(2);
  const b = await add('color', 'x'); await expect(b.getByRole('alert')).toContainText('already'); await b.getByRole('button', { name: 'Cancel' }).click(); await d.getByRole('option', { name: 'COLOR olive' }).dblclick(); await active(page).getByLabel('Variable value:').fill('teal'); await page.keyboard.press('Enter'); await d.getByRole('button', { name: 'OK' }).click();
  await launch(page, 'cmd'); await page.locator('.cmd-input').fill('echo %color% on %computername%'); await page.keyboard.press('Enter'); await expect(page.locator('.cmd-out')).toContainText('teal on MINE');
});

test('System Restore can keep fewer points, and turning it off deletes them after a warning', async ({ page }) => {
  await desk(page); await page.evaluate(async () => { const r = await import('/js/core/restore.js'); for (const n of ['one', 'two', 'three']) r.savePoint(n, XP.os.vfs.toJSON()); }); const w = await launch(page, 'system', { tab: 'restore' }), count = () => page.evaluate(async () => (await import('/js/core/restore.js')).points().length);
  await w.getByRole('slider', { name: 'Restore points to keep' }).fill('2'); await w.getByRole('button', { name: 'Apply' }).click(); expect(await count()).toBe(2); await w.getByLabel('Turn off System Restore').click(); await page.getByRole('button', { name: 'No' }).click(); await expect(w.getByLabel('Turn off System Restore')).not.toBeChecked();
  await w.getByLabel('Turn off System Restore').click(); await page.getByRole('button', { name: 'Yes' }).click(); expect(await count()).toBe(2); await w.getByRole('button', { name: 'OK' }).click(); expect(await count()).toBe(0); const r = await launch(page, 'restore'); await expect(r).toContainText('System Restore is turned off'); await r.getByRole('button', { name: 'Settings' }).click(); await expect(active(page).getByLabel('Turn off System Restore')).toBeChecked();
});
