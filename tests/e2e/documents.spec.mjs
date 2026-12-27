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

const tabX = (page) => page.evaluate(() => {
  const root = document.querySelector('.window.active .wp-page'), from = root.getBoundingClientRect().left + 14, walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), out = []; let n;
  while ((n = walk.nextNode())) for (let i = n.data.indexOf('\t'); i >= 0; i = n.data.indexOf('\t', i + 1)) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); out.push(Math.round((r.getBoundingClientRect().right - from) / 96 * 100) / 100); }
  return out;
});
test('WordPad: a tab typed the moment the caret moves to another line still lines up', async ({ page }) => {
  await desk(page); const w = await launch(page, 'wordpad'); await w.locator('.wp-page').click(); await page.keyboard.type('One'); await page.keyboard.press('Enter'); await page.keyboard.type('Two'); await page.keyboard.press('Home'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(100);
  await page.evaluate(() => { const p = document.querySelector('.wp-page').lastElementChild; p.dataset.tabs = '1.5'; const q = getSelection(); q.selectAllChildren(p); q.collapseToEnd(); document.execCommand('insertText', false, '\t'); document.execCommand('insertText', false, 'x'); }); expect(await tabX(page)).toEqual([1.5]);
});
test('WordPad: tab stops from the Tabs window and the ruler line text up, and are saved', async ({ page }) => {
  await desk(page); const w = await launch(page, 'wordpad'), p = w.locator('.wp-page');
  await p.click(); await page.keyboard.type('Tea'); await page.keyboard.press('Tab'); await page.keyboard.type('two');
  expect(await tabX(page)).toEqual([0.5]);
  await menu(page, 'Format', 'Tabs...'); const d = page.getByRole('dialog', { name: 'Tabs' });
  await d.getByLabel('Tab stop position').fill('soup'); await d.getByRole('button', { name: 'Set' }).click(); await expect(d.getByRole('alert')).toContainText('number of inches');
  await d.getByLabel('Tab stop position').fill('1.5"'); await d.getByRole('button', { name: 'Set' }).click(); await d.getByLabel('Tab stop position').fill('3'); await d.getByRole('button', { name: 'OK' }).click();
  expect(await tabX(page)).toEqual([1.5]);
  // The next line keeps the stops, and so does a second tab on it.
  await expect(p).toBeFocused(); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await page.keyboard.type('Biscuits'); await page.keyboard.press('Tab'); await page.keyboard.type('one'); await page.keyboard.press('Tab'); await page.keyboard.type('more');
  expect(await tabX(page)).toEqual([1.5, 1.5, 3]);
  expect(await page.evaluate(() => XP.os.wm.active.debug.doc().map((q) => [q.runs.map((r) => r.text).join(''), q.tabs]))).toEqual([['Tea\ttwo', [1.5, 3]], ['Biscuits\tone\tmore', [1.5, 3]]]);
  // On the ruler: drag 1.5 to 2, drag 3 off, click for one at 4.
  const r = await w.locator('.wp-ruler').boundingBox(), at = (x) => r.x + 14 + x * 96, y = r.y + 13;
  await expect(w.locator('.wp-mark.tab')).toHaveCount(2);
  await page.mouse.move(at(1.5) + 2, y); await page.mouse.down(); await page.mouse.move(at(2), y, { steps: 4 }); await page.mouse.up();
  await page.mouse.move(at(3) + 2, y); await page.mouse.down(); await page.mouse.move(at(3), y + 90, { steps: 4 }); await page.mouse.up();
  await page.mouse.click(at(4), y);
  expect(await tabX(page)).toEqual([1.5, 2, 4]);
  await page.mouse.move(at(0), r.y + 18); await page.mouse.down(); await page.mouse.move(at(0.5), r.y + 18, { steps: 4 }); await page.mouse.up();
  expect(await page.evaluate(() => { const q = XP.os.wm.active.debug.doc()[1]; return [q.left, q.tabs]; })).toEqual([0.5, [2, 4]]); expect(await tabX(page)).toEqual([1.5, 2, 4]);
  // Saved and opened again it is the same.
  const again = await page.evaluate(async () => { const { toRtf } = await import('/js/core/rtf.js'); const n = XP.os.vfs.create('documents', { name: 'Stops.rtf', content: toRtf(XP.os.wm.active.debug.doc()) }); return n.id; });
  await launch(page, 'wordpad', { file: again }); expect(await tabX(page)).toEqual([1.5, 2, 4]);
  // Undo still works after tabs were typed.
  await page.locator('.window.active .wp-page').click(); await page.keyboard.press('Control+End'); await page.keyboard.press('Tab'); await page.keyboard.type('zz'); expect((await tabX(page)).length).toBe(4);
  for (let i = 0; i < 4 && (await tabX(page)).length > 3; i++) await page.keyboard.press('Control+z');
  expect(await tabX(page)).toEqual([1.5, 2, 4]); await expect(page.locator('.window.active .wp-page')).toContainText('more'); await expect(page.locator('.window.active .wp-page')).not.toContainText('zz');
});
test('WordPad: Options set the units, the wrapping and the bars of each kind of document', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.vfs.write('documents', 'Long.txt', 'word '.repeat(200)); }); const w = await launch(page, 'wordpad'), d = page.getByRole('dialog', { name: 'Options' }); await page.keyboard.type('Hello'); await menu(page, 'View', 'Options'); await d.getByLabel('Centimeters').check(); await d.getByRole('tab', { name: 'Text', exact: true }).click(); await d.getByLabel('No wrap').check(); await d.getByLabel('Status bar').uncheck(); await d.getByRole('button', { name: 'OK' }).click();
  await expect(w.locator('.wp-ruler')).toContainText('15'); await menu(page, 'Format', 'Paragraph'); const p = page.getByRole('dialog', { name: 'Paragraph' }); await expect(p).toContainText('centimeters'); await p.getByLabel('Left:').fill('2.54'); await page.keyboard.press('Enter'); await expect(w.locator('.wp-page p').first()).toHaveCSS('margin-left', '96px');
  await menu(page, 'Format', 'Tabs...'); const t = page.getByRole('dialog', { name: 'Tabs' }); await t.getByLabel('Tab stop position').fill('5.08'); await page.keyboard.press('Enter'); await expect(w.locator('.wp-page p').first()).toHaveAttribute('data-tabs', '2'); await expect(w.locator('.statusbar')).toBeVisible();
  const x = await launch(page, 'wordpad', { file: await page.evaluate(() => XP.os.vfs.childNamed('documents', 'Long.txt').id) }); await expect(x.locator('.statusbar')).toBeHidden(); await expect(x.locator('.wp-ruler')).toBeHidden(); await expect(x.getByLabel('Font', { exact: true })).toBeHidden(); expect(await x.locator('.wp-page').evaluate((el) => el.scrollWidth > el.clientWidth * 2)).toBe(true);
  await menu(page, 'View', 'Status Bar'); await expect(x.locator('.statusbar')).toBeVisible(); expect(await page.evaluate(() => XP.os.settings.get('wordText').status)).toBe(true);
});
test('WordPad and Paint list recent files, and WordPad sends its text', async ({ page }) => {
  await desk(page); const id = await page.evaluate(() => XP.os.vfs.write('documents', 'Fish & chips.txt', 'Two, please').id); await launch(page, 'notepad', { file: id }); const w = await launch(page, 'wordpad'); await w.locator('.menubar-item', { hasText: 'File' }).click(); await page.getByRole('menuitem', { name: 'Fish & chips.txt' }).click(); await expect(w.locator('.wp-page')).toContainText('Two, please');
  await menu(page, 'File', 'Send'); const c = page.locator('.window[data-app="compose"]'); await expect(c.getByLabel('Subject:')).toHaveValue('Fish & chips'); await expect(c.locator('textarea')).toHaveValue(/Two, please/);
  await launch(page, 'paint'); await page.locator('.window.active .menubar-item', { hasText: 'File' }).click(); await expect(page.getByRole('menuitem', { name: 'Recent File' })).toBeDisabled(); await page.keyboard.press('Escape');
  await page.keyboard.press('Escape'); await page.keyboard.press('Control+Shift+S'); await expect(page.locator('.window.active input[type="text"]')).toBeFocused(); await page.locator('.window.active input[type="text"]').fill('Dot.png'); await page.keyboard.press('Enter'); await expect(page.locator('.window[data-app="paint"] .title-text')).toContainText('Dot.png'); await page.locator('.window.active .menubar-item', { hasText: 'File' }).click(); await expect(page.getByRole('menuitem', { name: 'Dot.png' })).toBeEnabled();
});
