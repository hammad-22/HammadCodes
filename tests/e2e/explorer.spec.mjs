import { test, expect, desk, launch, menu } from './helpers.mjs';

const pane = (w, name) => w.locator('.task-pane').getByRole('button', { name, exact: true });
test('Copy this file and Move this file ask for a folder', async ({ page }) => {
  await desk(page); const w = await launch(page, 'explorer'); const names = (id) => page.evaluate((x) => XP.os.vfs.children(x).map((n) => n.name), id);
  await w.locator('.explorer-files .fv-item', { hasText: 'Read Me.txt' }).click(); await pane(w, 'Copy this file').click(); const box = page.locator('.send-to'); await expect(box.locator('.title-text')).toHaveText('Copy Items'); await expect(box.locator('.tree-row[aria-selected="true"]')).toContainText('My Documents');
  await box.locator('.tree-row', { hasText: 'Recycle Bin' }).click(); await expect(box.getByRole('button', { name: 'Copy' })).toBeDisabled(); await box.locator('.tree-row', { hasText: 'My Pictures' }).last().click(); await box.getByRole('button', { name: 'Copy' }).click(); await expect(box).toHaveCount(0);
  expect(await names('pictures')).toContain('Read Me.txt'); expect(await names('documents')).toContain('Read Me.txt');
  const id = await page.evaluate(() => { const v = XP.os.vfs; return v.write('documents', 'mine.txt', 'x').id; }); await w.locator('.explorer-files .fv-item', { hasText: 'mine.txt' }).click(); await menu(page, 'Edit', 'Move to Folder...'); await expect(box.getByRole('button', { name: 'Move' })).toBeDisabled();
  await box.getByRole('button', { name: 'Make New Folder' }).click(); await expect(box.locator('.tree-row[aria-selected="true"]')).toContainText('New Folder'); await box.locator('.folder-tree').press('Enter'); await expect(box).toHaveCount(0);
  expect(await page.evaluate((x) => XP.os.vfs.get(XP.os.vfs.get(x).parent).name, id)).toBe('New Folder'); expect(await names('documents')).not.toContain('mine.txt');
});
test('a folder cannot be copied into itself', async ({ page }) => {
  await desk(page); await page.evaluate(async () => { const n = await XP.os.files.newFolder('documents'); XP.os.files.sendTo([n.id], 'copy'); }); const box = page.locator('.send-to'); await box.locator('.tree-row', { hasText: 'My Documents' }).first().click(); await expect(box.getByRole('button', { name: 'Copy' })).toBeEnabled();
  await box.locator('.tree-row', { hasText: 'My Documents' }).first().press('ArrowRight').catch(() => {}); await box.locator('.folder-tree').press('ArrowRight'); await box.locator('.tree-row', { hasText: 'New Folder' }).first().click(); await expect(box.getByRole('button', { name: 'Copy' })).toBeDisabled(); await page.keyboard.press('Escape'); await expect(box).toHaveCount(0);
});
test('Back and Forward list the places visited, and jump keeps the rest in order', async ({ page }) => {
  await desk(page); const w = await launch(page, 'explorer'), title = w.locator('.title-text'); for (const p of ['My Pictures', 'My Computer', 'Desktop']) { await pane(w, p).click(); await expect(title).toHaveText(p); }
  await w.getByLabel('Recent places to go back to').click(); await expect(page.locator('.menu .menu-item')).toHaveText(['My Computer', 'My Pictures', 'My Documents']); await page.locator('.menu .menu-item', { hasText: 'My Pictures' }).click(); await expect(title).toHaveText('My Pictures');
  await w.getByLabel('Recent places to go forward to').click(); await expect(page.locator('.menu .menu-item')).toHaveText(['My Computer', 'Desktop']); await page.keyboard.press('Escape'); await w.getByLabel('Forward', { exact: true }).click(); await expect(title).toHaveText('My Computer'); await w.getByLabel('Back', { exact: true }).click(); await w.getByLabel('Back', { exact: true }).click(); await expect(title).toHaveText('My Documents');
});
test('the address list, Go To, and turning the bars off and on', async ({ page }) => {
  await desk(page); const w = await launch(page, 'explorer'), title = w.locator('.title-text'); await w.locator('.addr-drop').click(); await page.locator('.menu .menu-item', { hasText: 'My Music' }).click(); await expect(title).toHaveText('My Music');
  await w.locator('.menubar-item', { hasText: 'View' }).click(); await page.locator('.menu .menu-item', { hasText: 'Go To' }).hover(); await page.locator('.menu .menu-item', { hasText: 'Recycle Bin' }).click(); await expect(title).toHaveText('Recycle Bin');
  await menu(page, 'View', 'Status Bar'); await expect(w.locator('.statusbar')).toBeHidden(); const bar = async (n) => { await w.locator('.menubar-item', { hasText: 'View' }).click(); await page.locator('.menu .menu-item', { hasText: 'Toolbars' }).hover(); await page.locator('.menu .menu-item', { hasText: n }).click(); };
  await bar('Address Bar'); await expect(w.locator('.addressbar')).toBeHidden(); await bar('Standard Buttons'); await expect(w.locator('.toolbar')).toBeHidden(); await page.reload(); await desk(page); const again = await launch(page, 'explorer'); await expect(again.locator('.toolbar')).toBeHidden();
});
test('Show in Groups puts files under headings that follow the sort, with folders among them', async ({ page }) => {
  await desk(page); await page.evaluate(() => { const v = XP.os.vfs; v.write('documents', 'Alpha.txt', 'x'); v.write('documents', '3 things.txt', ''); }); const w = await launch(page, 'explorer'), heads = w.locator('.explorer-files .fv-group');
  const arrange = async (n) => { await w.locator('.menubar-item', { hasText: 'View' }).click(); await page.locator('.menu .menu-item', { hasText: 'Arrange Icons By' }).hover(); await page.locator('.menu .menu-item', { hasText: n }).last().click(); };
  await arrange('Show in Groups'); await expect(heads).toHaveText(['0 - 9', 'A', 'C', 'R']); await arrange('Size'); await expect(heads.first()).toHaveText('Zero'); await arrange('Modified'); await expect(heads).toContainText(['Today']);
  await w.locator('.explorer-files .fileview').focus(); await page.keyboard.press('Home'); await page.keyboard.press('ArrowDown'); await expect(w.locator('.fv-item[aria-selected="true"]')).toHaveCount(1);
  await menu(page, 'View', 'Details'); await expect(heads.first()).toBeVisible(); await menu(page, 'View', 'List'); await expect(heads).toHaveCount(0); await menu(page, 'View', 'Tiles'); await arrange('Show in Groups'); await expect(heads).toHaveCount(0);
});
test('Choose Details changes the columns, and Customize This Folder opens its page', async ({ page }) => {
  await desk(page); const w = await launch(page, 'explorer'); await menu(page, 'View', /^Details$/); await expect(w.locator('.detail-col')).toHaveText(['Name', 'Size', 'Type', 'Date Modified']); await menu(page, 'View', 'Choose Details...'); const box = page.locator('.dialog'); await box.getByLabel('Type').uncheck(); await box.getByLabel('Attributes').check(); await box.getByRole('button', { name: 'OK' }).click();
  await expect(w.locator('.detail-col')).toHaveText(['Name', 'Size', 'Date Modified', 'Attributes']); await expect(w.locator('.fv-item').first().locator('.fv-cell').last()).toHaveText('A'); const c = await w.locator('.detail-col').last().boundingBox(), d = await w.locator('.fv-item').first().locator('.fv-cell').last().boundingBox(); expect(Math.abs(c.x - d.x)).toBeLessThan(6);
  const id = await page.evaluate(async () => (await XP.os.files.newFolder('documents')).id); await page.evaluate((f) => XP.os.wm.active.emit('args', { folder: f }), id); await menu(page, 'View', 'Customize This Folder...'); await expect(page.locator('.dialog').getByRole('tab', { name: 'Customize' })).toHaveAttribute('aria-selected', 'true');
});
