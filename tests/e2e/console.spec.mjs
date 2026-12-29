import { test, expect, desk, launch, menu, icon } from './helpers.mjs';

const app = (page) => page.locator('[data-app="compmgmt"]');
const node = (page, name) => app(page).getByRole('treeitem', { name, exact: true });
const pick = (page, text) => page.locator('.menu .menu-item', { hasText: text }).first().click();

test('Computer Management: opens from My Computer, and the other tools work inside it', async ({ page }) => {
  await desk(page); await icon(page, 'My Computer').click({ button: 'right' }); await pick(page, 'Manage'); const w = app(page); await expect(w.getByRole('option')).toHaveText(['System Tools', 'Storage', 'Services and Applications']);
  await w.getByRole('option', { name: 'Storage' }).dblclick(); await expect(w.getByRole('option')).toHaveText(['Disk Defragmenter', 'Disk Management']);
  await node(page, 'Services').click(); await w.locator('.svc [role=option]', { hasText: 'Themes' }).click(); await menu(page, 'Action', 'Stop'); expect(await page.locator('.svc [aria-selected="true"]').textContent()).not.toContain('Started'); await menu(page, 'Action', 'Start');
  await node(page, 'Device Manager').click(); await expect(w.getByRole('treeitem', { name: 'Monitors' })).toBeVisible(); await expect(w.locator('.svc')).toHaveCount(0);
  await node(page, 'Performance').click(); await expect(w.locator('.pm-stage canvas')).toBeVisible(); await page.keyboard.press('Control+i'); await page.getByRole('button', { name: 'Close', exact: true }).last().click(); await w.getByRole('button', { name: 'Back' }).click(); await expect(w.locator('.dev-tree')).toBeVisible(); await page.keyboard.press('Control+i'); await expect(page.getByText('Add Counters')).toHaveCount(0);
  await w.locator('.tree-row', { hasText: 'Event Viewer' }).locator('.twist').click(); await node(page, 'System').click(); await expect(w.locator('.ev [role=option]').first()).toBeVisible(); await expect(w.getByRole('listbox', { name: 'Logs' })).toBeHidden(); await expect(w.locator('.title-text')).toHaveText('Computer Management');
  const before = await page.evaluate(() => XP.os.wm.windows.length); await w.getByRole('button', { name: 'Open in its own window' }).click(); await expect(page.locator('[data-app="eventvwr"]')).toHaveCount(1); expect(await page.evaluate(() => XP.os.wm.windows.length)).toBe(before + 1);
});
test('Computer Management: disks, users, groups and the keyboard', async ({ page }) => {
  await desk(page); await launch(page, 'run'); await page.keyboard.type('diskmgmt.msc'); await page.keyboard.press('Enter'); const w = app(page); await expect(w.getByRole('option')).toContainText('Healthy (System)'); await expect(w.locator('.dm-disk')).toHaveCount(2); await w.locator('.dm-part').click({ button: 'right' }); await pick(page, 'Properties'); await expect(page.locator('.window.active .title-text')).toHaveText('Local Disk (C:) Properties'); await page.keyboard.press('Escape');
  await w.getByRole('tree').focus(); await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight'); await expect(node(page, 'System Tools')).toHaveAttribute('aria-selected', 'true'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await expect(node(page, 'Users')).toHaveAttribute('aria-selected', 'true');
  await w.getByRole('option', { name: 'Guest' }).dblclick(); await expect(page.getByRole('dialog', { name: 'Guest Properties' })).toContainText('Yes'); await page.keyboard.press('Enter'); await node(page, 'Groups').click(); await expect(w.getByRole('option')).toHaveCount(3);
  await menu(page, 'View', 'Console Tree'); await expect(w.getByRole('tree')).toBeHidden();
});
test('Ctrl+Alt+Delete opens Task Manager, or Windows Security with the Log On window', async ({ page }) => {
  await desk(page); await page.keyboard.press('Control+Alt+Delete'); await expect(page.locator('[data-app="taskmgr"]')).toHaveCount(1); await page.evaluate(() => { XP.os.wm.active.close(); XP.os.settings.set('classicLogon', true); }); await launch(page, 'notepad'); await page.keyboard.press('Control+Alt+Delete');
  const d = page.getByRole('dialog', { name: 'Windows Security' }); await expect(d).toContainText('You are logged on as Hammad Shahid'); await expect(d.getByRole('button', { name: 'Change Password' })).toBeDisabled(); await page.keyboard.press('Escape'); await expect(d).toHaveCount(0); await page.keyboard.press('Control+Alt+Backspace'); await d.getByRole('button', { name: 'Lock Computer' }).click(); await expect(page.locator('html')).toHaveAttribute('data-state', 'welcome'); await page.keyboard.press('Enter'); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); await expect(page.locator('.notepad-area')).toBeVisible();
});
test('Start menu: My Computer has its own right-click menu', async ({ page }) => { await desk(page); await page.click('#start-button'); await page.locator('.sm-right .sm-item', { hasText: 'My Computer' }).click({ button: 'right' }); await pick(page, 'Manage'); await expect(app(page)).toBeVisible(); await expect(page.locator('.start-menu')).toBeHidden(); });
