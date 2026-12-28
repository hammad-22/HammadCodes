import { test, expect, desk, launch, menu } from './helpers.mjs';

const add = (page) => page.evaluate(() => { const v = XP.os.vfs, all = v.children('pictures').flatMap((x) => (x.type === 'folder' ? v.children(x.id) : [x])).filter((x) => x.content?.startsWith('asset:')), d = v.mkdir('documents', 'Trip').id; for (const p of all.slice(0, 2)) v.copy(p.id, d); return { d, sub: v.mkdir(d, 'More').id, own: v.copy(all[2].id, d).name }; });
const w = (page) => page.locator('.window[data-app="explorer"]'), box = (page) => page.getByRole('dialog', { name: 'Trip Properties' }), kind = (page) => box(page).getByLabel('Use this folder type as a template');
test('Customize makes a folder a photo album: its view, its tasks and its subfolders follow', async ({ page }) => {
  await desk(page); const { d, sub } = await add(page); await launch(page, 'explorer', { folder: d }); await menu(page, 'View', /^List$/); await expect(w(page).locator('.film')).toBeHidden(); await expect(w(page).locator('.task-pane')).not.toContainText('Picture Tasks');
  await menu(page, 'View', 'Customize This Folder...'); await expect(kind(page)).toHaveValue('documents'); await expect(box(page).getByRole('button', { name: 'Apply' })).toBeDisabled(); await kind(page).selectOption('album'); await box(page).getByRole('button', { name: 'Apply' }).click();
  await expect(w(page).locator('.film')).toBeVisible(); await expect(w(page).locator('.task-pane')).toContainText('Picture Tasks'); expect(await page.evaluate((id) => XP.os.vfs.get(id).look, d)).toEqual({ kind: 'album' });
  await box(page).getByLabel('Also apply this template to all subfolders').check(); await box(page).getByRole('button', { name: 'OK' }).click(); await page.evaluate((id) => XP.os.wm.active.emit('args', { folder: id }), sub); await expect(w(page).locator('.titlebar')).toContainText('More'); await expect(w(page).locator('.task-pane')).toContainText('Picture Tasks');
  await page.evaluate((id) => XP.os.files.properties(id, 'custom'), d); await kind(page).selectOption('documents'); await box(page).getByRole('button', { name: 'OK' }).click(); await expect(w(page).locator('.task-pane')).not.toContainText('Picture Tasks');
});
test('a picture of your own goes on the thumbnail of a folder and comes off again', async ({ page }) => {
  await desk(page); const { d, own } = await add(page); await launch(page, 'explorer', { folder: 'documents' }); await menu(page, 'View', /^Thumbnails$/); const peek = w(page).locator('.fv-item', { hasText: 'Trip' }).locator('.fv-peek img'); await expect(peek).toHaveCount(3);
  await page.evaluate((id) => XP.os.files.properties(id, 'custom'), d); await expect(box(page).getByRole('button', { name: 'Restore Default' })).toBeDisabled(); await box(page).getByRole('button', { name: 'Choose Picture...' }).click(); const pick = page.getByRole('dialog', { name: 'Browse' }); await pick.getByLabel('File name').fill(own);
  await pick.getByRole('button', { name: 'Open' }).click(); await expect(box(page).getByRole('img', { name: `Preview: ${own} on the folder` })).toBeVisible();
  await box(page).getByRole('button', { name: 'Apply' }).click(); await expect(peek).toHaveCount(1); await page.reload(); await page.waitForFunction(() => window.XP?.os.shell.state === 'desktop'); await launch(page, 'explorer', { folder: 'documents' }); await expect(peek).toHaveCount(1);
  await page.evaluate((id) => XP.os.files.properties(id, 'custom'), d); await box(page).getByRole('button', { name: 'Restore Default' }).click(); await box(page).getByRole('button', { name: 'OK' }).click(); await expect(peek).toHaveCount(3);
});
test('a music folder plays what is in it', async ({ page }) => {
  await desk(page); const d = await page.evaluate(() => { const v = XP.os.vfs, id = v.mkdir('documents', 'Trip').id; for (const k of v.children('music').filter((n) => n.name.endsWith('.track')).slice(0, 2)) v.copy(k.id, id); v.setAttrs(id, { look: { kind: 'cd' } }); return id; });
  await launch(page, 'explorer', { folder: d }); await expect(w(page).locator('.mode-tiles')).toBeVisible(); await w(page).getByRole('button', { name: 'Play all' }).click(); await expect(page.locator('.window[data-app="media"]')).toBeVisible(); await expect.poll(() => page.evaluate(() => XP.os.wm.active.debug?.state)).toBe('playing'); await expect(page.locator('.window[data-app="media"] .mp-list [role="option"]')).toHaveCount(2);
});
test('What\'s This knows the Customize page, and it fits on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 }); await desk(page); const { d } = await add(page); await page.evaluate((id) => XP.os.files.properties(id, 'custom'), d); const r = await box(page).boundingBox(); expect(r.x >= 0 && r.x + r.width <= 390 && r.y + r.height <= 780).toBe(true); await expect(box(page).getByRole('button', { name: 'OK' })).toBeInViewport(); expect(await box(page).locator('.look').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
});
