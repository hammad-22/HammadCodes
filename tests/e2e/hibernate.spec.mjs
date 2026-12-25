import { test, expect, desk, launch, windows } from './helpers.mjs';

const off = (page) => expect(page.locator('html')).toHaveAttribute('data-state', 'halted', { timeout: 9000 });
const signIn = async (page) => { await page.goto('/'); await expect(page.locator('.boot-skip')).toBeVisible(); const text = await page.locator('.boot-skip').textContent(); await page.locator('.boot-skip').click(); await page.locator('.login-user').click(); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); return text; };

test('Hibernate: Shift turns Stand By into it, unsaved work is asked about, and programs return with their documents after a new visit', async ({ page }) => {
  await desk(page); await launch(page, 'explorer', { folder: 'documents' }); await page.evaluate(() => XP.os.wm.active.setRect({ x: 60, y: 40, w: 500, h: 380 })); await page.locator('.window.active').getByRole('button', { name: 'My Pictures' }).click();
  await launch(page, 'calculator'); await page.evaluate(() => XP.os.wm.active.minimize()); await launch(page, 'notepad'); await page.locator('.notepad-area').fill('keep me'); const was = await windows(page);
  await page.evaluate(() => { XP.os.shell.powerDialog(); }); const first = page.locator('.power-option').first(); await expect(first).toHaveText('Stand By'); await page.keyboard.down('Shift'); await expect(first).toHaveText('Hibernate'); await page.keyboard.up('Shift'); await expect(first).toHaveText('Stand By');
  await page.keyboard.down('Shift'); await first.click(); await page.keyboard.up('Shift'); await page.getByRole('button', { name: 'Yes' }).click(); await page.locator('.window.active input[type=text]').fill('kept'); await page.keyboard.press('Enter'); await off(page);
  expect(await signIn(page)).toContain('Resuming Windows'); await expect(page.locator('.notepad-area')).toHaveValue('keep me'); await expect(page.locator('.window.active .title-text')).toHaveText('kept.txt - Notepad');
  const now = await windows(page), by = (l, t) => l.find((w) => w.title.includes(t)); expect(now.length).toBe(3); expect(by(now, 'My Pictures')).toMatchObject({ x: 60, y: 40, w: 500, h: 380 }); expect(by(now, 'Calculator').min).toBe(true); expect(by(now, 'Notepad')).toMatchObject({ x: by(was, 'Notepad').x, y: by(was, 'Notepad').y });
  await expect(page.getByText('The 3 programs you had open are open again.', { exact: true })).toBeVisible();
  await page.evaluate(() => XP.os.wm.windows.slice().forEach((w) => w.destroy())); expect(await signIn(page)).not.toContain('Resuming'); expect(await windows(page)).toEqual([]); // once only
});
test('Hibernation can be turned off, and a damaged or outdated note is passed over', async ({ page }) => {
  await desk(page); const w = await launch(page, 'power'); await w.getByRole('tab', { name: 'Hibernate' }).click(); await w.getByLabel('Enable hibernation').uncheck(); await w.getByRole('button', { name: 'OK' }).click(); await page.evaluate(() => { XP.os.shell.powerDialog(); }); await page.keyboard.down('Shift'); await expect(page.locator('.power-option').first()).toHaveText('Stand By'); await page.keyboard.up('Shift');
  await page.evaluate(() => localStorage.setItem('xp.hibernated', JSON.stringify([{ app: 'nothing', args: {}, rect: { x: 0, y: 0, w: 9, h: 9 } }, 7, { app: 'notepad', args: { file: 'gone' }, rect: { x: 0, y: 0, w: 300, h: 300 } }, { app: 'paint' }])));
  await signIn(page); expect(await windows(page)).toEqual([]);
});
test('Folder Options brings back folder windows, and only those', async ({ page }) => {
  await desk(page); const o = await launch(page, 'folderopts', { tab: 'view' }); await o.getByLabel('Restore previous folder windows at logon').check(); await o.getByRole('button', { name: 'OK' }).click(); await launch(page, 'calculator'); await launch(page, 'explorer', { folder: 'music' }); await page.evaluate(() => { XP.os.shell.logOff(); }); await page.locator('.login-user').click();
  await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); expect((await windows(page)).map((w) => w.title)).toEqual(['My Music']);
});
