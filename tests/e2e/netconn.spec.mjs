import { test, expect, desk, launch, menu } from './helpers.mjs';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const nc = (page) => page.locator('.window[data-app="netconn"]');

test('Network Connections: status, repair and what shows when the connection drops', async ({ page, context }) => {
  await desk(page); await launch(page, 'control'); await page.evaluate(() => { XP.launch('netconn'); }); const w = nc(page), lan = w.getByRole('option', { name: /Local Area Connection/ });
  await expect(lan).toContainText('Connected'); await expect(w.getByRole('option')).toHaveCount(2);
  const asked = page.waitForRequest((r) => r.method() === 'HEAD'); await w.getByRole('button', { name: 'Repair this connection' }).click(); await asked;
  await expect(page.getByText(/got an answer in \d+ ms/)).toBeVisible(); await page.getByRole('button', { name: 'OK' }).click();
  await lan.dblclick(); await expect(page.locator('.window[data-app="netstatus"]')).toBeVisible(); await page.keyboard.press('Escape');
  await context.setOffline(true); await expect(lan).toContainText('Not connected'); await context.setOffline(false); await expect(lan).toContainText('Connected');
});

test('Network Connections: a double click opens an item that was not selected', async ({ page }) => { await desk(page); await launch(page, 'netconn'); await nc(page).getByRole('option', { name: /New Connection Wizard/ }).dblclick(); await expect(page.locator('.window[data-app="newconn"]')).toBeVisible(); });

test('Network Connections: a repair that gets no answer says so', async ({ page }) => {
  await desk(page); await launch(page, 'netconn'); await page.evaluate(() => { globalThis.fetch = () => Promise.reject(new TypeError('no')); }); await menu(page, 'File', 'Repair'); await expect(page.getByText(/could not reach 127\.0\.0\.1/)).toBeVisible();
});

test('Network Connections lists saved HyperTerminal sessions and starts the wizard', async ({ page }) => {
  await desk(page); await launch(page, 'netconn'); const w = nc(page);
  await page.evaluate(() => { XP.os.vfs.create('documents', { name: 'Board.ht', type: 'file', content: '{}' }); }); const o = w.getByRole('option', { name: /Board/ }); await expect(o).toBeVisible(); await o.click(); await expect(w.getByText('In My Documents')).toBeVisible();
  await page.keyboard.press('End'); await expect(w.getByRole('option', { name: /New Connection Wizard/ })).toHaveAttribute('aria-selected', 'true'); await page.keyboard.press('Enter');
  const z = page.locator('.window[data-app="newconn"]'); await z.getByRole('button', { name: 'Next' }).click(); await z.getByLabel(/Connect to a network place/).check(); await z.getByRole('button', { name: 'Next' }).click(); await z.getByRole('button', { name: 'Finish' }).click();
  await expect(z).toHaveCount(0); await expect(page.locator('.window[data-app="addplace"]')).toBeVisible();
});

const pic = (page) => page.locator('.wp-page img'), size = (page) => page.evaluate(() => XP.os.wm.active.debug.doc().flatMap((p) => p.runs).filter((r) => r.pic).map((r) => [r.pic.w, r.pic.h]));
/** A document with one 100 by 50 picture between two words. */
const withPicture = async (page) => {
  const id = await page.evaluate(async (src) => { const m = await import('/js/core/rtf.js'); return XP.os.vfs.create('documents', { name: 'Pic.rtf', type: 'file', content: m.toRtf([m.paragraph([m.run('one '), m.picture(src, 100, 50), m.run(' two')])]) }).id; }, PNG);
  await launch(page, 'wordpad', { file: id }); await expect(pic(page)).toBeVisible(); return id;
};

test('WordPad: a picture goes in from My Pictures and is still there after a save and an open', async ({ page }) => {
  await desk(page); await launch(page, 'wordpad'); const p = page.locator('.wp-page'); await p.click(); await page.keyboard.type('Before '); await menu(page, 'Insert', 'Picture...');
  const d = page.locator('.window.active'); for (let i = 0; i < 2; i++) await d.getByRole('listbox').getByRole('option').first().dblclick();
  await expect(pic(page)).toHaveCount(1); await page.keyboard.type('after'); await expect(p).toContainText('Before after'); const [[w, h]] = await size(page); expect(w).toBeLessThanOrEqual(576); expect(h).toBeGreaterThan(20);
  await page.keyboard.press('Control+s'); const s = page.locator('.window.active'); await s.getByLabel('File name:').fill('With picture'); await s.getByRole('button', { name: 'Save' }).click(); await expect(page.locator('.window[data-app="wordpad"] h2')).toContainText('With picture.rtf');
  const id = await page.evaluate(() => XP.os.vfs.children('documents').find((n) => n.name === 'With picture.rtf').id); expect(await page.evaluate((i) => XP.os.vfs.get(i).content.includes('\\pict'), id)).toBe(true);
  await page.evaluate(() => { XP.os.wm.active.close(); }); await launch(page, 'wordpad', { file: id }); await expect(pic(page)).toBeVisible(); expect(await size(page)).toEqual([[w, h]]); expect(await pic(page).evaluate((i) => i.naturalWidth)).toBeGreaterThan(20);
});

test('WordPad: a picture is resized by its corner, by a side and in Object Properties, and Undo takes it back', async ({ page }) => {
  await desk(page); await withPicture(page); const w = page.locator('.window[data-app="wordpad"]'); await expect(w.locator('.wp-frame')).toBeHidden(); await pic(page).click(); await expect(w.locator('.wp-frame')).toBeVisible();
  const drag = async (k, dx, dy) => { const b = await w.locator(`.wp-frame .${k}`).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up(); };
  await drag('se', 100, 10); expect(await size(page)).toEqual([[200, 100]]); await drag('e', -50, 30); expect(await size(page)).toEqual([[150, 100]]);
  await page.keyboard.press('Control+z'); expect(await size(page)).toEqual([[200, 100]]); await pic(page).click(); await page.keyboard.press('Alt+Enter');
  const d = page.locator('.window.active'); await d.getByLabel('Width:').fill('1'); await expect(d.getByLabel('Height:')).toHaveValue('0.5'); await d.getByRole('button', { name: 'OK' }).click(); expect(await size(page)).toEqual([[96, 48]]);
  await pic(page).click(); await page.keyboard.press('Delete'); await expect(pic(page)).toHaveCount(0); await expect(page.locator('.wp-page')).toContainText('one'); await expect(w.locator('.wp-frame')).toBeHidden();
});

test('WordPad: a picture can be cut and pasted, pasted from elsewhere, and is dropped from plain text only after a warning', async ({ page }) => {
  await desk(page); await withPicture(page); await pic(page).click(); await page.keyboard.press('Control+x'); await expect(pic(page)).toHaveCount(0); await page.keyboard.press('Control+End'); await page.keyboard.press('Control+v'); await expect(pic(page)).toHaveCount(1); expect(await size(page)).toEqual([[100, 50]]);
  await page.evaluate(async (src) => { const b = await (await fetch(src)).blob(), dt = new DataTransfer(); dt.items.add(new File([b], 'x.png', { type: 'image/png' })); document.querySelector('.wp-page').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, PNG); await expect(pic(page)).toHaveCount(2);
  await menu(page, 'File', 'Save As...'); const s = page.locator('.window.active'); await s.getByLabel('File name:').fill('Plain.txt'); await s.getByLabel('Files of type:').selectOption({ index: 1 }); await s.getByRole('button', { name: 'Save' }).click(); await expect(page.getByText(/will remove all formatting/)).toBeVisible();
});

test('WordPad on a phone: a picture fits the page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 }); await desk(page); const id = await page.evaluate(async (src) => { const m = await import('/js/core/rtf.js'); return XP.os.vfs.create('documents', { name: 'Wide.rtf', type: 'file', content: m.toRtf([m.paragraph([m.picture(src, 900, 300)])]) }).id; }, PNG);
  await launch(page, 'wordpad', { file: id }); await expect(pic(page)).toBeVisible(); expect(await page.locator('.wp-page').evaluate((p) => p.scrollWidth - p.clientWidth)).toBe(0); expect(await pic(page).evaluate((i) => Math.round(i.offsetWidth / i.offsetHeight))).toBe(3); expect(await size(page)).toEqual([[900, 300]]);
});
