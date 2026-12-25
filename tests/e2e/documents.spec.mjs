import { test, expect, desk, launch, menu } from './helpers.mjs';

const doc = (page) => page.evaluate(() => XP.os.wm.active.debug.doc());
test('WordPad: format, save as rich text, reopen the same', async ({ page }) => {
  await desk(page); await launch(page, 'wordpad'); const p = page.locator('.wp-page'); await p.click();
  await page.keyboard.press('Control+b'); await page.keyboard.type('Bold'); await page.keyboard.press('Control+b'); await page.keyboard.type(' plain'); await page.keyboard.press('Enter'); await page.getByRole('button', { name: 'Center' }).click(); await page.getByLabel('Font size').selectOption('24'); await page.getByLabel('Font', { exact: true }).selectOption('Georgia'); await page.keyboard.type('Big <b>');
  const want = await doc(page); expect(want.map((x) => [x.align, x.runs.map((r) => [r.text, r.b, r.size, r.font])])).toEqual([['left', [['Bold', true, 10, 'Arial'], [' plain', false, 10, 'Arial']]], ['center', [['Big <b>', false, 24, 'Georgia']]]]);
  await page.keyboard.press('Control+s'); await page.locator('.window.active input[type="text"]').fill('Letter'); await page.keyboard.press('Enter'); await expect(page.locator('section.window.active')).toContainText('Letter.rtf - WordPad');
  const id = await page.evaluate(() => { const n = XP.os.vfs.childNamed('documents', 'Letter.rtf'); return n.content.startsWith('{\\rtf1') && n.id; }); expect(id).toBeTruthy();
  await page.keyboard.press('Alt+F4'); await expect(page.locator('.wp-page')).toHaveCount(0); await page.evaluate((i) => XP.os.files.open(XP.os.vfs.get(i)), id); await expect(page.locator('.wp-page')).toContainText('Big <b>'); expect(await doc(page)).toEqual(want);
});
test('WordPad: undo, bullets, find, plain text warning, unsaved changes', async ({ page }) => {
  await desk(page); await launch(page, 'wordpad', { file: 'readme' }); await expect(page.locator('.wp-page')).toContainText('Welcome to Windows'); expect(await page.evaluate(() => XP.os.wm.active.unsaved())).toBe(false);
  await page.locator('.wp-page').click(); await page.keyboard.press('Control+f'); await page.locator('.window.active input').fill('emulsion'); await page.keyboard.press('Enter'); await expect.poll(() => page.evaluate(() => getSelection().toString())).toBe('Emulsion');
  await page.keyboard.press('Control+b'); expect(await page.evaluate(() => XP.os.wm.active.unsaved())).toBe(true); await page.keyboard.press('Control+z'); expect(await page.evaluate(() => XP.os.wm.active.unsaved())).toBe(false);
  await menu(page, 'Format', 'Bullet Style'); expect((await doc(page)).filter((x) => x.bullet)).toHaveLength(1); await page.keyboard.press('Control+s'); await expect(page.locator('.window.active')).toContainText('remove all formatting'); await page.getByRole('button', { name: 'Yes' }).click(); await expect(page.locator('.dialog-form, .message-main')).toHaveCount(0);
  await page.locator('.wp-page').click(); await page.keyboard.type('x'); await page.keyboard.press('Alt+F4'); await expect(page.locator('.window.active')).toContainText('Do you want to save the changes?'); await page.getByRole('button', { name: 'No', exact: true }).click(); await expect(page.locator('.wp-page')).toHaveCount(0);
});
test('Picture viewer: open a sample, step, zoom, turn, slide show, edit', async ({ page }) => {
  await desk(page); await page.evaluate(() => XP.os.files.open(XP.os.vfs.get('pic-meadow'))); const w = page.locator('section.window.active'), img = page.locator('.pv-stage img'); await expect(w).toContainText('Meadow.webp - Windows Picture and Fax Viewer'); await expect(img).toBeVisible();
  const box = await img.boundingBox(), stage = await page.locator('.pv-stage').boundingBox(); expect(box.width).toBeLessThanOrEqual(stage.width); await page.keyboard.press('+'); await expect.poll(async () => (await img.boundingBox()).width).toBeGreaterThan(box.width * 1.2);
  await page.getByRole('button', { name: 'Best Fit' }).click(); await page.getByRole('button', { name: 'Rotate Clockwise' }).click(); const t = await img.boundingBox(); expect(t.height).toBeGreaterThan(t.width); expect(t.x).toBeGreaterThanOrEqual(stage.x - 1); expect(t.y + t.height).toBeLessThanOrEqual(stage.y + stage.height + 1); expect(t.y).toBeGreaterThanOrEqual(stage.y - 1);
  await page.locator('.pv-stage').focus(); await page.keyboard.press('ArrowRight'); await expect(w).not.toContainText('Meadow.webp'); await page.keyboard.press('ArrowLeft'); await expect(w).toContainText('Meadow.webp');
  await page.keyboard.press('F11'); await expect(page.locator('.pv-show')).toBeVisible(); const a = await page.locator('.pv-show img').getAttribute('src'); await page.keyboard.press('ArrowRight'); expect(await page.locator('.pv-show img').getAttribute('src')).not.toBe(a); await page.keyboard.press('Escape'); await expect(page.locator('.pv-show')).toHaveCount(0);
  await page.keyboard.press('Control+e'); await expect(page.locator('.paint-canvas')).toBeVisible(); await expect.poll(() => page.locator('.paint-canvas').evaluate((c) => c.width)).toBeGreaterThan(600);
});
test('Picture viewer: deleting moves on and can be undone from the Recycle Bin', async ({ page }) => {
  await desk(page); await launch(page, 'viewer', { file: 'pic-golden' }); await expect(page.locator('.pv-stage img')).toBeVisible(); await page.getByRole('button', { name: 'Delete' }).click(); await page.getByRole('button', { name: 'Yes' }).click(); await expect(page.locator('section.window.active')).not.toContainText('Golden Hour'); expect(await page.evaluate(() => XP.os.vfs.get('pic-golden').parent)).toBe('trash');
});
test('Character Map: search, select, copy, keyboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await desk(page); await launch(page, 'charmap'); const w = page.locator('section.window.active'); await page.locator('.cm-grid').focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await expect(w).toContainText('U+0036: Digit Six'); await page.keyboard.press('Enter');
  await page.getByLabel('Search for a character').fill('heart'); await expect(page.locator('.cm-grid span')).toHaveCount(1); await page.locator('.cm-grid span').dblclick(); await expect(page.getByLabel('Characters to copy')).toHaveValue('6\u2665'); await page.getByRole('button', { name: 'Copy' }).click(); await expect(w).toContainText('Copied'); expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('6\u2665');
});
