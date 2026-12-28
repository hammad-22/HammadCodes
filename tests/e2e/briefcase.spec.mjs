import { test, expect, desk, launch, menu } from './helpers.mjs';

const vfs = (page, fn, arg) => page.evaluate(fn, arg);
const make = (page) => vfs(page, () => { const v = XP.os.vfs, a = v.create('documents', { name: 'plan.txt', content: 'one' }).id, b = v.create('documents', { name: 'list.txt', content: 'one' }).id; const d = v.mkdir('documents', 'Trip').id; v.create(d, { name: 'map.txt', content: 'm' }); return { a, b, d }; });
const active = (page) => page.locator('section.window.active');
const content = (page, path) => vfs(page, (p) => XP.os.vfs.resolve(p)?.content, path);

test('New, Briefcase: files dragged in stay in step with their originals', async ({ page }) => {
  await desk(page); const { a } = await make(page);
  await page.locator('#desktop .fileview').click({ button: 'right', position: { x: 600, y: 400 } }); await page.getByRole('menuitem', { name: 'New', exact: true }).hover(); await page.getByRole('menuitem', { name: 'Briefcase' }).click(); await page.keyboard.press('Enter');
  const bag = await vfs(page, () => XP.os.vfs.childNamed('desktop', 'New Briefcase').id);
  await launch(page, 'explorer', { folder: 'documents' }); const docs = page.locator('.window[data-app="explorer"]').first(); await vfs(page, () => XP.os.wm.windows[0].setRect?.({ x: 330, y: 20, w: 620, h: 420 }));
  const from = await docs.locator('.fv-item', { hasText: 'plan.txt' }).boundingBox(), to = await page.locator(`#desktop .fv-item[data-id="${bag}"]`).boundingBox();
  await page.mouse.move(from.x + 20, from.y + 14); await page.mouse.down(); await page.mouse.move(from.x + 60, from.y + 30, { steps: 3 }); await page.mouse.move(to.x + 20, to.y + 14, { steps: 5 }); await page.mouse.up();
  await expect.poll(() => vfs(page, (b) => XP.os.vfs.children(b).map((n) => n.name), bag)).toEqual(['plan.txt']); expect(await content(page, 'C:\\Hammad\\My Documents\\plan.txt')).toBe('one'); // still there

  await page.locator(`#desktop .fv-item[data-id="${bag}"]`).dblclick(); const hello = page.getByRole('dialog', { name: 'Welcome to the Windows Briefcase' }); await hello.getByRole('button', { name: 'Finish' }).click(); await expect(hello).toHaveCount(0);
  const win = active(page), row = win.locator('.fv-item', { hasText: 'plan.txt' }); await expect(win.locator('.detail-head')).toContainText('Sync Copy In'); await expect(row).toContainText('Up-to-date'); await expect(row).toContainText('My Documents');
  await win.getByRole('button', { name: 'Update all items' }).click(); await page.getByRole('alertdialog').or(page.getByRole('dialog')).filter({ hasText: 'are up-to-date' }).getByRole('button', { name: 'OK' }).click();
  await vfs(page, (id) => XP.os.vfs.update(id, 'two'), a); await expect(row).toContainText('Needs updating'); // the row follows the original
  await win.getByRole('button', { name: 'Update all items' }).click(); const up = page.locator('.window[data-app="briefcase"]'); await expect(up.getByLabel('What to do with plan.txt')).toHaveValue('take-original'); await up.getByRole('button', { name: 'Update', exact: true }).click(); await expect(up).toHaveCount(0);
  expect(await vfs(page, (b) => XP.os.vfs.children(b)[0].content, bag)).toBe('two'); await expect(row).toContainText('Up-to-date');
  await page.reload(); await expect(page.locator('#desktop')).toBeVisible(); expect(await vfs(page, (b) => XP.os.vfs.children(b)[0].twin.id, bag)).toBe(a);
});

test('the update window: a conflict waits for a choice, and each action can be changed', async ({ page }) => {
  await desk(page); const ids = await make(page);
  const bag = await vfs(page, async ({ a, b, d }) => { const { vfs: v, files } = XP.os, bg = (await files.newBriefcase('desktop')).id; v.mark([[bg, { briefcase: true }]]); await files.transfer([a, b, d], bg, 'copy'); v.update(a, 'theirs'); v.update(v.childNamed(bg, 'plan.txt').id, 'mine'); v.update(v.childNamed(bg, 'list.txt').id, 'two'); v.create(d, { name: 'new.txt', content: 'n' }); return bg; }, ids);
  await launch(page, 'explorer', { folder: bag }); await menu(page, 'Briefcase', 'Update All...'); const up = page.locator('.window[data-app="briefcase"]');
  await expect(up.getByRole('status')).toHaveText('2 of 3 files will be updated.'); await expect(up.getByLabel('What to do with plan.txt')).toHaveValue('skip');
  await up.getByLabel('What to do with plan.txt').selectOption('take-copy'); await up.getByLabel('What to do with new.txt').selectOption('skip'); await expect(up.getByRole('status')).toHaveText('2 of 3 files will be updated.'); await up.getByRole('button', { name: 'Update', exact: true }).click();
  expect(await content(page, 'C:\\Hammad\\My Documents\\plan.txt')).toBe('mine'); expect(await content(page, 'C:\\Hammad\\My Documents\\list.txt')).toBe('two'); expect(await vfs(page, (b) => XP.os.vfs.children(XP.os.vfs.childNamed(b, 'Trip').id).length, bag)).toBe(1);
  await expect(active(page).locator('.fv-item', { hasText: 'Trip' })).toContainText('Needs updating');
});

test('Send To, Make Sync Copy, Properties and Split From Original', async ({ page }) => {
  await desk(page); const { a, b } = await make(page); const bag = await vfs(page, async () => { const { vfs: v, files } = XP.os, id = (await files.newBriefcase('desktop')).id; v.mark([[id, { briefcase: true }]]); return id; });
  await launch(page, 'explorer', { folder: 'documents' }); await active(page).locator('.fv-item', { hasText: 'plan.txt' }).click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Send To' }).hover(); await page.getByRole('menuitem', { name: 'New Briefcase' }).click();
  await expect.poll(() => vfs(page, (x) => XP.os.vfs.children(x).length, bag)).toBe(1); expect(await vfs(page, ([x, y]) => [XP.os.files.syncsInto([y], x), XP.os.files.syncsInto([y], 'pictures')], [bag, b])).toEqual([true, false]);
  await vfs(page, (id) => XP.os.vfs.update(id, 'two'), a); await launch(page, 'explorer', { folder: bag }); const win = page.locator(`.window[data-app="explorer"]`).last(), row = win.locator('.fv-item', { hasText: 'plan.txt' });
  await row.click({ button: 'right' }); await expect(page.getByRole('menuitem', { name: 'Update', exact: true })).toBeVisible(); await page.getByRole('menuitem', { name: 'Properties' }).click();
  const sheet = page.getByRole('dialog', { name: 'plan.txt Properties' }); await sheet.getByRole('tab', { name: 'Update Status' }).click(); await expect(sheet).toContainText('Needs updating'); await expect(sheet).toContainText('C:\\Hammad\\My Documents\\plan.txt');
  await sheet.getByRole('button', { name: 'Split from Original' }).click(); await expect(sheet).toContainText('Orphan'); await expect(sheet.getByRole('button', { name: 'Find Original...' })).toBeDisabled(); await sheet.getByRole('button', { name: 'Cancel' }).click();
  await expect(row).toContainText('Orphan'); await row.click(); await menu(page, 'Briefcase', 'Update Selection...'); await expect(page.getByText('is an orphan')).toBeVisible();
});
