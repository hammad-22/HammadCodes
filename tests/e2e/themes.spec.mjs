import { test, expect, desk, launch, icon } from './helpers.mjs';

const active = (page) => page.locator('section.window.active');
const get = (page, k) => page.evaluate((x) => XP.os.settings.get(x), k);

test('Themes change the whole look at once, and can be saved, picked again and deleted', async ({ page }) => {
  await desk(page); await launch(page, 'display'); const w = page.locator('[data-app="display"]'), pick = w.getByLabel('Theme:', { exact: true }), root = page.locator('html'), wall = page.locator('#wallpaper');
  await expect(pick).toHaveValue('Windows XP'); await expect(w.getByRole('button', { name: 'Delete' })).toBeDisabled(); await expect(w.getByRole('button', { name: 'Apply' })).toBeDisabled();
  await pick.selectOption('Windows Classic'); await expect(root).toHaveAttribute('data-theme', 'harbor'); await w.getByRole('tab', { name: 'Appearance' }).click(); await expect(w.getByLabel('Windows and buttons:')).toHaveValue('classic'); await w.getByRole('button', { name: 'Apply' }).click(); await expect(root).toHaveAttribute('data-theme', 'classic'); await expect(wall).toHaveAttribute('data-wallpaper', 'none');
  await w.getByRole('tab', { name: 'Desktop', exact: true }).click(); await w.locator('.pick', { hasText: 'Clear Night' }).click(); await w.getByRole('tab', { name: 'Themes' }).click(); await expect(pick.locator('option:checked')).toHaveText('My Current Theme');
  await w.getByRole('button', { name: 'Save As...' }).click(); const box = page.locator('.window.dialog'); await box.getByRole('textbox').fill('windows xp'); await box.getByRole('button', { name: 'Save' }).click(); await expect(box).toContainText('Choose another'); await box.getByRole('textbox').fill('Old & dark'); await box.getByRole('button', { name: 'Save' }).click();
  await expect(pick).toHaveValue('Old & dark'); await pick.selectOption('Golden Hour'); await w.getByRole('button', { name: 'OK' }).click(); await expect(root).toHaveAttribute('data-theme', 'meadow'); expect(await get(page, 'screensaver')).toBe('bokeh');
  await page.reload(); await launch(page, 'display'); await expect(pick).toHaveValue('Golden Hour'); await pick.selectOption('Old & dark'); await w.getByRole('button', { name: 'Apply' }).click(); await expect(wall).toHaveAttribute('data-wallpaper', 'night'); await w.getByRole('button', { name: 'Delete' }).click(); await expect(pick.locator('option', { hasText: 'Old & dark' })).toHaveCount(0); expect(await get(page, 'savedThemes')).toEqual([]);
});
test('the Startup folder opens what is in it at log on, also on disks from before it existed', async ({ page }) => {
  await desk(page); await page.evaluate(() => { const v = XP.os.vfs; v.create('startup', { name: 'Sums', app: { id: 'calculator' }, link: true }); v.create('startup', { name: 'Note.txt', content: 'hello' }); v.mkdir('startup', 'A folder'); });
  await page.click('#start-button'); await page.locator('.sm-all').click(); await page.locator('.menu-item', { hasText: 'Startup' }).click(); await expect(page.locator('.menu').last()).toContainText('Note.txt'); await page.keyboard.press('Escape'); await page.locator('.menu-item', { hasText: 'Startup' }).click({ button: 'right' }); await page.locator('.menu-item', { hasText: 'Open' }).click(); await expect(active(page)).toHaveAttribute('data-app', 'explorer'); await expect(active(page).locator('.fv-item')).toHaveCount(3);
  await page.waitForTimeout(600); await page.reload(); await expect(page.locator('[data-app="calculator"]')).toHaveCount(1); await expect(page.locator('.notepad-area')).toHaveValue('hello'); await expect(page.locator('section.window')).toHaveCount(2);
  const has = await page.evaluate(async () => { const { refreshSeeds, seedTree } = await import('/js/core/vfs-seed.js'), t = seedTree(); delete t.nodes.startmenu; delete t.nodes.startup; const r = refreshSeeds(t); return [r.nodes.startup.parent, r.nodes.startmenu.parent]; }); expect(has).toEqual(['startmenu', 'home']);
});
test('the picture viewer sends a picture to the desktop', async ({ page }) => {
  await desk(page); await launch(page, 'viewer', { file: 'pic-golden' }); await active(page).locator('.pv-stage img').click({ button: 'right' }); await page.locator('.menu-item', { hasText: 'Send To' }).click(); await page.locator('.menu-item', { hasText: 'create shortcut' }).click(); await expect(icon(page, 'Shortcut to Golden Hour.webp')).toHaveCount(1);
});
test('the Media Center and Zune styles can be picked, with a background of their own', async ({ page }) => {
  await desk(page); await launch(page, 'display'); const w = page.locator('[data-app="display"]'), root = page.locator('html'), apply = w.getByRole('button', { name: 'Apply' });
  await w.getByLabel('Theme:', { exact: true }).selectOption('Zune'); await apply.click(); await expect(root).toHaveAttribute('data-theme', 'zune'); await expect(page.locator('#wallpaper')).toHaveAttribute('data-wallpaper', 'ember');
  await w.getByRole('tab', { name: 'Appearance' }).click(); const style = w.getByLabel('Windows and buttons:'), scheme = w.getByLabel('Color scheme:'); await expect(style).toHaveValue('zune'); await style.selectOption('Media Center style'); await expect(scheme.locator('option')).toHaveText(['Energy Blue', 'Noir']); await scheme.selectOption('Noir'); await apply.click(); await expect(root).toHaveAttribute('data-theme', 'noir');
  await style.selectOption('Windows XP style'); await expect(scheme).toHaveValue('harbor'); await apply.click(); await expect(root).toHaveAttribute('data-theme', 'harbor');
});
