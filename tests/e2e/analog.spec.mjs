import { test, expect, desk, launch } from './helpers.mjs';
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });
test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium has a pretend microphone');
const W = '[data-app="analog"]', next = (w) => w.getByRole('button', { name: 'Next', exact: true }).click();
/** Three songs of 4 seconds with 2 seconds between them, as a real .wav file. */
const wav = (page, songs = 3) => page.evaluate(async (n) => { const { encodeWav, toBase64 } = await import('/js/core/wav.js'), r = 11025, x = new Float32Array(r * 6 * n); for (let i = 0; i < x.length; i++) if (i % (r * 6) < r * 4) x[i] = 0.4 * Math.sin(i * 0.2); return toBase64(encodeWav(x, r)); }, songs);
const load = async (page, w, songs) => { await w.getByLabel('In a sound file on your computer').check(); await next(w); const b = Buffer.from(await wav(page, songs), 'base64'); const [p] = await Promise.all([page.waitForEvent('filechooser'), w.getByRole('button', { name: 'Choose File...' }).click()]); await p.setFiles({ name: 'Side A.wav', mimeType: 'audio/wav', buffer: b }); await expect(w.locator('.hint')).toContainText('Side A.wav, '); };

test('Analog Recorder: a file becomes named tracks in My Music', async ({ page }) => {
  await desk(page); await launch(page, 'analog'); const w = page.locator(W); await load(page, w); await expect(w.locator('.led')).toHaveText('0:18'); await next(w); await expect(w.locator('.an-row')).toHaveCount(3); await expect(w.getByLabel('Album:')).toHaveValue('Side A');
  await w.getByRole('button', { name: 'Join Next' }).click(); await expect(w.locator('.an-row')).toHaveCount(2); const box = await w.locator('.an-wave').boundingBox(); await page.mouse.click(box.x + box.width * (5 / 18), box.y + 40); await w.getByRole('button', { name: 'Split Here' }).click(); await expect(w.locator('.an-row')).toHaveCount(3);
  await w.getByLabel('Name of track 1').fill('Morning: one'); await w.getByLabel('Artist:').fill('The Tests'); await w.getByRole('button', { name: 'Play', exact: true }).click(); await expect(w.getByRole('button', { name: 'Stop' })).toBeVisible(); await w.getByRole('button', { name: 'Stop' }).click(); await expect(w.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await next(w); await w.getByRole('button', { name: 'Play After' }).click(); await expect(w.locator('.hint')).toContainText('Playing it cleaned'); await w.getByRole('button', { name: 'Stop' }).click(); await expect(w.locator('.hint')).toBeEmpty(); await next(w); await next(w); await expect(w).toContainText('My Music\\Side A');
  const got = await page.evaluate(() => { const v = XP.os.vfs, f = v.childNamed('music', 'Side A'); return v.children(f.id).map((n) => [n.name, n.content.slice(0, 22)]); }); expect(got.length).toBe(3); expect(got[0][0]).toMatch(/^01 The Tests - Morning.*one\.wav$/); expect(got[0][1]).toBe('data:audio/wav;base64,');
  await w.getByRole('button', { name: 'Finish' }).click(); await expect(w).toHaveCount(0); await expect(page.locator('.window[data-app="media"]')).toContainText('Morning');
});

test('Analog Recorder: records from the microphone, turns it off again, and asks before throwing it away', async ({ page }) => {
  await desk(page); await page.evaluate(() => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (o) => { const s = await g(o); window.mic = s.getTracks()[0]; return s; }; });
  await launch(page, 'analog'); const w = page.locator(W); await next(w); await next(w); await expect(w.getByRole('alert')).toHaveText('Record something first.'); await w.getByRole('button', { name: 'Start Recording' }).click(); await expect(w.getByRole('button', { name: 'Stop Recording' })).toBeVisible(); await page.waitForTimeout(1600);
  await next(w); await expect(w.locator('.an-row').first()).toBeVisible(); expect(await page.evaluate(() => window.mic.readyState)).toBe('ended'); await w.getByRole('button', { name: 'Cancel' }).click(); const ask = page.locator('.window.dialog'); await expect(ask).toContainText('without saving'); await ask.getByRole('button', { name: 'No' }).click(); await expect(w).toBeVisible(); await w.getByRole('button', { name: 'Cancel' }).click(); await ask.getByRole('button', { name: 'Yes' }).click(); await expect(w).toHaveCount(0);
});

test('Analog Recorder: long recordings go to the real computer', async ({ page }) => {
  await desk(page); await launch(page, 'analog'); const w = page.locator(W); await load(page, w, 32); await next(w); await expect(w.locator('.an-row')).toHaveCount(32); await next(w); await next(w); await next(w); await expect(w.getByRole('alert')).toContainText('has room for 2 minutes'); expect(await page.evaluate(() => !!XP.os.vfs.childNamed('music', 'Side A'))).toBe(false);
  await w.getByRole('button', { name: 'Back' }).click(); await w.getByRole('button', { name: 'Back' }).click(); for (let i = 0; i < 31; i++) await w.getByRole('button', { name: 'Join Next' }).click(); await next(w); await next(w); await w.getByLabel(/On your own computer/).check(); const [d] = await Promise.all([page.waitForEvent('download'), next(w)]); expect(d.suggestedFilename()).toBe('01 Track 1.wav'); await expect(w).toContainText('with your other downloads');
});
