import { test, expect, desk, launch, menu } from './helpers.mjs';

const rect = (page) => page.evaluate(() => { const w = XP.os.wm.windows.find((q) => q.appId === 'dancer'); return { ...w.rect }; });

test('Dancer: waits for music, dances to Media Player, and stops with it', async ({ page }) => {
  await desk(page); await launch(page, 'media'); const m = page.locator('.window[data-app="media"]'); await menu(page, 'Tools', 'Show Dancer'); const d = page.locator('.window[data-app="dancer"]'), spot = d.locator('.dancer-spot'); await expect(spot).toHaveAttribute('aria-label', /Waiting for music/);
  await m.getByRole('button', { name: 'Play', exact: true }).click(); await expect(spot).toHaveAttribute('aria-label', /Dancing: Disco/); await m.getByRole('button', { name: 'Stop', exact: true }).click(); await expect(spot).toHaveAttribute('aria-label', /Waiting for music/);
  const image = () => d.locator('canvas').evaluate((c) => c.toDataURL()); const a = await image(); await page.waitForTimeout(400); expect(await image()).not.toBe(a);
});

test('Dancer: moves by mouse and keyboard, and its menu changes who, how and how large', async ({ page }) => {
  await desk(page); await launch(page, 'dancer'); const spot = page.locator('.dancer-spot'); await expect(spot).toBeFocused(); const a = await rect(page); await page.keyboard.press('Shift+ArrowLeft'); await page.keyboard.press('ArrowUp'); let b = await rect(page); expect([a.x - b.x, a.y - b.y]).toEqual([40, 10]);
  const at = await spot.boundingBox(); await page.mouse.move(at.x + 60, at.y + 100); await page.mouse.down(); await page.mouse.move(at.x - 90, at.y - 20, { steps: 5 }); await page.mouse.up(); const c = await rect(page); expect([b.x - c.x, b.y - c.y]).toEqual([150, 120]); await expect(page.locator('.menu')).toHaveCount(0);
  await page.keyboard.press('Enter'); await page.getByRole('menuitem', { name: 'Size' }).hover(); await page.getByRole('menuitemradio', { name: 'Large' }).click(); await expect.poll(async () => (await rect(page)).w).toBe(250);
  await spot.click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Dancer' }).hover(); await page.getByRole('menuitemradio', { name: /Tick/ }).click(); await expect(spot).toHaveAttribute('aria-label', /^Tick/);
  await launch(page, 'calculator'); expect(await page.evaluate(() => { const [x, y] = ['dancer', 'calculator'].map((id) => +getComputedStyle(XP.os.wm.windows.find((w) => w.appId === id).el).zIndex); return x > y; })).toBe(true);
  await spot.click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Close' }).click(); await expect(spot).toHaveCount(0);
});

test('Wallpaper Changer: shows a folder on the desktop, moves on, and gives the background back', async ({ page }) => {
  await desk(page); await page.clock.install(); const paper = page.locator('#wallpaper'), was = await paper.evaluate((e) => e.style.backgroundImage); await launch(page, 'wpchanger'); const w = page.locator('.window[data-app="wpchanger"]'); await expect(w).toContainText('3 pictures'); await w.getByRole('button', { name: 'Next Picture' }).click(); await expect(w).toContainText('Golden Hour');
  await w.getByLabel('Change the desktop picture by itself').check(); await w.getByLabel('Change every:').selectOption('1'); await expect(paper).not.toHaveAttribute('data-wallpaper', 'show'); await w.getByRole('button', { name: 'OK' }).click(); await expect(paper).toHaveAttribute('data-wallpaper', 'show');
  const now = () => paper.evaluate((e) => e.style.backgroundImage), one = await now(); await page.clock.runFor(61_000); const two = await now(); expect(two).not.toBe(one); await page.locator('#icons').click({ button: 'right', position: { x: 600, y: 300 } }); await page.getByRole('menuitem', { name: 'Next Desktop Picture' }).click(); expect(await now()).not.toBe(two);
  await page.evaluate(() => XP.os.settings.set('wallpaper', 'golden')); await expect(paper).toHaveAttribute('data-wallpaper', 'golden'); expect(await page.evaluate(() => XP.os.settings.get('slideShow').on)).toBe(false); await page.evaluate(() => XP.os.settings.set('wallpaper', 'meadow')); expect(await now()).toBe(was);
});

test('Display Settings: color quality, Advanced and Troubleshoot; Task Manager shows its whole Performance page', async ({ page }) => {
  await desk(page); await launch(page, 'display', { tab: 'settings' }); const d = page.locator('.window[data-app="display"]'); await expect(d).toContainText('1280 by'); await d.getByLabel('Colors on this screen:').selectOption('8'); await d.getByRole('button', { name: 'Apply' }).click(); await expect(page.locator('html')).toHaveClass(/all-256/); expect(await page.evaluate(() => getComputedStyle(document.documentElement).filter)).toContain('colors-256');
  await d.getByLabel('Colors on this screen:').selectOption('32'); await d.getByRole('button', { name: 'Apply' }).click(); await expect(page.locator('html')).not.toHaveClass(/all-/); await d.getByRole('button', { name: 'Advanced' }).click(); await expect(page.getByRole('button', { name: 'Reset Windows...' })).toBeVisible(); await page.keyboard.press('Escape'); await d.getByRole('button', { name: 'Troubleshoot...' }).click(); await expect(page.locator('.window[data-app="help"]')).toContainText('Change how Windows looks');
  await launch(page, 'taskmgr'); const t = page.locator('.window[data-app="taskmgr"]'); await t.getByRole('tab', { name: 'Performance' }).click(); await expect(t).toContainText('Totals'); const box = await t.locator('.tab-panel, [role="tabpanel"]').first().evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]); expect(box).toEqual([0, 0]);
});
