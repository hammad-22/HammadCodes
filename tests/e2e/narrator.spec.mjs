import { test, expect, desk, launch } from './helpers.mjs';

/** A stand-in voice that writes down what it is asked to say. */
const voice = (page, local = true) => page.addInitScript((isLocal) => {
  window.said = [];
  const fake = new EventTarget();
  Object.assign(fake, { getVoices: () => [{ name: 'Test Voice', lang: 'en-US', default: true, localService: isLocal }], speak: (u) => window.said.push(u.text), cancel() {} });
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
}, local);
const said = (page) => page.evaluate(() => window.said.join(' | '));
const active = (page) => page.locator('section.window.active');

test('Narrator reads focus, typed keys and check boxes, and stops when closed', async ({ page }) => {
  await voice(page); await desk(page); const win = await launch(page, 'narrator');
  await expect(win).toContainText('Speaking with Test Voice'); await expect.poll(() => said(page)).toContain('Narrator is running.');
  await win.getByLabel('Announce events on screen').focus(); await expect.poll(() => said(page)).toContain('Announce events on screen, check box, checked');
  await page.keyboard.press('Space'); await expect.poll(() => said(page)).toContain('Announce events on screen, check box, not checked');
  await launch(page, 'notepad'); await expect.poll(() => said(page)).toContain('Notepad, window.'); await page.keyboard.type('hQ'); await expect.poll(() => said(page)).toContain('h | capital Q');
  await page.evaluate(() => { XP.os.wm.windows.find((w) => w.appId === 'narrator').close(); window.said = []; }); await page.keyboard.type('x'); await page.waitForTimeout(100); expect(await said(page)).toBe('');
});
test('Narrator never uses a voice that needs a server', async ({ page }) => {
  await voice(page, false); await desk(page); const win = await launch(page, 'narrator');
  await expect(win).toContainText('no voice of its own'); await expect(win.getByRole('button', { name: 'Voice...' })).toBeDisabled(); await win.getByLabel('Read typed characters').focus();
  await expect(win.locator('.nr-line')).toContainText('Read typed characters, check box, checked'); expect(await said(page)).toBe('');
});
test('Cancel in Voice Settings puts the voice back', async ({ page }) => {
  await voice(page); await desk(page); await (await launch(page, 'narrator')).getByRole('button', { name: 'Voice...' }).click();
  const speed = active(page).getByLabel('Speed:'); await speed.focus(); await page.keyboard.press('ArrowRight'); expect(await page.evaluate(() => XP.os.settings.get('narratorRate'))).toBeCloseTo(1.1);
  await active(page).getByRole('button', { name: 'Cancel' }).click(); expect(await page.evaluate(() => XP.os.settings.get('narratorRate'))).toBe(1);
});
test('Utility Manager starts and stops programs, and can start them with Windows', async ({ page }) => {
  await voice(page); await desk(page); const win = await launch(page, 'utilman');
  await win.getByRole('listbox').focus(); await page.keyboard.press('ArrowDown'); await win.getByRole('button', { name: 'Start' }).click(); await expect(win).toContainText('Narrator is running');
  await win.getByRole('button', { name: 'Stop' }).click(); await expect(win).toContainText('Narrator is not running');
  await win.getByLabel('Start automatically when Windows starts').check(); expect(await page.evaluate(() => XP.os.settings.get('autoTools'))).toEqual(['narrator']);
  await page.waitForTimeout(600); await desk(page); await expect(page.locator('section.window', { hasText: 'Narrator reads aloud' })).toHaveCount(1);
});
test('WordPad replaces text and sets paragraph indents that survive saving', async ({ page }) => {
  await desk(page); await launch(page, 'wordpad'); const p = page.locator('.wp-page'); await p.click(); await page.keyboard.type('one two One'); await page.keyboard.press('Enter'); await page.keyboard.type('last one');
  await page.keyboard.press('Control+h'); const box = active(page); await box.getByLabel('Find what:').fill('one'); await box.getByLabel('Replace with:').fill('ones');
  await box.getByRole('button', { name: 'Replace All' }).click(); await expect(active(page)).toContainText('WordPad made 3 replacements.'); await page.keyboard.press('Enter');
  await expect(p).toContainText('ones two ones'); await expect(p).toContainText('last ones');
  await p.click(); await page.keyboard.press('Control+End'); await page.locator('.menubar').getByText('Format').click(); await page.getByRole('menuitem', { name: 'Paragraph...' }).click();
  await active(page).getByLabel('Left:').fill('0.5'); await active(page).getByLabel('First line:').fill('-0.5'); await active(page).getByLabel('Alignment:').selectOption('Center'); await active(page).getByRole('button', { name: 'OK' }).click();
  const doc = await page.evaluate(async () => { const m = await import('/js/apps/wordpad.js'); return m.fromPage(document.querySelector('.wp-page')).map((x) => [x.left, x.first, x.align]); });
  expect(doc).toEqual([[0, 0, 'left'], [0.5, -0.5, 'center']]);
});
test('WordPad puts the date where the caret was, not at the top', async ({ page }) => {
  await desk(page); await launch(page, 'wordpad'); const p = page.locator('.wp-page'); await p.click(); await page.keyboard.type('Dated: ');
  await page.locator('.menubar').getByText('Insert').click(); await page.getByRole('menuitem', { name: /Date and Time/ }).click(); await active(page).getByRole('button', { name: 'OK' }).click();
  await expect(p).toContainText(/^Dated:\s\d/);
});
test('the WordPad formatting bar fits on one line', async ({ page }) => {
  await desk(page); await launch(page, 'wordpad'); const bar = page.getByRole('toolbar', { name: 'Formatting' });
  const tops = await bar.locator('select, button').evaluateAll((all) => all.map((e) => { const b = e.getBoundingClientRect(); return Math.round((b.top + b.height / 2) / 6); })); expect(new Set(tops).size).toBe(1);
  await page.keyboard.press('Control+h'); await expect(page.locator('section.window.active .titlebar .title-icon, section.window.active .titlebar > button img, section.window.active .titlebar > button svg').first()).toBeHidden();
});
test('Character Map groups by subrange, and Advanced view can be put away', async ({ page }) => {
  await desk(page); let win = await launch(page, 'charmap'); const cells = win.locator('[role="option"][data-i]'), all = await cells.count();
  await win.getByLabel('Group by').selectOption('Greek'); await expect(cells.first()).toHaveText('\u0384'); const greek = await cells.count(); expect(greek).toBeGreaterThan(50); expect(greek).toBeLessThan(all);
  await win.getByLabel('Search for a character by name').fill('heart'); await expect(cells).toHaveCount(0); await expect(win).toContainText('No characters match.');
  await win.getByLabel('Advanced view').uncheck(); await expect(cells).toHaveCount(all); await expect(win.getByLabel('Group by')).toBeHidden();
  await page.waitForTimeout(600); await desk(page); win = await launch(page, 'charmap'); await expect(win.getByLabel('Advanced view')).not.toBeChecked();
});
