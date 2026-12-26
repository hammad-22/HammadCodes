import { test, expect, desk, launch } from './helpers.mjs';

const set = (page, o) => page.evaluate((x) => { for (const [k, v] of Object.entries(x)) XP.os.settings.set(k, v); }, o), get = (page, k) => page.evaluate((x) => XP.os.settings.get(x), k);
/** Starts from the real mouse, then steers our pointer over a point with the number pad. */
async function steer(page, x, y) {
  const at = () => page.locator('.mk-pointer').evaluate((i) => { const m = new DOMMatrix(getComputedStyle(i).transform); return [m.e, m.f]; });
  if (!(await page.locator('.mk-pointer').count())) await page.keyboard.press('Numpad6');
  for (let i = 0; i < 250; i++) { const [a, b] = await at(), dx = x - a, dy = y - b; if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return; const k = Math.abs(dx) >= 5 ? (dx > 0 ? 'Numpad6' : 'Numpad4') : dy > 0 ? 'Numpad2' : 'Numpad8', far = Math.abs(Math.abs(dx) >= 5 ? dx : dy); await page.keyboard.down(k); if (far > 20) await page.waitForTimeout(Math.min(1200, Math.sqrt(far / 225) * 800)); await page.keyboard.up(k); }
  throw new Error('the pointer never arrived');
}
const over = async (page, target, off = [0, 0]) => { const b = await target.boundingBox(); await steer(page, b.x + b.width / 2 + off[0], b.y + b.height / 2 + off[1]); };
const start = async (page) => { await desk(page); await page.mouse.move(500, 300); await set(page, { mouseKeys: true, mouseKeysNum: false }); };

test('MouseKeys: click, double-click, right-click, and the mouse takes over again', async ({ page }) => {
  test.setTimeout(60_000); await start(page); const start_ = page.locator('#start-button, #taskbar button').first(), pointer = page.locator('.mk-pointer');
  await over(page, start_); await expect(pointer).toBeVisible(); await page.keyboard.press('Numpad5'); await expect(page.locator('.start-menu')).toBeVisible(); await page.keyboard.press('Escape');
  const item = page.locator('#icons .fv-item').nth(2); await over(page, item); await page.keyboard.press('Numpad5'); await expect(item).toHaveAttribute('aria-selected', 'true'); await page.keyboard.press('NumpadSubtract'); await expect(page.locator('#tray-mousekeys')).toHaveAttribute('aria-label', 'MouseKeys: right button');
  await page.keyboard.press('Numpad5'); await expect(page.getByRole('menuitem', { name: 'Open', exact: true })).toBeVisible(); await page.keyboard.press('Escape'); await page.keyboard.press('NumpadDivide'); await page.keyboard.press('NumpadAdd'); await expect(page.locator('.window.active')).toBeVisible();
  await page.mouse.move(520, 320); await expect(pointer).toHaveCount(0); await set(page, { mouseKeys: false }); await expect(page.locator('#tray-mousekeys')).toHaveCount(0);
});
test('MouseKeys: 0 and the point key drag a window, check boxes and text boxes work', async ({ page }) => {
  test.setTimeout(60_000); await start(page); await launch(page, 'notepad'); const w = page.locator('.window[data-app="notepad"]'), bar = w.locator('.titlebar'); await w.locator('textarea').fill('hello there'); const was = await w.boundingBox();
  await over(page, bar, [0, 0]); await page.keyboard.press('Numpad0'); await expect(page.locator('#tray-mousekeys')).toHaveAttribute('aria-label', /held down/); await page.keyboard.down('Numpad3'); await page.waitForTimeout(500); await page.keyboard.up('Numpad3'); await page.keyboard.press('NumpadDecimal');
  const now = await w.boundingBox(); expect(now.x).toBeGreaterThan(was.x + 20); expect(now.y).toBeGreaterThan(was.y + 20); await page.keyboard.down('Numpad4'); await page.waitForTimeout(200); await page.keyboard.up('Numpad4'); expect(await w.boundingBox()).toEqual(now);
  const area = w.locator('textarea'), b = await area.boundingBox(); await steer(page, b.x + 7, b.y + 10); await page.keyboard.press('Numpad5'); await expect(area).toBeFocused(); expect(await area.evaluate((a) => a.selectionStart)).toBeLessThan(4);
  await page.evaluate(() => XP.os.wm.active.destroy()); await launch(page, 'access'); const box = page.getByLabel('Use ToggleKeys'); await over(page, box); await page.keyboard.press('Numpad5'); await expect(box).toBeChecked();
});
test('MouseKeys: Alt, Shift and Num Lock offer it, and Num Lock decides who gets the number pad', async ({ page }) => {
  await desk(page); await page.keyboard.press('Alt+Shift+NumLock'); const box = page.getByRole('alertdialog', { name: 'MouseKeys' }); await box.getByRole('button', { name: 'OK' }).click(); expect(await get(page, 'mouseKeys')).toBe(true);
  await page.keyboard.press('Numpad6'); await expect(page.locator('.mk-pointer')).toHaveCount(0); // Num Lock is off here, and the setting asks for on
  await page.keyboard.press('Alt+Shift+NumLock'); expect(await get(page, 'mouseKeys')).toBe(false);
});
test('a settings window follows a change made elsewhere, keeps its own, and OK does not undo it', async ({ page }) => {
  await desk(page); await launch(page, 'access'); const w = page.locator('.window[data-app="access"]'); await w.getByLabel('Use ToggleKeys').check();
  await set(page, { stickyKeys: true }); await expect(w.getByLabel('Use StickyKeys')).toBeChecked(); await expect(w.getByLabel('Use ToggleKeys')).toBeChecked(); await expect(w.getByLabel('Use ToggleKeys')).toBeFocused();
  await w.getByRole('button', { name: 'OK', exact: true }).click(); expect([await get(page, 'stickyKeys'), await get(page, 'toggleKeys')]).toEqual([true, true]);
});
