import { test, expect, desk, launch } from './helpers.mjs';

const start = async (page) => { await desk(page); await launch(page, 'cmd'); const w = page.locator('.window[data-app="cmd"]').first(), input = w.locator('.cmd-input'); return { w, input, run: async (t) => { await input.fill(t); await input.press('Enter'); } }; };
const underIcon = async (page, w, ...names) => { await w.locator('.title-icon, .window-icon').first().click(); for (const n of names) await page.locator('.menu').getByRole('menuitem', { name: n }).last().click(); };

test('Command Prompt: Properties change this window, or every new one', async ({ page }) => {
  const { w } = await start(page), box = w.locator('.cmd'), color = () => box.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color, getComputedStyle(e).fontSize]); expect(await color()).toEqual(['rgb(0, 0, 0)', 'rgb(192, 192, 192)', '13px']);
  await underIcon(page, w, 'Properties'); const d = page.locator('.window.dialog', { hasText: 'Cursor Size' }); await d.getByLabel('Large').check(); await d.getByRole('tab', { name: 'Font' }).click(); const p = page.locator('.window.dialog').first(); await p.getByLabel('Size:').selectOption('18');
  await p.getByRole('tab', { name: 'Layout' }).click(); await p.getByLabel('Width:').fill('60'); await p.getByRole('tab', { name: 'Colors' }).click(); await p.getByLabel('Screen Background').check(); await p.getByRole('radio', { name: 'Blue', exact: true }).click();
  await p.getByRole('button', { name: 'OK' }).click(); await page.locator('.window.active').getByRole('button', { name: 'OK' }).click(); await expect(page.locator('.window.dialog')).toHaveCount(0);
  expect(await color()).toEqual(['rgb(0, 0, 128)', 'rgb(192, 192, 192)', '18px']); await expect(box).toHaveAttribute('data-cursor', 'large'); expect(await page.evaluate(() => XP.os.settings.get('console').back)).toBe(0);
  await underIcon(page, w, 'Properties'); await p.getByRole('tab', { name: 'Layout' }).click(); await expect(p.getByLabel('Width:')).toHaveValue('60'); await p.getByRole('button', { name: 'OK' }).click(); await page.getByLabel('Save properties for future windows').check(); await page.locator('.window.active').getByRole('button', { name: 'OK' }).click();
  await page.evaluate(() => XP.launch('cmd', {}, { force: true })); await expect(page.locator('.window[data-app="cmd"]')).toHaveCount(2); expect(await page.locator('.window[data-app="cmd"] .cmd').last().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(0, 0, 128)');
});

test('Command Prompt: F3, F7, F8 and F9 bring back commands', async ({ page }) => {
  const { w, input, run } = await start(page); for (const t of ['ver', 'echo one', 'echo two', 'vol']) await run(t);
  await input.press('F7'); const list = page.getByLabel('Command history'); await expect(list.locator('option')).toHaveText(['0: ver', '1: echo one', '2: echo two', '3: vol']); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await expect(list).toHaveCount(0); await expect(w.locator('.cmd-out')).toContainText('>echo one\none', { useInnerText: true }); await expect(input).toBeFocused();
  await input.fill('ec'); await input.press('F8'); await expect(input).toHaveValue('echo one'); await input.press('F8'); await expect(input).toHaveValue('echo two'); await input.press('Escape'); await input.press('F9'); await page.getByLabel('Enter command number:').fill('0'); await page.keyboard.press('Enter'); await expect(input).toHaveValue('ver');
  await input.fill('v'); await input.press('F3'); await expect(input).toHaveValue('vcho one'); await run('cls'); await run('doskey /history'); await expect(w.locator('.cmd-out')).toContainText('doskey /history');
  await input.press('Alt+F7'); await input.press('F7'); await expect(list).toHaveCount(0);
  await input.fill('abc'); await input.press('Home'); await input.press('Insert'); await page.keyboard.type('X'); await expect(input).toHaveValue('Xbc');
});

test('Command Prompt: Edit menu, full screen, and several pasted lines', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); const { w, input, run } = await start(page), out = w.locator('.cmd-out'); await run('echo needle in here');
  await w.locator('.cmd').click({ button: 'right', position: { x: 200, y: 200 } }); await page.getByRole('menuitem', { name: 'Find' }).click(); await page.getByLabel('Find what:').fill('NEEDLE'); await page.keyboard.press('Enter'); await expect.poll(() => page.evaluate(() => String(getSelection()))).toBe('needle');
  await underIcon(page, w, 'Edit', 'Copy'); await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('needle');
  await page.evaluate(() => navigator.clipboard.writeText('echo first line\necho second line\necho not yet')); await underIcon(page, w, 'Edit', 'Paste'); await expect(out).toContainText('second line'); await expect(input).toHaveValue('echo not yet');
  await input.press('Alt+Enter'); await expect(w).toHaveClass(/web-full/); await input.press('Alt+Enter'); await expect(w).not.toHaveClass(/web-full/);
});

test('Command Prompt: XCOPY takes whole folders, and FC compares files', async ({ page }) => {
  const { w, input, run } = await start(page), out = w.locator('.cmd-out'); for (const t of ['md aa', 'md aa\\in', 'echo one > aa\\a.txt', 'echo two > aa\\in\\b.txt', 'xcopy aa bb']) await run(t); await expect(out).toContainText('1 File(s) copied');
  await run('xcopy aa bb /s'); await expect(w.locator('.cmd-prompt')).toContainText('Overwrite'); await input.fill('n'); await input.press('Enter'); await expect(out).toContainText('aa\\in\\b.txt'); await run('type bb\\in\\b.txt'); await expect(out).toContainText('two');
  await run('fc aa\\a.txt bb\\a.txt'); await expect(out).toContainText('no differences encountered'); await run('fc aa\\a.txt aa\\in\\b.txt'); await expect(out).toContainText('***** B.TXT'); await run('xcopy aa aa\\in /s'); await expect(out).toContainText('cyclic');
});
