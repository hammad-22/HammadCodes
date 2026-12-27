import { test, expect, desk, launch, menu } from './helpers.mjs';

const key = (page, name) => page.locator('.osk').getByRole('button', { name, exact: true }).first();
const press = async (page, ...names) => { for (const n of names) await key(page, n).click(); };

test('On-Screen Keyboard: arrows, numeric pad, Ctrl, Insert and Delete', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); const area = page.locator('.notepad-area'); await area.click(); await launch(page, 'osk'); await area.click();
  await press(page, 'a', 'b', 'c', 'Home', 'Insert', 'x', 'Insert', 'y'); await expect(area).toHaveValue('xybc'); await expect(page.locator('.window.active')).toHaveAttribute('data-app', 'notepad');
  await press(page, 'Delete', 'End', 'Numeric pad 7'); await expect(area).toHaveValue('xyc7'); await press(page, 'Num Lock', 'Numeric pad Home', 'Num Lock', 'Numeric pad +'); await expect(area).toHaveValue('+xyc7');
  await press(page, 'Ctrl', 'a', 'Shift', '!'); await expect(area).toHaveValue('!'); await press(page, 'Ctrl', 'z'); await expect(area).toHaveValue('+xyc7');
  await press(page, 'Alt', 'f'); await expect(page.locator('.menu')).toBeVisible(); await press(page, 'Escape'); await press(page, 'Shortcut menu'); await page.getByRole('menuitem', { name: 'Select All' }).click(); await press(page, 'Backspace'); await expect(area).toHaveValue('');
});

test('On-Screen Keyboard: plays a game, opens the Start menu and walks through it', async ({ page }) => {
  await desk(page); await launch(page, 'mines'); await launch(page, 'osk'); await page.locator('.window[data-app="mines"] .title-text').click(); await press(page, 'F2'); await page.evaluate(() => XP.os.wm.windows.find((w) => w.appId === 'osk').setRect({ x: 520 }));
  await press(page, 'Start menu'); await expect(page.locator('#start-menu')).toBeVisible(); await press(page, 'Down'); await expect(page.locator('#start-menu')).toBeVisible(); expect(await page.evaluate(() => !!document.activeElement.closest('#start-menu'))).toBe(true); await press(page, 'Escape'); await expect(page.locator('#start-menu')).toHaveCount(0);
});

test('On-Screen Keyboard: layouts, hover to select and picking with one key', async ({ page }) => {
  await desk(page); await launch(page, 'notepad'); const area = page.locator('.notepad-area'); await launch(page, 'osk'); const osk = page.locator('.window[data-app="osk"]');
  await menu(page, 'Keyboard', 'Standard Keyboard'); await expect(page.locator('.osk-pad')).toHaveCount(0); await osk.locator('.title-text').click(); await menu(page, 'Keyboard', 'Block Layout'); await expect(page.locator('.osk')).toHaveClass(/block/);
  await osk.locator('.title-text').click(); await menu(page, 'Settings', 'Typing Mode'); await page.getByLabel('Hover to select').check(); await page.getByLabel('Minimum time to hover').selectOption('500'); await page.getByRole('button', { name: 'OK' }).click();
  await area.click(); await key(page, 'q').hover(); await expect(area).toHaveValue('q', { timeout: 3000 }); await page.waitForTimeout(700); await expect(area).toHaveValue('q'); await page.mouse.move(5, 5);
  await page.evaluate(() => XP.os.settings.set('osk', { ...XP.os.settings.get('osk'), mode: 'scan', wait: 700 })); await area.click();
  await expect(page.locator('.osk .lit')).toContainText(['`', '1']); await page.keyboard.press('Space'); await expect(page.locator('.osk .lit')).toHaveCount(1); await page.waitForFunction(() => document.querySelector('.osk .lit').textContent === '3'); await page.keyboard.press('Space'); await expect(area).toHaveValue('q3');
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); await launch(page, 'osk'); await expect(page.locator('.osk')).toHaveClass(/block/);
});

test('Volume Control: every Mute box is clear of its slider', async ({ page }) => {
  await desk(page); await launch(page, 'volume'); for (const s of await page.locator('.mix > section').all()) { const a = await s.locator('.up').boundingBox(), r = await s.locator('.up input').boundingBox(), b = await s.locator('label').boundingBox(); expect(Math.max(a.y + a.height, r.y + r.height)).toBeLessThanOrEqual(b.y + 1); }
});
