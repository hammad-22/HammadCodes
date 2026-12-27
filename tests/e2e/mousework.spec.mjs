import { test, expect, desk, launch, menu } from './helpers.mjs';

const set = (page, all) => page.evaluate((o) => { for (const k in o) XP.os.settings.set(k, o[k]); }, all);
const title = (page) => page.locator('.window.active .titlebar').boundingBox();

test('Mouse Properties: double-click speed, ClickLock and wheel settings are tried, applied and kept', async ({ page }) => {
  await desk(page); const w = await launch(page, 'mouse'), folder = w.getByRole('button', { name: 'Test folder' }); await folder.dblclick(); await expect(folder).toHaveAttribute('data-open', 'true');
  await w.getByRole('slider', { name: 'Double-click speed' }).fill('900'); await folder.click(); await page.waitForTimeout(350); await folder.click(); await expect(folder).toHaveAttribute('data-open', 'true'); await expect(w.getByRole('slider', { name: 'Hold time' })).toBeDisabled(); await w.getByLabel('Turn on ClickLock').check(); await expect(w.getByRole('slider', { name: 'Hold time' })).toBeEnabled();
  await w.getByRole('tab', { name: 'Wheel' }).click(); await w.getByLabel('Lines for each notch').fill('9'); await w.getByRole('button', { name: 'OK' }).click(); expect(await page.evaluate(() => ['doubleClick', 'clickLock', 'wheelLines'].map((k) => XP.os.settings.get(k)))).toEqual([200, true, 9]);
});

test('Double-click speed: slow pairs open when it is slow, and do not when it is fast', async ({ page }) => {
  await desk(page); const at = await page.locator('#icons .fv-item', { hasText: 'My Computer' }).boundingBox(), x = at.x + at.width / 2, y = at.y + 20, twice = async (ms) => { await page.mouse.click(x, y); await page.waitForTimeout(ms); await page.mouse.click(x, y); };
  await set(page, { doubleClick: 900 }); await twice(600); await expect(page.locator('.window')).toHaveCount(1); await page.evaluate(() => XP.os.wm.active.close()); await expect(page.locator('.window')).toHaveCount(0);
  await set(page, { doubleClick: 200 }); await page.waitForTimeout(700); await page.mouse.click(x, y, { clickCount: 1 }); await page.waitForTimeout(300); await page.mouse.down({ clickCount: 2 }); await page.mouse.up({ clickCount: 2 }); await page.waitForTimeout(300); await expect(page.locator('.window')).toHaveCount(0); await page.waitForTimeout(500); await page.mouse.dblclick(x, y); await expect(page.locator('.window')).toHaveCount(1);
});

test('ClickLock: a held button stays down for a drag until the next click', async ({ page }) => {
  await desk(page); await set(page, { clickLock: true, clickLockTime: 300 }); await launch(page, 'notepad'); const a = await title(page), x = a.x + 150, y = a.y + 12;
  await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(450); await page.mouse.up(); await page.mouse.move(x + 40, y + 30, { steps: 4 }); await page.mouse.move(x + 80, y + 60, { steps: 4 }); await expect.poll(async () => Math.round((await title(page)).x - a.x)).toBe(80);
  await page.mouse.click(x + 80, y + 60); await page.mouse.move(x, y, { steps: 4 }); expect(Math.round((await title(page)).x - a.x)).toBe(80); await page.mouse.move(x + 80, y + 60); await page.mouse.down(); await page.mouse.move(x + 60, y + 60, { steps: 4 }); await page.mouse.up(); await expect.poll(async () => Math.round((await title(page)).x - a.x)).toBe(60);
});

test('Wheel: lines for each notch, and a screen at a time', async ({ page }) => {
  await desk(page); await launch(page, 'help'); const top = () => page.locator('.help-page').evaluate((e) => e.scrollTop), b = await page.locator('.help-page').boundingBox(); await page.locator('.help-page').evaluate((e) => { e.firstChild.style.paddingBottom = '4000px'; }); await page.mouse.move(b.x + 100, b.y + 100);
  await page.mouse.wheel(0, 100); await expect.poll(top).toBe(100); await set(page, { wheelLines: 9 }); await page.mouse.wheel(0, 100); await expect.poll(top).toBe(400); await set(page, { wheelScreen: true }); await page.mouse.wheel(0, 100); await expect.poll(top).toBeGreaterThan(400 + b.height * 0.8);
});

test('Media Player: plays a video of yours, keeps the frame on pause, changes speed and goes full screen', async ({ page }) => {
  await desk(page); const w = await launch(page, 'media'), state = () => page.evaluate(() => XP.os.wm.active.debug.state); const [c] = await Promise.all([page.waitForEvent('filechooser'), menu(page, 'File', 'Open from this')]); await c.setFiles('tests/fixtures/clip.webm');
  const v = w.locator('video.mp-video'); await expect(v).toBeVisible(); await expect.poll(() => v.evaluate((e) => e.currentTime)).toBeGreaterThan(0.3); await w.locator('.menubar-item', { hasText: 'Play' }).click(); await page.locator('.menu-item', { hasText: 'Play Speed' }).click(); await page.locator('.menu-item', { hasText: 'Slow' }).click(); expect(await v.evaluate((e) => e.playbackRate)).toBe(0.5);
  await w.getByRole('button', { name: 'Pause', exact: true }).click(); expect(await state()).toBe('paused'); await expect(v).toHaveCount(0); expect(await w.locator('.mp-stage canvas').evaluate((k) => k.getContext('2d').getImageData(k.width >> 1, k.height >> 1, 1, 1).data[0])).toBeGreaterThan(200);
  await w.getByRole('button', { name: 'Play', exact: true }).click(); await expect(v).toBeVisible(); await page.keyboard.press('Alt+Enter'); await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className)).toContain('mp-stage'); await page.evaluate(() => document.exitFullscreen()); await menu(page, 'Tools', 'Search for Media'); await expect(page.locator('.window.active')).toContainText('Pictures and music');
});

test('Switched buttons: the right one clicks, double-clicks, drags and selects, and the left one opens menus', async ({ page }) => {
  await desk(page); const w = await launch(page, 'mouse'); await w.getByLabel('Switch primary and secondary buttons').check(); await expect(w.getByLabel('Turn on ClickLock')).toBeDisabled(); await w.getByRole('button', { name: 'OK' }).click();
  const right = { button: 'right' }, computer = page.locator('#icons .fv-item', { hasText: 'My Computer' });
  await computer.click(); await expect(page.locator('.menu .menu-item').first()).toBeVisible(); await expect(page.locator('.window')).toHaveCount(0); await page.keyboard.press('Escape');
  await computer.click(right); await expect(computer).toHaveAttribute('aria-selected', 'true'); await expect(page.locator('.menu')).toHaveCount(0); await page.waitForTimeout(700);
  await computer.dblclick(right); await expect(page.locator('.window[data-app="explorer"]')).toHaveCount(1); await page.locator('.window[data-app="explorer"]').getByRole('button', { name: 'Close' }).click(right); await expect(page.locator('.window')).toHaveCount(0);
  await launch(page, 'notepad'); const a = await title(page); await page.mouse.move(a.x + 150, a.y + 12); await page.mouse.down(right); await page.mouse.move(a.x + 210, a.y + 52, { steps: 5 }); await page.mouse.up(right); expect(Math.round((await title(page)).x - a.x)).toBe(60);
  const text = page.locator('.window.active textarea'); await text.fill('left handed words'); const b = await text.boundingBox(); await page.mouse.move(b.x + 4, b.y + 10); await page.mouse.down(right); await page.mouse.move(b.x + 250, b.y + 10, { steps: 5 }); await page.mouse.up(right);
  expect(await text.evaluate((t) => t.value.slice(t.selectionStart, t.selectionEnd))).toBe('left handed words'); await expect(page.locator('.menu')).toHaveCount(0);
  await page.locator('#start-button').click(right); await expect(page.locator('#start-menu')).toBeVisible(); await page.keyboard.press('Escape');
  const m = await launch(page, 'mouse'); await m.getByLabel('Switch primary and secondary buttons').click(right); await expect(m.getByLabel('Switch primary and secondary buttons')).not.toBeChecked(); await m.getByRole('slider', { name: 'Double-click speed' }).click(right); await m.getByRole('button', { name: 'OK' }).click(right); await expect(page.locator('.window[data-app="mouse"]')).toHaveCount(0);
  await computer.click(right); await expect(page.locator('.menu .menu-item').first()).toBeVisible();
});
