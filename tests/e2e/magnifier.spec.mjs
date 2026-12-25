import { test, expect, desk, launch } from './helpers.mjs';

const view = (page, fn, arg) => page.locator('.magnifier iframe').evaluate((f, [src, a]) => new Function('doc', 'arg', 'frame', `return (${src})(doc, arg, frame)`)(f.contentDocument, a, f), [fn.toString(), arg]);

const front = (page) => page.evaluate(() => XP.os.wm.windows.find((w) => w.appId === 'magnifier').focus());

test('Magnifier shows a live, enlarged copy of what the mouse points at', async ({ page }) => {
  await desk(page); const before = (await page.locator('#desktop').boundingBox()).height; const win = await launch(page, 'magnifier');
  const strip = await page.locator('.magnifier').boundingBox(), area = await page.locator('#desktop').boundingBox(); expect(strip.y).toBe(0); expect(area.y).toBeCloseTo(strip.height, 0); expect(area.height).toBeCloseTo(before - strip.height, 0);
  const box = await win.boundingBox(); expect(box.y).toBeGreaterThanOrEqual(strip.height); expect(box.y + box.height).toBeLessThanOrEqual(area.y + area.height + 1);
  await launch(page, 'notepad'); await page.keyboard.type('Read me'); await expect.poll(() => view(page, (doc) => doc.querySelector('.notepad-area')?.value)).toBe('Read me');
  const item = page.locator('#icons .fv-item', { hasText: 'Resume' }), at = await item.boundingBox(); await page.mouse.move(at.x + 20, at.y + 20);
  const seen = async () => view(page, (doc, [x, y], frame) => { const m = new DOMMatrix(getComputedStyle(frame).transform); return [m.a, y * m.d + m.f, x * m.a + m.e]; }, [at.x + 20, at.y + 20]);
  await expect.poll(async () => { const [z, y] = await seen(); return z === 2 && y > 0 && y < strip.height; }).toBe(true);
  expect(await view(page, (doc, [x, y]) => doc.elementFromPoint(x, y) !== null, [5, 5])).toBe(true);
  await front(page); const dialog = page.locator('section.window.active'); await dialog.getByLabel('Magnification level:').selectOption('4'); await expect.poll(async () => (await seen())[0]).toBe(4);
  await dialog.getByLabel('Invert colors').check(); await expect(page.locator('.magnifier')).toHaveClass(/invert/);
});
test('Magnifier follows typing and the keyboard, can be resized, and puts everything back', async ({ page }) => {
  await desk(page); const full = (await page.locator('#desktop').boundingBox()).height; await launch(page, 'magnifier'); await launch(page, 'notepad');
  const shift = () => page.locator('.magnifier iframe').evaluate((f) => new DOMMatrix(getComputedStyle(f).transform).f);
  await page.keyboard.type('a'); await page.waitForTimeout(200); const top = await shift(); await page.keyboard.type('\n\n\n\n\n\n\n\nlow'); await expect.poll(async () => top - (await shift())).toBeGreaterThan(100);
  const edge = page.locator('.mag-edge'), b = await edge.boundingBox(); await page.mouse.move(400, b.y + 2); await page.mouse.down(); await page.mouse.move(400, 230, { steps: 4 }); await page.mouse.up(); expect((await page.locator('.magnifier').boundingBox()).height).toBeCloseTo(230, 0);
  await edge.focus(); await page.keyboard.press('ArrowUp'); expect((await page.locator('.magnifier').boundingBox()).height).toBeCloseTo(220, 0);
  await front(page); const win = page.locator('section.window.active'); await win.getByLabel('Show Magnifier').uncheck(); await expect(page.locator('.magnifier')).toHaveCount(0); await win.getByLabel('Show Magnifier').check(); await expect(page.locator('.magnifier')).toHaveCount(1);
  await win.getByRole('button', { name: 'Exit' }).click(); await expect(page.locator('.magnifier')).toHaveCount(0); expect((await page.locator('#desktop').boundingBox()).height).toBe(full);
});
test('with Magnifier open, menus stay below it, windows still drag, and pictures and games show in it', async ({ page }) => {
  await desk(page); await launch(page, 'magnifier'); const h = (await page.locator('.magnifier').boundingBox()).height;
  await page.locator('#start-button').click(); expect((await page.locator('.start-menu').boundingBox()).y).toBeGreaterThanOrEqual(h - 1); await page.locator('.sm-all').click(); for (const m of await page.locator('.menu').all()) expect((await m.boundingBox()).y).toBeGreaterThanOrEqual(h - 1); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  const w = await launch(page, 'orbit'), bar = w.locator('.titlebar'), b = await bar.boundingBox(); await page.mouse.move(b.x + 120, b.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 180, b.y + 30, { steps: 5 }); await page.mouse.up(); const c = await bar.boundingBox(); expect(c.x - b.x).toBeCloseTo(60, 0);
  await expect.poll(() => view(page, (doc) => { const cv = doc.querySelector('.pb-canvas'); if (!cv?.width) return false; const d = cv.getContext('2d').getImageData(cv.width / 2, cv.height / 2, 1, 1).data; return d[3] > 0; })).toBe(true);
});
test('Magnifier fits a phone', async ({ browser, baseURL }) => { const c = await browser.newContext({ baseURL, viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }), page = await c.newPage(); await page.goto('/?boot=skip&open=magnifier'); await expect(page.locator('.magnifier')).toBeVisible(); await expect(page.locator('.window.active').getByRole('button', { name: 'Exit' })).toBeInViewport({ ratio: 1 }); await c.close(); });
