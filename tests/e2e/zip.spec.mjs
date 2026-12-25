import { test, expect, desk, launch, menu } from './helpers.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const active = (page) => page.locator('section.window.active');
const make = (page, parent, name, content) => page.evaluate(([p, n, c]) => (c === null ? XP.os.vfs.mkdir(p, n) : XP.os.vfs.create(p, { name: n, content: c })).id, [parent, name, content]);
const python = (code, ...args) => execFileSync('python3', ['-I', '-c', code, ...args]).toString();
const item = (page, name) => active(page).locator('.fv-item', { hasText: name });

test('Send To packs a folder into a real .zip, Extract All brings it back', async ({ page }, info) => {
  await desk(page); const dir = await make(page, 'documents', 'Trip', null); await make(page, dir, 'plan.txt', 'Pack light. '.repeat(50)); const deep = await make(page, dir, 'Day 1', null); await make(page, deep, 'café.txt', 'two');
  await page.evaluate((d) => { const v = XP.os.vfs, p = v.children('pictures').flatMap((x) => (x.type === 'folder' ? v.children(x.id) : [x])).find((x) => x.content?.startsWith('asset:')); v.copy(p.id, d); }, deep);
  await launch(page, 'explorer', { folder: 'documents' }); await item(page, 'Trip').click({ button: 'right' }); await page.locator('.menu .menu-item', { hasText: 'Send To' }).hover(); await page.locator('.menu .menu-item', { hasText: 'Compressed (zipped) Folder' }).click();
  await item(page, 'Trip.zip').dblclick(); const zip = active(page); await expect(zip.getByRole('option')).toHaveCount(1); await zip.getByRole('option', { name: 'Trip' }).dblclick(); await expect(zip.getByRole('option')).toHaveCount(2);
  await expect(zip.getByRole('option', { name: 'plan.txt' })).toContainText(/9\d%/);
  const [file] = await Promise.all([page.waitForEvent('download'), menu(page, 'File', 'Download a copy')]); const path = info.outputPath('trip.zip'); await file.saveAs(path);
  const names = python('import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nassert z.read("Trip/Day 1/caf\\u00e9.txt")==b"two"\nprint([i.file_size for i in z.infolist() if i.filename.endswith(".jpg") or i.filename.endswith(".webp") or i.filename.endswith(".png")][0])', path); expect(+names).toBeGreaterThan(1000);
  await zip.getByRole('button', { name: 'Extract all files' }).first().click(); const wiz = active(page); await wiz.getByRole('button', { name: 'Next' }).click(); await wiz.getByLabel('Files will be extracted to this folder:').fill('C:\\Copies\\New'); await wiz.getByRole('button', { name: 'Next' }).click();
  await expect(wiz).toContainText('3 files were extracted'); await wiz.getByRole('button', { name: 'Finish' }).click(); await expect(active(page).getByLabel('Address', { exact: true })).toHaveValue('C:\\Copies\\New');
  expect(await page.evaluate(() => { const v = XP.os.vfs, d = v.resolve('C:\\Copies\\New\\Trip\\Day 1'); return [v.resolve('C:\\Copies\\New\\Trip\\plan.txt').content.length, v.childNamed(d.id, 'café.txt').content, v.children(d.id).some((n) => n.content.startsWith('data:image/'))]; })).toEqual([600, 'two', true]);
});
test('a .zip from another program opens, files inside open read-only, and it can be changed', async ({ page }, info) => {
  const path = info.outputPath('theirs.zip'); writeFileSync(path, ''); python('import sys,zipfile\nw=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED)\nw.writestr("notes/read.txt","from python")\nw.writestr("../evil.txt","no")\nw.writestr("top.txt","top")\nw.close()', path);
  await desk(page); await make(page, 'documents', 'mine.txt', 'mine'); await page.evaluate(() => { const n = XP.os.vfs.create('documents', { name: 'x.txt', content: '' }); XP.os.files.newZip('documents'); return n.id; });
  const id = await page.evaluate(() => XP.os.vfs.childNamed('documents', 'New Compressed (zipped) Folder.zip').id); const win = await launch(page, 'zipfolder', { file: id }); await expect(win).toContainText('This folder is empty.');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), menu(page, 'File', 'Open from this computer')]); await chooser.setFiles(path);
  const zip = page.locator('section.window', { hasText: 'theirs.zip' }).last(); await expect(zip.getByRole('option')).toHaveCount(2); await expect(zip).not.toContainText('evil');
  await zip.getByRole('option', { name: 'top.txt' }).dblclick(); await expect(active(page).locator('textarea')).toHaveValue('top'); expect(await page.evaluate(() => XP.os.vfs.resolve('C:\\Temp\\top.txt').readOnly)).toBe(true);
  await page.evaluate(() => { const v = XP.os.vfs; XP.os.files.copy([v.childNamed('documents', 'mine.txt').id]); XP.os.wm.windows.find((w) => w.appId === 'zipfolder').focus(); }); await zip.getByRole('listbox').focus(); await page.keyboard.press('Control+v'); await expect(zip.getByRole('option', { name: 'mine.txt' })).toBeVisible();
  await zip.getByRole('option', { name: 'top.txt' }).click(); await page.keyboard.press('Delete'); await active(page).getByRole('button', { name: 'Yes' }).click(); await expect(zip.getByRole('option')).toHaveCount(2);
  const [file] = await Promise.all([page.waitForEvent('download'), menu(page, 'File', 'Download a copy')]); await file.saveAs(path); expect(python('import sys,zipfile\nprint(sorted(zipfile.ZipFile(sys.argv[1]).namelist()))', path).trim()).toBe("['mine.txt', 'notes/read.txt']"); expect(readFileSync(path).length).toBeGreaterThan(100);
});
test('a damaged .zip says so and closes, and shortcuts are refused', async ({ page }) => {
  await desk(page); const id = await make(page, 'documents', 'bad.zip', 'not really'); await page.evaluate((f) => XP.launch('zipfolder', { file: f }), id); await expect(active(page)).toContainText('invalid or corrupted'); await page.keyboard.press('Enter'); await expect(page.locator('section.window')).toHaveCount(0);
  await page.evaluate(() => { XP.os.files.zip([XP.os.vfs.children('desktop').find((n) => n.app).id]); }); await expect(active(page)).toContainText('Shortcuts cannot be put');
});
test('Compressed Folder fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 }); await desk(page); const a = await make(page, 'documents', 'A rather long file name for a small screen.txt', 'x'.repeat(5000)); await page.evaluate((i) => XP.os.files.zip([i]), a);
  const win = await launch(page, 'zipfolder', { file: await page.evaluate(() => XP.os.vfs.children('documents').find((n) => n.name.endsWith('.zip')).id) }); await expect(win.getByRole('option')).toHaveCount(1);
  expect(await win.locator('.zip-list').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0); await page.screenshot({ path: '/tmp/zip-p.png' });
});
