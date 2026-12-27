import { test, expect, desk, launch } from './helpers.mjs';
const connect = async (page) => { await launch(page, 'remote'); await page.getByRole('button', { name: 'Connect', exact: true }).click(); return page.locator('.window[data-app="remotepc"]'); };

test('Remote Desktop Connection: only WIN98 answers, and it opens at the size that was chosen', async ({ page }) => {
  await desk(page); await launch(page, 'remote'); const w = page.locator('.window[data-app="remote"]'); await w.getByLabel('Computer:').fill('server7'); await page.keyboard.press('Enter'); await expect(page.locator('.window.dialog')).toContainText('"server7" could not be found'); await page.keyboard.press('Enter');
  await w.getByRole('button', { name: 'Options >>' }).click(); await w.getByRole('slider').focus(); await page.keyboard.press('ArrowLeft'); await expect(w.locator('output')).toHaveText('640 by 480 pixels'); await w.getByLabel('Computer:').fill('win98'); await page.keyboard.press('Enter'); await expect(w).toHaveCount(0);
  const r = page.locator('.window[data-app="remotepc"]'), f = page.frameLocator('.rd-stage iframe'); await expect(f.locator('.start-btn')).toBeVisible(); const box = await r.locator('.rd-stage').boundingBox(); expect([Math.round(box.width), Math.round(box.height)]).toEqual([640, 480]); expect(await page.evaluate(() => XP.os.settings.get('remote').size)).toBe(0);
});

test('The Windows 98 desktop works, loads nothing from elsewhere, and shows no phone number', async ({ page }) => {
  const asked = []; page.on('request', (q) => { if (!q.url().startsWith('http://127.0.0.1') && !/^(data|blob|about):/.test(q.url())) asked.push(q.url()); });
  await desk(page); const r = await connect(page), f = page.frameLocator('.rd-stage iframe'); await f.locator('.start-btn').click(); await expect(f.locator('.start-menu')).toBeVisible(); await f.locator('.start-item', { hasText: 'Resume.doc' }).click(); const cv = f.locator('#window-resume'); await expect(cv).toBeVisible(); await expect(cv).toContainText('University of Maryland');
  expect(await f.locator('body').innerHTML()).not.toMatch(/\d{3}[-. )]+\d{3}[-. ]+\d{4}/); await cv.getByText('ile > Print').click(); await expect(f.getByRole('alertdialog')).toContainText('no printer'); await f.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click(); await expect(f.getByRole('alertdialog')).toHaveCount(0);
  expect(await f.locator('img').evaluateAll((l) => l.filter((i) => !i.complete || !i.naturalWidth).length)).toBe(0); expect(asked).toEqual([]);
  // The frame is a page of its own: it cannot see this desktop or its storage.
  expect(await f.locator('body').evaluate(() => { try { return parent.document ? 'reached' : ''; } catch { return 'closed'; } })).toBe('closed');
  await cv.getByRole('link', { name: /@/ }).click(); await expect(page.locator('.window[data-app="contact"]')).toBeVisible(); await expect(r).toHaveCount(1);
});

test('Remote Desktop: full screen has a connection bar, and a lost connection can be tried again', { annotation: { type: 'expects-console' } }, async ({ page }) => {
  await desk(page); await page.evaluate(() => XP.os.settings.set('remote', { size: 3, sound: 'none' })); let down = true; await page.route('**/windows98.html', (x) => (down ? x.abort() : x.continue())); const r = await connect(page); await expect(r.getByRole('alert')).toContainText('could not be made'); down = false; await r.getByRole('button', { name: 'Try Again' }).click();
  const f = page.frameLocator('.rd-stage iframe'); await expect(f.locator('.start-btn')).toBeVisible(); await expect(r.locator('.titlebar')).toBeHidden(); const bar = r.getByRole('toolbar', { name: 'Connection' }); await bar.getByRole('button', { name: 'Leave full screen' }).click(); await expect(r.locator('.titlebar')).toBeVisible(); await expect(bar).toBeHidden();
  await f.locator('.start-btn').click(); await page.keyboard.press('F11'); await expect(bar).toBeVisible(); await bar.getByRole('button', { name: 'Disconnect' }).click(); await expect(r).toHaveCount(0);
});
