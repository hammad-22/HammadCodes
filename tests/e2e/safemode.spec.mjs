import { test, expect, desk, launch } from './helpers.mjs';

const start = async (page) => { await page.goto('/'); await expect(page.locator('.boot-f8')).toBeVisible(); };
const signIn = async (page) => { await page.locator('.login-user').click(); await page.waitForFunction(() => window.XP.os.shell.state === 'desktop'); };
const running = (page, id) => page.evaluate(async (i) => (await import('/js/core/services.js')).services.running(i), id);

test('F8: Safe Mode is plain and quiet, and the next start is normal again', async ({ page }) => {
  await start(page); await page.keyboard.press('F8'); const menu = page.getByRole('listbox', { name: 'Windows Advanced Options Menu' }); await expect(menu).toBeFocused(); await expect(menu.getByRole('option', { selected: true })).toHaveText('Start Windows Normally');
  await page.keyboard.press('Home'); await expect(menu.getByRole('option', { selected: true })).toHaveText('Safe Mode'); await page.keyboard.press('Enter'); await signIn(page);
  await expect(page.getByRole('alertdialog')).toContainText('Windows is running in safe mode'); await page.keyboard.press('Enter'); await expect(page.locator('.safe-words')).toBeVisible();
  expect(await page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.getElementById('wallpaper')).backgroundImage, XP.soundState().level])).toEqual(['classic', 'none', 0]);
  await launch(page, 'cmd'); await page.keyboard.type('net start themes'); await page.keyboard.press('Enter'); await expect(page.getByRole('log')).toContainText('cannot be started in Safe Mode');
  await page.keyboard.type('shutdown -r'); await page.keyboard.press('Enter'); await expect(page.locator('.boot-f8')).toBeVisible(); await page.keyboard.press('Space'); await signIn(page);
  await expect(page.locator('.safe-words')).toHaveCount(0); expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('harbor'); expect(await running(page, 'audio')).toBe(true);
});
test('Safe Mode with Command Prompt has no desktop until the prompt closes', async ({ page }) => {
  await start(page); await page.locator('.boot-f8').click(); await page.getByRole('option', { name: 'Safe Mode with Command Prompt' }).click(); await signIn(page);
  await expect(page.locator('[data-app="cmd"]')).toBeVisible(); await expect(page.locator('#taskbar')).toBeHidden(); await expect(page.locator('[data-app="cmd"] :focus')).toHaveCount(1); await page.keyboard.type('exit'); await page.keyboard.press('Enter'); await expect(page.locator('#taskbar')).toBeVisible();
});
test('Last Known Good Configuration takes back the settings of the last visit, not the files', async ({ page }) => {
  await start(page); await page.keyboard.press('F8'); await expect(page.getByRole('option', { name: /Last Known Good/ })).toHaveCount(0); await page.keyboard.press('Escape'); await signIn(page);
  await page.evaluate(() => { XP.os.settings.set('theme', 'graphite'); XP.os.vfs.create('documents', { name: 'kept.txt', content: 'x' }); }); await page.waitForTimeout(600);
  await start(page); await page.keyboard.press('F8'); await page.getByRole('option', { name: /Last Known Good/ }).click(); await expect(page.locator('.login-user')).toBeVisible({ timeout: 15000 }); await signIn(page);
  expect(await page.evaluate(() => [XP.os.settings.get('theme'), !!XP.os.vfs.childNamed('documents', 'kept.txt')])).toEqual(['harbor', true]); await expect(page.locator('.balloon')).toContainText('Last Known Good Configuration');
});
test('System Configuration Utility chooses what starts with Windows', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.vfs.create('startup', { name: 'morning.txt', content: 'x' }); XP.os.vfs.create('startup', { name: 'other.txt', content: 'x' }); }); await launch(page, 'run'); await page.keyboard.type('msconfig'); await page.keyboard.press('Enter');
  const w = page.locator('[data-app="msconfig"]'); await expect(w.getByRole('radio', { name: /Normal/ })).toBeChecked(); await w.getByRole('tab', { name: 'Services' }).click(); await w.getByRole('option', { name: /Messenger/ }).click(); await w.getByRole('tab', { name: 'Startup' }).click(); await w.getByRole('option', { name: /morning/ }).click(); await w.getByRole('tab', { name: 'General' }).click(); await expect(w.getByRole('radio', { name: /Selective/ })).toBeChecked();
  await w.getByRole('button', { name: 'OK' }).click(); await page.getByRole('button', { name: 'Restart', exact: true }).click(); await expect(page.locator('.boot-f8')).toBeVisible(); await page.keyboard.press('Space'); await signIn(page);
  await expect(page.locator('[data-app="notepad"]')).toHaveCount(1); await expect(page.locator('[data-app="notepad"] .title-text')).toHaveText('other.txt - Notepad'); expect(await running(page, 'messenger')).toBe(false);
  await launch(page, 'msconfig'); await w.getByRole('radio', { name: /Diagnostic/ }).check(); await w.getByRole('tab', { name: 'Boot' }).click(); await w.getByLabel('Safe boot').check(); await w.getByLabel('No GUI boot').check(); await w.getByRole('button', { name: 'OK' }).click(); await page.getByRole('button', { name: 'Exit Without Restart' }).click();
  await start(page); await expect(page.locator('.screen.boot .brand')).toBeHidden(); await page.keyboard.press('Space'); await signIn(page); await expect(page.locator('.safe-words')).toBeVisible();
});
test('Task Manager shows a meter beside the clock and can hide when minimized', async ({ page }) => {
  await desk(page); const w = await launch(page, 'taskmgr'), meter = page.locator('.tray-meter'); await expect(meter).toBeVisible(); await page.locator('.menubar-item', { hasText: 'Options' }).click(); await page.locator('.menu-item', { hasText: 'Hide When Minimized' }).click();
  await page.evaluate(() => XP.os.wm.active.minimize()); await expect(page.locator('#taskbar').getByRole('button', { name: /Windows Task Manager/ })).toHaveCount(0); await meter.click(); await expect(page.locator('[data-app="taskmgr"]')).toBeVisible(); await expect(page.locator('#taskbar').getByRole('button', { name: /Windows Task Manager/ })).toHaveCount(1);
  await page.evaluate(() => XP.os.wm.active.destroy()); await expect(meter).toHaveCount(0);
});
