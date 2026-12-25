import { test, expect, desk, launch, menu } from './helpers.mjs';

const clips = (page) => page.locator('.mm-clip');
const pixel = (page) => page.evaluate(() => { const c = document.querySelector('.mm-preview canvas'), o = document.createElement('canvas'), x = o.getContext('2d', { willReadFrequently: true }); o.width = o.height = 1; x.drawImage(c, c.width / 2, c.height * 0.8, 1, 1, 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [...d].slice(0, 3); });

test('Movie Maker: storyboard, effects, transitions, titles, undo, save and reopen', async ({ page }) => {
  await desk(page); await launch(page, 'moviemaker'); await expect(page.locator('.mm-item')).toHaveCount(3); await page.locator('.mm-item', { hasText: 'Meadow' }).dblclick(); await page.locator('.mm-item', { hasText: 'Golden' }).dblclick(); await expect(clips(page)).toHaveCount(2);
  await clips(page).first().click(); await expect.poll(async () => { const [r, g, b] = await pixel(page); return g > r && g > b; }).toBe(true); await page.getByRole('button', { name: 'View video effects' }).click(); await page.getByRole('option', { name: 'Grayscale' }).dblclick(); await expect.poll(async () => { const [r, g, b] = await pixel(page); return Math.max(r, g, b) - Math.min(r, g, b); }).toBeLessThan(4);
  await page.locator('.mm-join').click(); await page.getByRole('option', { name: 'Circle' }).dblclick(); await expect(page.locator('.mm-join')).toHaveClass(/on/); await expect(page.locator('.window.active .statusbar')).toContainText('2 clips, 0:09'); await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Make titles' }).click(); await page.getByRole('menuitem', { name: 'Title at the beginning' }).click(); await page.locator('.window.active input[type="text"]').fill('Summer'); await page.keyboard.press('Enter'); await expect(clips(page)).toHaveCount(3); await expect(clips(page).first()).toContainText('Summer');
  await page.locator('.mm-board').focus(); await page.keyboard.press('Alt+ArrowRight'); await expect(clips(page).nth(1)).toContainText('Summer'); await page.keyboard.press('Control+z'); await expect(clips(page).first()).toContainText('Summer'); await page.keyboard.press('Control+z'); await expect(clips(page)).toHaveCount(2); await page.keyboard.press('Control+y'); await expect(clips(page)).toHaveCount(3);
  await page.keyboard.press('Control+s'); await page.locator('.window.active').getByRole('button', { name: 'Save', exact: true }).click(); await expect(page.locator('.window.active .title-text')).toHaveText('My Movie - Windows Movie Maker');
  await page.evaluate(() => { XP.os.wm.active.close(); }); await expect(page.locator('.mm')).toHaveCount(0); await page.evaluate(() => XP.os.files.open(XP.os.vfs.children('documents').find((n) => n.name === 'My Movie.mswmm'))); await expect(clips(page)).toHaveCount(3);
});

test('Movie Maker: dragging a picture onto the storyboard adds it there', async ({ page }) => {
  await desk(page); await launch(page, 'moviemaker'); await page.locator('.mm-item', { hasText: 'Meadow' }).dblclick(); await page.locator('.mm-item', { hasText: 'Clear Night' }).dragTo(clips(page).first(), { targetPosition: { x: 10, y: 30 } }); await expect(clips(page)).toHaveCount(2); await expect(clips(page).first()).toContainText('Clear Night');
});

test('Movie Maker: a finished movie is a real video with sound and the right length', async ({ page }) => {
  await desk(page); await launch(page, 'moviemaker'); await page.locator('.mm-item').first().dblclick(); await page.getByLabel('Clip length:').fill('3'); await page.keyboard.press('Tab'); await page.getByLabel('Music:').selectOption('golden-hour');
  const wait = page.waitForEvent('download', { timeout: 20000 }); await page.getByRole('button', { name: 'Save to my computer' }).click(); await expect(page.locator('.mm-saving')).toBeVisible(); const file = await wait; expect(file.suggestedFilename()).toMatch(/^Untitled\.(webm|mp4)$/); await expect(page.locator('.mm-saving')).toHaveCount(0);
  const { readFile } = await import('node:fs/promises'), data = (await readFile(await file.path())).toString('base64');
  const got = await page.evaluate(async (d) => { const bytes = Uint8Array.from(atob(d), (c) => c.charCodeAt(0)), v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(new Blob([bytes])); await new Promise((r, x) => { v.onloadeddata = r; v.onerror = () => x(new Error('unreadable')); }); v.currentTime = 1e6; await new Promise((r) => { v.onseeked = r; }); const sound = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes.buffer.slice(0)); let loud = 0; for (const s of sound.getChannelData(0)) loud = Math.max(loud, Math.abs(s)); return { w: v.videoWidth, h: v.videoHeight, end: v.currentTime, loud }; }, data);
  expect([got.w, got.h]).toEqual([960, 540]); expect(got.end).toBeGreaterThan(2.3); expect(got.end).toBeLessThan(4.5); expect(got.loud).toBeGreaterThan(0.01);
});

test('Movie Maker: saving can be canceled, and AutoMovie fills the storyboard', async ({ page }) => {
  await desk(page); await launch(page, 'moviemaker'); await menu(page, 'Tools', 'AutoMovie'); await expect(clips(page)).toHaveCount(4); await page.getByRole('button', { name: 'Save to my computer' }).click(); await page.locator('.mm-saving').getByRole('button', { name: 'Cancel' }).click(); await expect(page.locator('.mm-saving')).toHaveCount(0); await expect(page.locator('.window.active .statusbar')).toContainText('canceled');
});
