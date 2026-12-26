import { test, expect, desk, launch } from './helpers.mjs';

const set = (page, o) => page.evaluate((x) => { for (const [k, v] of Object.entries(x)) XP.os.settings.set(k, v); }, o), get = (page, k) => page.evaluate((x) => XP.os.settings.get(x), k);
const taps = async (page, n = 5) => { for (let i = 0; i < n; i++) await page.keyboard.press('Shift'); };
const light = (page) => page.locator('#tray-sticky');

test('Shift five times offers StickyKeys: Cancel, OK, off again, and Settings', async ({ page }) => {
  await desk(page); const box = page.getByRole('alertdialog', { name: 'StickyKeys' });
  await taps(page, 4); await page.keyboard.press('ArrowDown'); await taps(page, 4); await expect(box).toHaveCount(0); await page.keyboard.press('ArrowDown');
  await taps(page); await expect(box).toContainText('pressed the SHIFT key 5 times'); await box.getByRole('button', { name: 'Cancel' }).click(); expect(await get(page, 'stickyKeys')).toBe(false);
  await taps(page); await box.getByRole('button', { name: 'OK' }).click(); expect(await get(page, 'stickyKeys')).toBe(true); await expect(light(page)).toBeVisible();
  await taps(page); expect(await get(page, 'stickyKeys')).toBe(false); await expect(light(page)).toHaveCount(0);
  await taps(page); await box.getByRole('button', { name: 'Settings' }).click(); const w = page.locator('.window[data-app="access"]'); await expect(w.getByLabel('Use StickyKeys')).toBeVisible();
  await w.getByRole('button', { name: 'Settings for StickyKeys' }).click(); const more = page.getByRole('alertdialog', { name: 'Settings for StickyKeys' }); await more.getByLabel('Offer it when Shift is pressed five times').uncheck(); await more.getByRole('button', { name: 'OK' }).click();
  await w.getByRole('button', { name: 'OK', exact: true }).click(); expect(await get(page, 'stickyHotkey')).toBe(false); await taps(page); await expect(box).toHaveCount(0);
});
test('StickyKeys types capitals and marks, locks, and works editing keys', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); await set(page, { stickyKeys: true }); const area = page.locator('.window[data-app="notepad"] textarea'); await area.focus();
  await page.keyboard.press('Shift'); await expect(light(page)).toHaveAttribute('aria-label', 'StickyKeys: Shift held'); await page.keyboard.press('h'); await page.keyboard.press('i'); await page.keyboard.press('Shift'); await page.keyboard.press('1'); await expect(area).toHaveValue('Hi!');
  await page.keyboard.press('Shift'); await page.keyboard.press('Shift'); await expect(light(page)).toHaveAttribute('aria-label', 'StickyKeys: Shift locked'); await page.keyboard.type('ab'); await page.keyboard.press('Shift'); await page.keyboard.type('c'); await expect(area).toHaveValue('Hi!ABc');
  await page.keyboard.press('Shift'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Backspace'); await expect(area).toHaveValue('Hi!AB');
  await page.keyboard.press('Control'); await page.keyboard.press('a'); expect(await area.evaluate((a) => a.selectionEnd - a.selectionStart)).toBe(5); await page.keyboard.type('x'); await page.keyboard.press('Control'); await page.keyboard.press('z'); await expect(area).toHaveValue('Hi!AB');
  await page.keyboard.press('Control'); await page.keyboard.press('s'); await expect(page.getByRole('dialog', { name: 'Save As' })).toBeVisible(); await page.keyboard.press('Escape');
});
test('StickyKeys: menus, shortcuts and clicks count as the other key, and two keys at once turn it off', async ({ page }) => {
  await desk(page); await set(page, { stickyKeys: true }); await launch(page, 'notepad');
  await page.keyboard.press('Alt'); await page.keyboard.press('f'); await expect(page.getByRole('menuitem', { name: 'New', exact: false }).first()).toBeVisible(); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.keyboard.press('Control'); await page.keyboard.press('Alt'); await page.keyboard.press('q'); await expect(page.locator('.window[data-app="notepad"]')).toHaveCount(0);
  const items = page.locator('#icons .fv-item'); await items.nth(0).click(); await page.keyboard.press('Control'); await items.nth(2).click(); await expect(page.locator('#icons .fv-item[aria-selected="true"]')).toHaveCount(2); await expect(light(page)).toHaveAttribute('aria-label', 'StickyKeys: on');
  await page.keyboard.press('Control+a'); expect(await get(page, 'stickyKeys')).toBe(false);
});
test('FilterKeys passes over quick repeats, and Right Shift held for eight seconds offers it', async ({ page }) => {
  await page.clock.install(); await desk(page); await page.keyboard.down('ShiftRight'); await page.clock.runFor(7000); await expect(page.getByRole('alertdialog')).toHaveCount(0); await page.clock.runFor(1200); const box = page.getByRole('alertdialog', { name: 'FilterKeys' }); await expect(box).toBeVisible(); await page.keyboard.up('ShiftRight');
  await box.getByRole('button', { name: 'OK' }).click(); await launch(page, 'notepad'); await page.clock.runFor(400); const area = page.locator('.window[data-app="notepad"] textarea'); await area.focus();
  await page.keyboard.press('a'); await page.keyboard.press('a'); await page.keyboard.press('b'); await expect(area).toHaveValue('ab'); await page.clock.runFor(600); await page.keyboard.press('b'); await expect(area).toHaveValue('abb');
  await page.keyboard.down('c'); await page.keyboard.down('c'); await page.keyboard.down('c'); await page.keyboard.up('c'); await expect(area).toHaveValue('abbc');
});
test('Shift in pinball works the flippers without opening StickyKeys', async ({ page }) => {
  test.info().annotations.push({ type: 'software-webgl' }); await desk(page); await launch(page, 'orbit'); await taps(page, 6); await page.waitForTimeout(100); await expect(page.getByRole('alertdialog')).toHaveCount(0);
});
test('folder tree: * opens all of a branch, - closes it, letters jump, F3 searches', async ({ page }) => {
  await desk(page); await set(page, { explorerFolders: true }); await launch(page, 'explorer', { folder: 'documents' }); const w = page.locator('.window[data-app="explorer"]'), tree = w.getByRole('tree'), rows = tree.getByRole('treeitem'); await tree.focus();
  await page.keyboard.press('Home'); await page.keyboard.press('*'); const all = await rows.count(); await expect(tree.locator('[aria-expanded="false"]')).toHaveCount(0);
  await page.keyboard.press('-'); await expect(rows).toHaveCount(1); await page.keyboard.press('+'); expect(await rows.count()).toBeGreaterThan(1); expect(all).toBeGreaterThan(5);
  await page.keyboard.press('r'); await expect(tree.locator('[aria-selected="true"]')).toContainText('Recycle Bin'); await page.keyboard.press('F3'); await expect(page.locator('.window[data-app="search"]')).toBeVisible();
  await page.keyboard.press('Control+Alt+e'); await expect(page.getByRole('dialog', { name: 'My Computer' })).toBeVisible();
});
test('Taskbar Magnifier follows the pointer, changes size, and goes away', async ({ page }) => {
  await desk(page); await page.locator('#taskbar').click({ button: 'right', position: { x: 600, y: 12 } }); await page.getByRole('menuitem', { name: 'Toolbars' }).hover(); await page.getByRole('menuitemcheckbox', { name: 'Taskbar Magnifier' }).click();
  const lens = page.locator('.mag-band'), frame = lens.locator('iframe'); await expect(lens).toHaveAttribute('aria-label', 'Taskbar Magnifier, 2 times larger'); await expect(lens.frameLocator('iframe').locator('#icons')).toBeAttached();
  const b = await page.locator('#icons .fv-name').first().boundingBox(), x = Math.round(b.x + b.width / 2) + 60, y = Math.round(b.y + 200); await page.mouse.move(x, y); const at = () => frame.evaluate((f) => new DOMMatrix(getComputedStyle(f).transform)).then((m) => [m.a, Math.round(m.e), Math.round(m.f)]);
  const inner = await lens.evaluate((l) => [l.clientWidth, l.clientHeight]); await expect.poll(at).toEqual([2, Math.round(inner[0] / 2 - x * 2), Math.round(inner[1] / 2 - y * 2)]);
  await lens.click(); await expect(lens).toHaveAttribute('aria-label', 'Taskbar Magnifier, 3 times larger'); await expect.poll(async () => (await at())[0]).toBe(3);
  await page.reload(); await expect(lens).toBeVisible(); await set(page, { magBand: false }); await expect(lens).toHaveCount(0);
});
