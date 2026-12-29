import { test, expect, desk, launch } from './helpers.mjs';

const onDesktop = (page) => expect(page.locator('html')).toHaveAttribute('data-state', 'desktop', { timeout: 10_000 });
const own = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k !== 'xp.lastgood').map((k) => [k, localStorage[k]])));

test('Guest: turned on in User Accounts, starts fresh, and leaves nothing behind', { annotation: [{ type: 'visits-web' }] }, async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.vfs.write('documents', 'Mine.txt', 'keep'); XP.os.settings.set('theme', 'meadow'); }); const w = await launch(page, 'users');
  await w.getByRole('button', { name: /Guest account is off/ }).click(); await w.getByRole('button', { name: 'Turn On the Guest Account' }).click(); await w.getByRole('button', { name: /Guest account is on/ }).click(); await w.getByRole('button', { name: 'Back' }).click(); await page.waitForTimeout(400); const before = await own(page);
  await page.evaluate(() => XP.os.shell.switchUser()); await expect(page.locator('.login-user')).toHaveCount(2); await page.locator('.login-other').click(); await page.waitForLoadState(); await onDesktop(page);
  await expect.poll(() => page.evaluate(() => [XP.os.settings.get('theme'), !!XP.os.vfs.childNamed('documents', 'Mine.txt')])).toEqual(['harbor', false]); await page.click('#start-button'); await expect(page.locator('.sm-head strong')).toHaveText('Guest'); await page.keyboard.press('Escape');
  await page.evaluate(() => { XP.os.settings.set('theme', 'graphite'); XP.os.vfs.write('documents', 'Guest.txt', 'gone'); }); await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop', { timeout: 10_000 }); expect(await page.evaluate(() => XP.os.settings.get('theme'))).toBe('graphite');
  await page.evaluate(() => { XP.os.wm.windows.slice().forEach((x) => x.destroy()); XP.os.shell.logOff(); }); await expect(page.locator('.login-user strong').first()).toHaveText('Hammad Shahid', { timeout: 10_000 }); await expect(page.locator('.login-user')).toHaveCount(2); expect(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('xp.guest')))).toEqual([]);
  await page.locator('.login-user').first().click(); await onDesktop(page); expect(await page.evaluate(() => [XP.os.settings.get('theme'), !!XP.os.vfs.childNamed('documents', 'Mine.txt'), !!XP.os.vfs.childNamed('documents', 'Guest.txt')])).toEqual(['meadow', true, false]); const after = await own(page); expect(after['xp.disk']).toBe(before['xp.disk']);
});

test('Guest: unsaved work stops the switch', async ({ page }) => {
  await desk(page); await page.evaluate(() => XP.os.settings.set('guestAccount', true)); await launch(page, 'notepad'); await page.keyboard.type('hello'); await page.evaluate(() => XP.os.shell.switchUser()); await page.locator('.login-other').click(); await expect(page.locator('.login-other')).toContainText('not saved'); await page.locator('.login-user').first().click(); await onDesktop(page); await expect(page.locator('.notepad-area')).toHaveValue('hello');
});

test('Date and Time picks a month and a year; System Properties renames the computer', async ({ page }) => {
  await desk(page); let w = await launch(page, 'datetime'); await w.getByLabel('Month').selectOption('February'); await w.getByLabel('Year').fill('2024'); await expect(w.locator('.calendar td', { hasText: /^\d+$/ })).toHaveCount(29);
  w = await launch(page, 'system'); await w.getByRole('tab', { name: 'Computer Name' }).click(); await w.getByRole('button', { name: 'Change computer name' }).click(); await page.locator('.window.active').getByLabel('Computer name:').fill('bad name!'); await page.keyboard.press('Enter'); await expect(page.locator('.window.active')).toContainText('Use up to 15 letters'); await page.locator('.window.active').getByLabel('Computer name:').fill('studio-1'); await page.keyboard.press('Enter'); await expect(w).toContainText('STUDIO-1');
  await launch(page, 'cmd'); await page.locator('.cmd-input').fill('echo %COMPUTERNAME%'); await page.keyboard.press('Enter'); await expect(page.locator('.cmd-out')).toContainText('STUDIO-1');
});
