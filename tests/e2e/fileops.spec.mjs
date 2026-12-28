import { test, expect, desk, launch, menu, icon, center } from './helpers.mjs';

const active = (page) => page.locator('section.window.active');
const item = (page, name) => active(page).locator('.fv-item', { has: page.locator('.fv-name', { hasText: new RegExp(`^${name}$`) }) });
const make = (page, parent, name, content = null) => page.evaluate(([p, n, c]) => (c === null ? XP.os.vfs.mkdir(p, n) : XP.os.vfs.create(p, { name: n, content: c })).id, [parent, name, content]);
const names = (page, id) => page.evaluate((i) => XP.os.vfs.children(i).map((n) => n.name), id);
const drop = (page, selector, files) => page.evaluate(async ([sel, list]) => {
  const dt = new DataTransfer(); for (const [n, c, t] of list) dt.items.add(new File([typeof c === 'number' ? new Uint8Array(c) : c], n, { type: t || '' }));
  const el = document.querySelector(sel); for (const t of ['dragover', 'drop']) el.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt }));
}, [selector, files]);

test('Ctrl+Z takes back a delete, a rename, a copy and a move', async ({ page }) => {
  await desk(page); const box = await make(page, 'documents', 'Box'), a = await make(page, 'documents', 'a.txt', 'one'); await launch(page, 'explorer', { folder: 'documents' });
  await item(page, 'a.txt').click(); await page.keyboard.press('Delete'); await expect(active(page)).toContainText('send "a.txt" to the Recycle Bin'); await page.keyboard.press('Escape'); expect(await names(page, 'documents')).toContain('a.txt');
  await page.keyboard.press('Delete'); await active(page).getByRole('button', { name: 'Yes' }).click(); await expect.poll(() => names(page, 'documents')).not.toContain('a.txt');
  await active(page).locator('.fileview').focus(); await page.keyboard.press('Control+z'); await expect.poll(() => names(page, 'documents')).toContain('a.txt');
  await item(page, 'a.txt').click(); await page.keyboard.press('F2'); await page.keyboard.type('b'); await page.keyboard.press('Enter'); await expect.poll(() => names(page, 'documents')).toContain('b.txt'); await menu(page, 'Edit', 'Undo Rename'); expect(await names(page, 'documents')).toContain('a.txt');
  await page.evaluate(([i, b]) => XP.os.files.transfer([i], b, 'move'), [a, box]); expect(await names(page, box)).toEqual(['a.txt']); await menu(page, 'Edit', 'Undo Move'); expect(await names(page, box)).toEqual([]);
  await page.evaluate(([i, b]) => XP.os.files.transfer([i], b, 'copy'), [a, box]); await menu(page, 'Edit', 'Undo Copy'); expect(await names(page, box)).toEqual([]); expect(await names(page, 'documents')).toContain('a.txt');
});
test('a copy over the same name asks first, for files and for whole folders', async ({ page }) => {
  await desk(page); const box = await make(page, 'documents', 'Box'), a = await make(page, 'documents', 'a.txt', 'new'), old = await make(page, box, 'a.txt', 'old');
  const go = (ids, to, op) => page.evaluate(([i, t, o]) => { window.busy = XP.os.files.transfer(i, t, o); }, [ids, to, op]), text = (i) => page.evaluate((x) => XP.os.vfs.childNamed(x, 'a.txt')?.content, i);
  await go([a], box, 'copy'); await expect(active(page)).toContainText('already contains a file named "a.txt"'); await active(page).getByRole('button', { name: 'No' }).click(); await page.evaluate(() => window.busy); expect(await text(box)).toBe('old'); expect(await page.evaluate((i) => XP.os.vfs.has(i), old)).toBe(true);
  await go([a], box, 'copy'); await active(page).getByRole('button', { name: 'Yes' }).click(); await page.evaluate(() => window.busy); expect(await text(box)).toBe('new'); expect(await names(page, box)).toEqual(['a.txt']);
  const far = await make(page, 'desktop', 'Far'), twin = await make(page, far, 'Box'); await make(page, twin, 'a.txt', 'far'); await make(page, twin, 'keep.txt', 'k'); await go([box], far, 'move'); await expect(active(page)).toContainText('already contains a folder named "Box"'); await active(page).getByRole('button', { name: 'Yes to All' }).click(); await page.evaluate(() => window.busy);
  expect(await names(page, far)).toEqual(['Box']); expect(await names(page, twin)).toEqual(['a.txt', 'keep.txt']); expect(await text(twin)).toBe('new'); expect(await page.evaluate((i) => XP.os.vfs.has(i), box)).toBe(false);
});
test('dragging with the right button asks what to do', async ({ page }) => {
  await desk(page); const box = await make(page, 'desktop', 'Box'); await make(page, 'desktop', 'a.txt', 'x'); await expect(icon(page, 'Box')).toBeVisible(); await page.waitForTimeout(200);
  const drag = async () => { await page.mouse.move(...await center(icon(page, 'a.txt'))); await page.mouse.down({ button: 'right' }); await page.mouse.move(...await center(icon(page, 'Box')), { steps: 6 }); await page.mouse.up({ button: 'right' }); };
  await drag(); await page.locator('.menu .menu-item', { hasText: 'Copy Here' }).click(); await expect.poll(() => names(page, box)).toEqual(['a.txt']); expect(await names(page, 'desktop')).toContain('a.txt');
  await drag(); await page.locator('.menu .menu-item', { hasText: 'Create Shortcuts Here' }).click(); await expect.poll(() => names(page, box)).toEqual(['a.txt', 'Shortcut to a.txt']);
  await icon(page, 'a.txt').click({ button: 'right' }); await expect(page.locator('.menu .menu-item', { hasText: 'Rename' })).toBeVisible();
});
test('files dragged in from the computer are kept, big photos made smaller, huge files refused', async ({ page }) => {
  await desk(page); await drop(page, '#desktop-icons', [['hello.txt', 'from outside'], ['bad:name?.txt', 'x'], ['data.bin', 40]]); await expect(icon(page, 'hello.txt')).toBeVisible(); await expect(icon(page, 'bad_name_.txt')).toBeVisible();
  expect(await page.evaluate(() => XP.os.vfs.childNamed('desktop', 'hello.txt').content)).toBe('from outside');
  await drop(page, '#desktop-icons', [['huge.bin', 2_500_000]]); await expect(active(page)).toContainText('not enough room in this browser for'); await page.keyboard.press('Enter'); expect(await names(page, 'desktop')).not.toContain('huge.bin');
  await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 2000; c.height = 1000; const g = c.getContext('2d'), d = g.createImageData(2000, 1000); for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : 112 + Math.random() * 32; g.putImageData(d, 0, 0); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const dt = new DataTransfer(); dt.items.add(new File([b], 'photo.png', { type: 'image/png' })); window.size = b.size; document.querySelector('#desktop-icons').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); });
  expect(await page.evaluate(() => window.size)).toBeGreaterThan(700000); await expect.poll(() => names(page, 'desktop'), { timeout: 10000 }).toContain('photo.jpg');
});
test('files can be dropped on a .zip, from the desktop or the computer', async ({ page }) => {
  await desk(page); await make(page, 'desktop', 'a.txt', 'aaa'); const id = await page.evaluate(async () => (await XP.os.files.newZip('desktop')).id); await launch(page, 'zipfolder', { file: id }); const win = active(page);
  await drop(page, `.zip-rows`, [['own.txt', 'mine']]); await expect(win.getByRole('option', { name: 'own.txt' })).toBeVisible(); expect(await names(page, 'root')).not.toContain('Temp');
  await page.evaluate((z) => XP.os.files.transfer([XP.os.vfs.childNamed('desktop', 'a.txt').id], z, 'move'), id); await expect(win.getByRole('option')).toHaveCount(2); expect(await names(page, 'desktop')).toContain('a.txt');
});
test('Recycle Bin properties: no question, or no bin at all', async ({ page }) => {
  await desk(page); await icon(page, 'Recycle Bin').click({ button: 'right' }); await page.locator('.menu .menu-item', { hasText: 'Properties' }).click(); await expect(active(page)).toContainText('Holds 2 items'); await active(page).getByLabel('Display delete confirmation dialog').uncheck(); await active(page).getByRole('button', { name: 'OK' }).click();
  await icon(page, 'Paint').click(); await page.keyboard.press('Delete'); await expect(icon(page, 'Paint')).toHaveCount(0); expect(await names(page, 'trash')).toContain('Paint');
  await page.evaluate(() => XP.os.settings.set('binBypass', true)); await icon(page, 'Windows Media Player').click(); await page.keyboard.press('Delete'); await expect(active(page)).toContainText('permanently delete "Windows Media Player"'); await active(page).getByRole('button', { name: 'Yes' }).click(); await expect(icon(page, 'Windows Media Player')).toHaveCount(0); expect(await names(page, 'trash')).not.toContain('Windows Media Player');
});

const many = (page, n) => page.evaluate((k) => { for (let i = 0; i < k; i++) XP.os.vfs.create('documents', { name: `note ${i}.txt`, content: 'x' }); return XP.os.vfs.children('documents').filter((f) => f.name.startsWith('note ')).map((f) => f.id); }, n);
test('many files at once show how far the work is, and Cancel stops it', async ({ page }) => {
  await desk(page); const ids = await many(page, 40), to = await make(page, 'desktop', 'Target');
  const start = (op) => page.evaluate(([i, t, o]) => { window.work = XP.os.files.transfer(i, t, o).then((r) => r.length); }, [ids, to, op]);
  await start('copy'); const w = page.getByRole('dialog', { name: 'Copying...' }); await expect(w).toContainText('To "Target"'); await expect(w.getByRole('progressbar')).toBeVisible();
  expect(await page.evaluate(() => window.work)).toBe(40); await expect(w).toHaveCount(0); expect((await names(page, to)).length).toBe(40);
  await page.evaluate(() => XP.os.files.undo()); expect(await names(page, to)).toEqual([]);
  await start('move'); await page.getByRole('dialog', { name: 'Moving...' }).getByRole('button', { name: 'Cancel' }).press('Enter');
  const n = await page.evaluate(() => window.work); expect(n).toBeLessThan(40); expect((await names(page, to)).length).toBe(n); expect((await names(page, 'documents')).filter((x) => x.startsWith('note ')).length).toBe(40 - n);
  await page.evaluate(() => XP.os.files.undo()); expect(await names(page, to)).toEqual([]); // only what was moved goes back
});
test('deleting many files shows Deleting... and leaves the keyboard in the folder', async ({ page }) => {
  await desk(page); await many(page, 30); await launch(page, 'explorer', { folder: 'documents' }); await active(page).locator('.fv-item').first().click(); await page.keyboard.press('Control+a'); await page.keyboard.press('Delete');
  await page.getByRole('button', { name: 'Yes' }).click(); await expect(page.getByRole('dialog', { name: 'Deleting...' })).toBeVisible(); await expect(page.getByRole('dialog', { name: 'Deleting...' })).toHaveCount(0);
  expect((await names(page, 'documents')).filter((x) => x.startsWith('note '))).toEqual([]); await expect(active(page).locator('.fileview').first()).toBeFocused();
});
