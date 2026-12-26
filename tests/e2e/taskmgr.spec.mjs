import { test, expect, desk, launch, menu } from './helpers.mjs';

const box = (page, name) => page.getByRole('dialog', { name }).last();
const get = (page, k) => page.evaluate((x) => XP.os.settings.get(x), k);
const pick = (page, text) => page.locator('.menu .menu-item', { hasText: text }).first().click();

test('Task Manager: right-click menus, views and Minimize On Use', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); await launch(page, 'calculator'); await launch(page, 'taskmgr'); const w = page.locator('[data-app="taskmgr"]'), row = w.locator('.task-row', { hasText: 'Calculator' });
  await row.click({ button: 'right' }); await pick(page, 'Minimize'); expect(await page.evaluate(() => XP.os.wm.windows.find((x) => x.appId === 'calculator').minimized)).toBe(true);
  await row.click({ button: 'right' }); await pick(page, 'Go To Process'); await expect(w.locator('.procs [aria-selected="true"]')).toContainText('calc.exe'); await w.getByRole('tab', { name: 'Applications' }).click();
  await menu(page, 'View', 'Large Icons'); await expect(w.locator('.task-list.large .task-row')).toHaveCount(3); await page.keyboard.press('Escape'); await row.click(); await w.getByRole('button', { name: 'Switch To' }).click(); await expect(page.locator('.window.active .title-text')).toHaveText('Calculator'); await expect(w).toBeHidden();
  await launch(page, 'taskmgr'); await expect(w.locator('.task-list.large')).toHaveCount(1); await menu(page, 'Options', 'Minimize On Use'); await row.click({ button: 'right' }); await pick(page, 'Switch To'); await expect(w).toBeVisible();
});
test('Task Manager: columns, sorting, networking, pausing and the small window', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); await launch(page, 'taskmgr'); const w = page.locator('[data-app="taskmgr"]'); await w.getByRole('tab', { name: 'Processes' }).click(); await menu(page, 'View', 'Select Columns'); const d = box(page, 'Select Columns');
  await d.getByLabel('User Name').uncheck(); await d.getByLabel('Time Open').check(); await d.getByRole('button', { name: 'OK' }).click(); await expect(w.locator('.procs .head')).toHaveText('Image NamePIDTime OpenElements');
  const names = () => w.locator('.procs [role="option"] > :first-child').allTextContents(); await w.locator('.procs .head > :first-child').click(); expect(await names()).toEqual(['explorer.exe', 'notepad.exe', 'taskmgr.exe']); await w.locator('.procs .head > :first-child').click(); expect((await names())[0]).toBe('taskmgr.exe');
  await w.getByRole('tab', { name: 'Networking' }).click(); await expect(w).toContainText('Local Area Connection'); await expect(w).toContainText('Operational');
  await w.locator('.menubar-item', { hasText: 'View' }).click(); await page.locator('.menu-item', { hasText: 'Update Speed' }).hover(); await pick(page, 'Paused'); expect((await get(page, 'taskView')).speed).toBe(0);
  await menu(page, 'View', 'Small Window'); await expect(w.locator('.titlebar')).toBeHidden(); await expect(w.getByRole('tab').first()).toBeHidden(); await page.keyboard.press('Escape'); await expect(w.locator('.titlebar')).toBeVisible(); await w.locator('.tabpanel').dblclick({ position: { x: 3, y: 3 } }); await expect(w.locator('.titlebar')).toBeHidden(); await w.locator('.tabpanel').dblclick({ position: { x: 3, y: 3 } }); await expect(w.locator('.titlebar')).toBeVisible();
});
test('Screen savers: every Settings window opens, saves and is obeyed', async ({ page }) => {
  await desk(page); const w = await launch(page, 'display', { tab: 'saver' }), pickSaver = w.getByLabel('Screen saver:'), setup = w.getByRole('button', { name: 'Settings', exact: true });
  for (const [id, name] of [['starfield', 'Starfield'], ['mystify', 'Mystify'], ['beziers', 'Beziers'], ['flowerbox', '3D FlowerBox'], ['flying', '3D Flying Objects'], ['pipes', '3D Pipes'], ['text3d', '3D Text'], ['marquee', 'Marquee'], ['pictures', 'My Pictures Slideshow']]) { await pickSaver.selectOption(id); await setup.click(); await box(page, `${name} Settings`).getByRole('button', { name: 'OK' }).click(); await expect(box(page, `${name} Settings`)).toHaveCount(0); expect(Object.keys((await get(page, 'saverOptions'))[id]).length).toBeGreaterThan(1); }
  await pickSaver.selectOption('logo'); await expect(setup).toBeDisabled(); await pickSaver.selectOption('starfield'); await setup.click(); const d = box(page, 'Starfield Settings'); await d.getByLabel(/Number of stars/).fill('9999'); await d.getByRole('button', { name: 'OK' }).click(); expect((await get(page, 'saverOptions')).starfield.stars).toBe(500);
  for (const style of ['flag', 'ribbon', 'ribbons', 'splash', 'explode']) { await page.evaluate((s) => { XP.os.settings.set('saverOptions', { flying: { style: s } }); XP.os.saver.start('flying'); }, style); await page.waitForTimeout(250); const lit = await page.locator('#screensaver canvas').evaluate((c) => { const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < p.length; i += 400) if (p[i] + p[i + 1] + p[i + 2] > 90) n++; return n; }); expect(lit, style).toBeGreaterThan(20); await page.keyboard.press('a'); }
});
test('Screen saver: On resume, display Welcome screen', async ({ page }) => {
  await page.clock.install(); await desk(page); await launch(page, 'notepad'); await page.locator('.notepad-area').fill('kept'); const w = await launch(page, 'display', { tab: 'saver' }); await w.getByLabel('On resume, display Welcome screen').check(); await w.getByLabel('Wait:').fill('1'); await w.getByRole('button', { name: 'OK' }).click();
  await page.clock.runFor(70_000); await expect(page.locator('#screensaver')).toHaveCount(1); await page.keyboard.press('a'); await expect(page.locator('html')).toHaveAttribute('data-state', 'welcome'); await page.locator('.login-user').first().click(); await page.clock.runFor(3000); await expect(page.locator('.notepad-area')).toHaveValue('kept');
});
