import { test, expect, desk, icon } from './helpers.mjs';

const make = (page, name, content = 'x', parent = 'desktop') => page.evaluate(([n, c, p]) => (c === null ? XP.os.vfs.mkdir(p, n) : XP.os.vfs.create(p, { name: n, content: c })).id, [name, content, parent]);
const pick = (page, label) => page.locator('.menu').getByRole('menuitem', { name: label, exact: true }).click();
const right = (page, name) => icon(page, name).click({ button: 'right' });
const labels = (page) => page.locator('.menu .menu-item').evaluateAll((l) => l.map((e) => e.textContent.trim()));
const names = (page, id) => page.evaluate((i) => XP.os.vfs.children(i).map((n) => n.name), id);
const win = (page, app) => page.locator(`.window[data-app="${app}"]`);

test('a text file can be printed or edited from its menu, and a rich one is not', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => {}; }); await desk(page); await page.evaluate(() => XP.os.settings.set('printers', { text: 'Text Files', def: 'text' })); await make(page, 'note.txt', 'hello'); await make(page, 'rich.rtf', '{\\rtf1 hi}');
  await right(page, 'note.txt'); expect(await labels(page)).toEqual(['Open', 'Print', 'Edit', 'Open With', 'Send To', 'Cut', 'Copy', 'Create Shortcut', 'Delete', 'Rename', 'Properties']);
  await pick(page, 'Print'); await expect.poll(() => names(page, 'documents')).toContainEqual(expect.stringContaining('(printed)'));
  await right(page, 'note.txt'); await pick(page, 'Edit'); await expect(win(page, 'notepad').locator('.title-text')).toHaveText('note.txt - Notepad'); await page.evaluate(() => XP.os.wm.active.destroy());
  await right(page, 'rich.rtf'); expect(await labels(page)).not.toContain('Print');
});
test('Paste Shortcut makes a link to what was copied', async ({ page }) => {
  await desk(page); const box = await make(page, 'Box', null); await make(page, 'a.txt'); const empty = () => page.mouse.click(620, 330, { button: 'right' }), item = page.locator('.menu').getByRole('menuitem', { name: 'Paste Shortcut' });
  await empty(); await expect(item).toHaveAttribute('aria-disabled', 'true'); await page.keyboard.press('Escape');
  await right(page, 'a.txt'); await pick(page, 'Copy'); await empty(); await item.click(); await expect(icon(page, 'Shortcut to a.txt')).toBeVisible();
  expect(await page.evaluate(() => XP.os.vfs.childNamed('desktop', 'Shortcut to a.txt').link)).toBe(true); expect(await names(page, box)).toEqual([]);
});
test('Explore opens a folder with the tree, and Search looks only in it', async ({ page }) => {
  await desk(page); const box = await make(page, 'Box', null); await make(page, 'inside.txt', 'x', box); await make(page, 'outside.txt');
  await right(page, 'Box'); await pick(page, 'Explore'); await expect(win(page, 'explorer').getByRole('tree')).toBeVisible(); await page.evaluate(() => XP.os.wm.active.destroy());
  await right(page, 'Box'); await pick(page, 'Search...'); const w = win(page, 'search'); await expect(w.getByLabel('Look in', { exact: true })).toHaveValue(box); await w.getByRole('searchbox').first().fill('*.txt'); await page.keyboard.press('Enter');
  await expect(w.locator('.fv-item', { hasText: 'inside.txt' })).toBeVisible(); await expect(w.locator('.fv-item', { hasText: 'outside.txt' })).toHaveCount(0);
});
test('a program can be pinned from its icon, and My Computer has a shortcut and Explore', async ({ page }) => {
  await desk(page); const pins = () => page.evaluate(() => XP.os.settings.get('startPins').includes('paint')); const was = await pins();
  await right(page, 'Paint'); await pick(page, was ? 'Unpin from Start menu' : 'Pin to Start menu'); expect(await pins()).toBe(!was); await right(page, 'Paint'); await pick(page, was ? 'Pin to Start menu' : 'Unpin from Start menu'); expect(await pins()).toBe(was);
  await right(page, 'My Computer'); await pick(page, 'Create Shortcut'); await icon(page, 'Shortcut to My Computer').dblclick(); await expect(win(page, 'explorer').locator('.title-text')).toHaveText('My Computer'); await page.evaluate(() => XP.os.wm.active.destroy());
  await right(page, 'My Computer'); await pick(page, 'Explore'); await expect(win(page, 'explorer').getByRole('tree')).toBeVisible();
});
