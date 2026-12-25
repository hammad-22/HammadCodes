import { test, expect, desk, launch, menu } from './helpers.mjs';
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });
test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium has a pretend microphone');

test('Sound Recorder: record, play, effects, save and reopen', async ({ page }) => {
  await desk(page); await launch(page, 'recorder'); const dbg = (f) => page.evaluate(`(${f})(XP.os.wm.windows.find((w) => w.appId === 'recorder').debug)`); await page.getByRole('button', { name: 'Record', exact: true }).click(); await expect(page.locator('.rec-note')).toHaveText('Recording'); await page.waitForTimeout(1500); await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeEnabled(); const n = await dbg((d) => d.data.length); expect(n).toBeGreaterThan(6000); expect(n).toBeLessThan(40000); expect(await dbg((d) => Math.max(...d.data))).toBeGreaterThan(0.01);
  await page.getByRole('button', { name: 'Seek To Start' }).click(); await page.getByRole('button', { name: 'Play', exact: true }).click(); await expect(page.getByRole('button', { name: 'Stop' })).toBeEnabled(); await page.getByRole('button', { name: 'Stop' }).click(); await menu(page, 'Effects', 'Increase Speed'); expect(await dbg((d) => d.data.length)).toBe(Math.floor(n / 2));
  await page.keyboard.press('Control+s'); await page.locator('.window.active input[type="text"]').fill('Hello'); await page.keyboard.press('Enter'); await expect(page.locator('section.window.active')).toContainText('Hello.wav - Sound Recorder'); const id = await page.evaluate(() => XP.os.vfs.childNamed('music', 'Hello.wav').id);
  await launch(page, 'recorder', { file: id }); await expect(page.locator('section.window.active')).toContainText('Hello.wav'); await expect(page.locator('section.window.active').getByRole('button', { name: 'Play', exact: true })).toBeEnabled();
  await page.evaluate((i) => XP.os.files.open(XP.os.vfs.get(i)), id); await expect(page.locator('section.window.active')).toContainText('Hello');
});
