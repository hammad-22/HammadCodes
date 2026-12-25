import { test, expect, desk, launch } from './helpers.mjs';

test('dxdiag: the cube is really drawn in 3D and turns, sound plays nine notes, and the answers are in the saved report', { annotation: { type: 'software-webgl' } }, async ({ page }) => {
  await desk(page); await launch(page, 'run'); await page.locator('.window.active input').fill('dxdiag'); await page.keyboard.press('Enter');
  const w = page.locator('[data-app="dxdiag"]'), yes = () => page.getByRole('alertdialog').getByRole('button', { name: 'Yes' }).click(); await expect(w).toContainText('Current Date/Time');
  await w.getByRole('button', { name: 'Next Page' }).click(); await expect(w.getByRole('tab', { name: 'Display' })).toHaveAttribute('aria-selected', 'true'); await expect(w).toContainText('WebGL 2.0');
  await w.getByRole('button', { name: 'Test Direct3D' }).click(); await yes();
  const shot = () => page.locator('.dx-stage canvas').screenshot(), colors = (png) => page.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let yellow = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 90 && d[k + 2] < d[k] * 0.6) yellow++; return yellow / (d.length / 4); }, png.toString('base64'));
  await expect(page.locator('.dx-stage canvas')).toBeVisible(); const a = await shot(); await page.waitForTimeout(500); const b = await shot(); expect(a.equals(b)).toBe(false); for (const s of [a, b]) { const part = await colors(s); expect(part).toBeGreaterThan(0.08); expect(part).toBeLessThan(0.7); }
  await expect(page.getByText('Did you see the spinning cube?')).toBeVisible({ timeout: 15000 }); await yes(); await expect(w).toContainText('Direct3D test results: All tests were successful.');
  await w.getByRole('button', { name: 'Test DirectDraw' }).click(); await yes(); await page.locator('.dx-stage').getByRole('button', { name: 'Stop' }).click(); await expect(w).toContainText('To test drawing'); // stopped is not a result
  await w.getByRole('tab', { name: 'Sound' }).click(); await w.getByRole('button', { name: 'Test DirectSound' }).click(); await yes(); await expect(page.locator('.dx-now')).toHaveText('8000 Hz, 8 bit: left speaker'); await expect(page.locator('.dx-now')).toHaveText('44100 Hz, 16 bit: both speakers', { timeout: 9000 });
  await page.getByRole('alertdialog').getByRole('button', { name: 'No' }).click(); await expect(w).toContainText('you did not see or hear it'); await expect(w).toContainText('Sample rate');
  await w.getByRole('tab', { name: 'Input' }).click(); await page.keyboard.press('q'); await expect(w.locator('.dx-last')).toHaveText('Keyboard: q'); await w.locator('.dx-facts').click(); await expect(w.locator('.dx-last')).toHaveText('Mouse: left button');
  await w.getByRole('button', { name: 'Save All Information...' }).click(); await page.keyboard.press('Enter'); await expect.poll(() => page.evaluate(() => XP.os.vfs.childNamed('documents', 'DxDiag.txt')?.content || '')).toContain('Direct3D test results: All tests were successful.');
});
test('dxdiag without 3D graphics says so and does not offer the cube', async ({ page }) => {
  await page.addInitScript(() => { const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, o) { return kind.startsWith('webgl') ? null : was.call(this, kind, o); }; });
  await desk(page); const w = await launch(page, 'dxdiag'); await w.getByRole('tab', { name: 'Display' }).click(); await expect(w).toContainText('offers no 3D graphics'); await expect(w.getByRole('button', { name: 'Test Direct3D' })).toBeDisabled();
});
