import { test, expect, desk, launch } from './helpers.mjs';

const cur = (page, n) => page.evaluate((k) => document.documentElement.style.getPropertyValue(`--cur-${k}`), n);
const openMouse = async (page, tab) => { await launch(page, 'mouse', { tab }); return page.locator('.window[data-app="mouse"]'); };
/** A 16 by 16 .cur file, all red, with its hot spot at 5, 9. */
function curFile() {
  const b = Buffer.alloc(22 + 40 + 16 * 16 * 4 + 64); b.writeUInt16LE(2, 2); b.writeUInt16LE(1, 4); b[6] = 16; b[7] = 16; b.writeUInt16LE(5, 10); b.writeUInt16LE(9, 12); b.writeUInt32LE(b.length - 22, 14); b.writeUInt32LE(22, 18);
  b.writeUInt32LE(40, 22); b.writeInt32LE(16, 26); b.writeInt32LE(32, 30); b.writeUInt16LE(1, 34); b.writeUInt16LE(32, 36); for (let i = 0; i < 256; i++) b.writeUInt32LE(0xffff0000, 62 + i * 4); return b;
}

test('Mouse, Pointers: change one, save the scheme, and go back', async ({ page }) => {
  await desk(page); let w = await openMouse(page, 'pointers'); const row = (n) => w.getByRole('option', { name: n }); await row('Link Select').click(); await w.getByRole('button', { name: 'Browse' }).click(); await page.getByRole('button', { name: 'Help Select, Windows Black' }).click();
  await expect(w.getByLabel('Scheme', { exact: true }).locator('option:checked')).toHaveText('(not saved)'); await expect(w.getByRole('button', { name: 'Delete' })).toBeDisabled(); expect(await cur(page, 'hand')).toBe('');
  await w.getByRole('button', { name: 'Save As' }).click(); await page.getByLabel('Save this cursor scheme as:').fill('Mine'); await page.keyboard.press('Enter'); await w.getByRole('button', { name: 'Apply' }).click(); await expect.poll(() => cur(page, 'hand')).toMatch(/^url\(data:.* pointer$/); expect(await cur(page, 'arrow')).toMatch(/^url/);
  await row('Normal Select').click(); await w.getByRole('button', { name: 'Browse' }).click(); const [c] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'From this computer' }).click()]); await c.setFiles({ name: 'red.cur', mimeType: 'image/x-icon', buffer: curFile() });
  await w.getByLabel('Enable pointer shadow').check(); await w.getByRole('button', { name: 'OK' }).click(); await expect.poll(() => cur(page, 'arrow')).toMatch(/\) 5 9, default$/);
  await page.reload(); await page.waitForFunction(() => window.XP?.os.shell?.state === 'desktop'); await expect.poll(() => cur(page, 'arrow')).toMatch(/\) 5 9, default$/);
  w = await openMouse(page, 'pointers'); await w.getByLabel('Scheme', { exact: true }).selectOption('Mine'); await expect(w.getByRole('button', { name: 'Delete' })).toBeEnabled(); await w.getByRole('button', { name: 'Delete' }).click(); await page.getByRole('button', { name: 'Yes' }).click(); await expect(w.getByLabel('Scheme', { exact: true }).locator('option:checked')).toHaveText('Windows Default');
  await w.getByLabel('Enable pointer shadow').uncheck(); await w.getByRole('button', { name: 'OK' }).click(); await expect.poll(() => cur(page, 'arrow')).toBe(''); expect(await page.evaluate(() => XP.os.settings.get('pointerSchemes'))).toEqual([]);
});

test('Mouse, Pointer Options: hidden while typing, found with Ctrl, and trails of any length', async ({ page }) => {
  await desk(page); const w = await openMouse(page, 'options'); await expect(w.getByLabel('Trail length')).toBeDisabled(); await w.getByLabel('Display pointer trails').check(); await w.getByLabel('Trail length').fill('11'); await w.getByLabel('Show location of pointer').check(); await w.getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('.pointer-trail')).toHaveCount(11); await page.mouse.move(300, 200); const rings = page.locator('.pointer-find'); await page.keyboard.press('Control+b'); await expect(rings).toHaveCount(0); await page.keyboard.press('Control'); await expect(rings).toHaveCSS('left', '300px'); await expect(rings).toHaveCount(0);
  await launch(page, 'notepad'); await page.keyboard.type('hello'); const hidden = () => page.evaluate(() => 'typing' in document.documentElement.dataset); expect(await hidden()).toBe(true); await page.mouse.move(320, 260); expect(await hidden()).toBe(false);
  await page.evaluate(() => XP.os.settings.set('hideTyping', false)); await page.keyboard.type('more'); expect(await hidden()).toBe(false);
});
