import { test, expect, desk, launch, menu } from './helpers.mjs';

const songs = (page) => page.locator('.mp-item span:first-child');
const file = (page) => page.evaluate(() => XP.os.vfs.children('music').find((n) => n.name === 'Late.m3u')?.content);

test('Media Player: reorder and remove songs, save the playlist, and open it again', async ({ page }) => {
  await desk(page); await launch(page, 'media'); await songs(page).nth(2).click({ button: 'right' }); await page.locator('.menu-item', { hasText: 'Move Up' }).click(); await expect(songs(page)).toHaveText(['Golden Hour', 'Night Exposure', 'Contact Sheet']); await expect(page.locator('.mp-item').nth(1)).toBeFocused();
  await page.keyboard.press('Alt+ArrowUp'); await expect(songs(page)).toHaveText(['Night Exposure', 'Golden Hour', 'Contact Sheet']); await page.keyboard.press('End').catch(() => {}); await songs(page).nth(2).click({ button: 'right' }); await page.locator('.menu-item', { hasText: 'Remove' }).click(); await expect(songs(page)).toHaveCount(2); await expect(page.locator('.mp-now strong')).toHaveText('Golden Hour');
  await menu(page, 'File', 'Save Playlist'); const box = page.locator('.window.dialog'); await box.getByLabel('File name:').fill('Late'); await box.getByRole('button', { name: 'Save' }).click(); await expect(box).toHaveCount(0); expect(await file(page)).toMatch(/^#EXTM3U\n#EXTINF:\d+,Night Exposure\nC:\\.*Night Exposure\.track\n#EXTINF/);
  await page.getByRole('tab', { name: 'Media Library' }).click(); await page.getByRole('button', { name: 'Play all music' }).click(); await expect(songs(page)).toHaveCount(3); await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.getByRole('tab', { name: 'Media Library' }).click(); await page.locator('button.mp-song', { hasText: 'Late' }).click(); await expect(songs(page)).toHaveText(['Night Exposure', 'Golden Hour']); await expect(page.locator('.mp-now strong')).toHaveText('Night Exposure'); expect(await page.evaluate(() => XP.soundState().channels)).toBe(1);
});
test('Media Player: a playlist with missing songs says so, and an empty one is refused', async ({ page }) => {
  await desk(page); await page.evaluate(() => { const v = XP.os.vfs; v.create('documents', { name: 'Mixed.m3u', content: '#EXTM3U\n../My Music/Golden Hour.track\nC:\\gone.mp3\n' }); v.create('documents', { name: 'Empty.m3u', content: '' }); XP.os.files.open(v.children('documents').find((n) => n.name === 'Mixed.m3u')); });
  await expect(page.getByRole('alertdialog')).toContainText('1 song in "Mixed.m3u" could not be found'); await page.keyboard.press('Enter'); await expect(songs(page)).toHaveText(['Golden Hour']); await page.evaluate(() => XP.os.files.open(XP.os.vfs.children('documents').find((n) => n.name === 'Empty.m3u'))); await expect(page.getByRole('alertdialog')).toContainText('empty playlist');
});
test('3D Text takes its own words or the time', async ({ page }) => {
  await desk(page); await launch(page, 'display', { tab: 'saver' }); await page.getByLabel('Screen saver:').selectOption('text3d'); await page.getByRole('button', { name: 'Settings', exact: true }).click(); await page.getByLabel('Custom text', { exact: true }).fill('Hi <b>'); await page.getByRole('button', { name: 'OK', exact: true }).last().click(); const get = (k) => page.evaluate((x) => XP.os.settings.get(x), k); await expect.poll(() => get('text3d')).toBe('Hi <b>');
  await page.getByRole('button', { name: 'Settings', exact: true }).click(); await page.getByRole('radio', { name: 'Time' }).check(); await expect(page.getByLabel('Custom text', { exact: true })).toBeDisabled(); await page.getByRole('button', { name: 'OK', exact: true }).last().click(); await expect.poll(() => get('text3dClock')).toBe(true); expect(await get('text3d')).toBe('Hi <b>');
});
