import { test, expect, desk, launch } from './helpers.mjs';

const app = (page) => page.locator('.window[data-app="sigverif"]'), press = (at, name) => at.getByRole('button', { name, exact: true }).last().click(), active = (page) => page.locator('.window.active');

test('every file of the site is signed, and the log says so', async ({ page }) => {
  await desk(page); await launch(page, 'run'); await page.keyboard.type('sigverif'); await page.keyboard.press('Enter'); await press(app(page), 'Start'); await expect(active(page)).toContainText('Your files have been scanned and verified', { timeout: 20_000 }); await page.keyboard.press('Enter'); await expect(app(page).locator('.sig-now')).toContainText(/Files found: \d{3}, signed: \d{3}, not signed: 0, not scanned: 0/);
  await press(app(page), 'Advanced'); await active(page).getByRole('tab', { name: 'Logging' }).click(); await press(active(page), 'View Log'); await expect(page.locator('.notepad-area')).toHaveValue(/Microsoft Signature Verification[\s\S]*\[js\/apps\][\s\S]*paint\.js +[\d.]+ KB[\s\S]*Signed/);
});
test('a changed file is named, and SFC /SCANNOW fetches it again', async ({ page }) => {
  let broken = true; await page.route('**/assets/favicon.svg', async (r) => (broken ? r.fulfill({ body: '<svg/>', contentType: 'image/svg+xml' }) : r.continue()));
  await desk(page); await launch(page, 'sigverif'); await press(app(page), 'Start'); await expect(active(page).locator('.title-text')).toHaveText('Signature Verification Results', { timeout: 20_000 }); await expect(active(page).locator('tbody tr')).toHaveCount(1); await expect(active(page).locator('tbody tr')).toContainText(/favicon\.svgassets.*Not Signed/); await press(active(page), 'Close');
  await launch(page, 'cmd'); await page.locator('.cmd-input').fill('sfc'); await page.keyboard.press('Enter'); await expect(page.locator('.cmd-out')).toContainText('SFC [/SCANNOW]'); await page.locator('.cmd-input').fill('sfc /scannow'); await page.keyboard.press('Enter'); await expect(page.locator('.cmd-out')).toContainText('Not replaced  assets/favicon.svg', { timeout: 20_000 });
  broken = false; await page.locator('.cmd-input').fill('sfc /scannow'); await page.keyboard.press('Enter'); await expect(page.locator('.cmd-out')).toContainText(/found nothing wrong/, { timeout: 20_000 });
});
test('Advanced looks at the visitor\'s own files instead, and Stop ends a check', async ({ page }) => {
  await desk(page); await page.evaluate(() => { const f = XP.os.vfs.mkdir('documents', 'Deep'); XP.os.vfs.write(f.id, 'low.txt', 'a'); XP.os.vfs.write('documents', 'top.txt', 'b'); }); await launch(page, 'sigverif'); await press(app(page), 'Advanced'); const s = active(page); await expect(s.getByLabel('Scan this file type:')).toBeDisabled(); await s.getByLabel('Look for other files').check(); await s.getByLabel('Scan this file type:').selectOption('*.txt'); await s.getByLabel('Include subfolders').uncheck(); await press(s, 'OK');
  await press(app(page), 'Start'); await expect(active(page).locator('tbody')).toContainText('top.txt'); await expect(active(page).locator('tbody')).not.toContainText('low.txt'); await press(active(page), 'Close'); await press(app(page), 'Advanced'); await active(page).getByLabel('Notify me if any system files').check(); await press(active(page), 'OK');
  await page.route('**/js/**', async (r) => { await new Promise((d) => setTimeout(d, 300)); r.continue().catch(() => {}); }); await press(app(page), 'Start'); await press(app(page), 'Stop'); await expect(app(page).locator('.sig-now')).toHaveText('The check was stopped.'); await expect(app(page).getByRole('button', { name: 'Start' })).toBeEnabled();
});
