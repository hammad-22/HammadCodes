import { test, expect, desk, launch } from './helpers.mjs';
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });
test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium has a pretend camera');
const cam = (page) => page.locator('.window[data-app="camera"]');
const next = (w) => w.getByRole('button', { name: 'Next' }).click();

test('Scanner and Camera Wizard: takes pictures, leaves out what is unticked, and turns the camera off', async ({ page }) => {
  await desk(page); await page.evaluate(() => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.lenses = []; navigator.mediaDevices.getUserMedia = async (o) => { const s = await g(o); window.lenses.push(...s.getTracks()); return s; }; });
  await launch(page, 'camera'); const w = cam(page), live = () => page.evaluate(() => window.lenses.map((t) => t.readyState)); await next(w);
  const take = w.getByRole('button', { name: 'Take Picture' }); await expect(take).toBeEnabled(); await expect(w.locator('.cam-wait')).toBeEmpty(); await next(w); await expect(w.getByRole('alert')).toHaveText(/Take at least one picture/);
  for (let i = 0; i < 3; i++) await take.click(); await expect(w.locator('.pw-pic')).toHaveCount(3); await w.locator('.pw-pic input').nth(1).uncheck(); await expect(w.locator('.hint')).toHaveText('2 of 3 pictures selected'); expect(await live()).toEqual(['live']);
  await next(w); expect(await live()).toEqual(['ended']);
  await w.getByLabel('Type a name for this group of pictures:').fill(''); await next(w); await expect(w.getByRole('alert')).toHaveText('Type a name for this group of pictures.'); await w.getByLabel('Type a name for this group of pictures:').fill('Desk: day'); await next(w);
  await expect(w).toContainText('2 pictures were copied to:'); await w.getByRole('button', { name: 'Finish' }).click(); await expect(w).toHaveCount(0);
  const got = await page.evaluate(() => { const v = XP.os.vfs, f = v.children('pictures').find((n) => n.type === 'folder' && n.name.startsWith('Desk')); return { name: f.name, files: v.children(f.id).map((n) => [n.name, n.content.slice(0, 22)]) }; });
  expect(got.files).toEqual([[`${got.name} 001.jpg`, 'data:image/jpeg;base64'], [`${got.name} 002.jpg`, 'data:image/jpeg;base64']]); await expect(page.locator('.window.active .title-text')).toHaveText(got.name);
});

test('Scanner and Camera Wizard: files from a device, a refused camera, and closing while it runs', async ({ page }) => {
  await desk(page); await launch(page, 'camera'); const w = cam(page); await w.getByLabel('Files on your computer, camera or phone').check(); await next(w); await expect(w.locator('.cam-stage')).toBeHidden();
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 40; c.getContext('2d').fillRect(0, 0, 30, 40); return c.toDataURL().split(',')[1]; });
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), w.getByRole('button', { name: 'Add Pictures...' }).click()]); await picker.setFiles([{ name: 'cat.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }, { name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('no') }]);
  await expect(w.locator('.pw-pic')).toHaveCount(1); await expect(w.getByRole('alert')).toHaveText('"bad.png" could not be read as a picture.');
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; }); await w.getByRole('button', { name: 'Back' }).click(); await w.getByLabel('A camera connected to your computer').check(); await next(w);
  await expect(w.locator('.cam-wait')).toHaveText('The camera is not available, or permission was not given.'); await expect(w.getByRole('button', { name: 'Take Picture' })).toBeDisabled(); await expect(w.locator('.pw-pic')).toHaveCount(0); await w.getByRole('button', { name: 'Cancel' }).click();
  await page.evaluate(() => { delete navigator.mediaDevices.getUserMedia; const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (o) => { const s = await g(o); window.lens = s.getTracks()[0]; return s; }; });
  await launch(page, 'camera'); await next(w); await expect(w.getByRole('button', { name: 'Take Picture' })).toBeEnabled(); await page.evaluate(() => XP.os.wm.windows.find((x) => x.appId === 'camera').close()); expect(await page.evaluate(() => window.lens.readyState)).toBe('ended');
});

test('Search Results: Back and Forward go through the searches, the Address bar goes places, and the companion hides', async ({ page }) => {
  await desk(page); await launch(page, 'search'); const w = page.locator('.window[data-app="search"]'), bar = w.getByRole('toolbar', { name: 'Navigation' }), name = w.getByLabel('All or part of the file name:'), go = async (q) => { await name.fill(q); await w.getByRole('button', { name: 'Search', exact: true }).click(); };
  await expect(bar.getByRole('button', { name: 'Back' })).toBeDisabled(); await go('*.txt'); const n = await w.locator('.fv-item').count(); expect(n).toBeGreaterThan(1); await w.getByRole('button', { name: 'Change the file name or keywords' }).click(); await go('Resume.doc'); await expect(w.locator('.fv-item')).toHaveCount(1);
  await bar.getByRole('button', { name: 'Back' }).click(); await expect(w.locator('.fv-item')).toHaveCount(n); await expect(bar.getByRole('button', { name: 'Back' })).toBeDisabled(); await page.keyboard.press('Alt+ArrowRight'); await expect(w.locator('.fv-item')).toHaveCount(1); await expect(bar.getByRole('button', { name: 'Forward' })).toBeDisabled();
  const pane = bar.getByRole('button', { name: 'Search Companion' }); await expect(pane).toHaveAttribute('aria-pressed', 'true'); await pane.click(); await expect(w.locator('.task-pane')).toBeHidden(); await pane.click(); await expect(w.locator('.task-pane')).toBeVisible();
  await w.getByLabel('Address').fill('My Pictures'); await page.keyboard.press('Enter'); await expect(page.locator('.window.active .title-text')).toHaveText('My Pictures'); await expect(w.getByLabel('Address')).toHaveValue('Search Results');
  await launch(page, 'fonts'); const f = page.locator('.window[data-app="fonts"]'); await f.getByRole('button', { name: 'Views' }).click(); await page.getByRole('menuitemradio', { name: 'List', exact: true }).click(); await expect(f.getByRole('listbox', { name: 'Fonts' })).toHaveClass(/list/); await expect(f.getByLabel('Address')).toHaveValue('Fonts');
});

test('Printers and Faxes: standard buttons, Address bar, views and status bar', async ({ page }) => {
  await desk(page); await launch(page, 'printers'); const w = page.locator('.window[data-app="printers"]'); await expect(w.locator('.statusbar')).toHaveText('1 object'); await expect(w.getByRole('button', { name: 'Back' })).toBeDisabled(); await w.getByRole('button', { name: 'Views' }).click(); await page.getByRole('menuitemradio', { name: 'Icons' }).click(); await expect(w.locator('.drives')).toHaveAttribute('data-view', 'icons');
  await w.getByLabel('Address').fill('nowhere at all'); await page.keyboard.press('Enter'); await expect(page.locator('.window.active')).toContainText('Windows cannot find "nowhere at all"'); await page.keyboard.press('Enter'); await w.getByRole('button', { name: 'Up' }).click(); await expect(page.locator('.window.active .title-text')).toHaveText('Control Panel');
});
