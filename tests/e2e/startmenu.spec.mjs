import { test, expect, desk, launch } from './helpers.mjs';

const pick = (page, t) => page.locator('.menu .menu-item', { hasText: t }).last().click();
const set = (page, k, v) => page.evaluate(([a, b]) => XP.os.settings.set(a, b), [k, v]);
const active = (page) => page.locator('section.window.active');

test('All Programs files every program once, under the folders XP used', async ({ page }) => {
  await desk(page); await page.click('#start-button'); await page.locator('.sm-all').click();
  await expect(page.locator('.menu').first()).toContainText('Outlook Express'); await pick(page, 'Accessories'); await pick(page, 'System Tools'); await expect(page.locator('.menu').last()).toContainText('Disk Defragmenter'); await page.keyboard.press('ArrowLeft'); await pick(page, 'Accessibility'); await pick(page, 'Magnifier'); await expect(page.locator('.magnifier, [data-app="magnifier"]').first()).toBeVisible(); await expect(page.locator('.start-menu')).toBeHidden();
});
test('My Recent Documents lists files that were opened, and can be cleared or turned off', async ({ page }) => {
  await desk(page); await page.click('#start-button'); await page.locator('.sm-docs').click(); await expect(page.locator('.menu')).toContainText('(Empty)'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.evaluate(() => { const v = XP.os.vfs; for (const n of ['One & two.txt', 'Gone.txt']) XP.os.files.open(v.create('documents', { name: n, content: 'hi' })); v.trash(v.children('documents').find((n) => n.name === 'Gone.txt').id); });
  await page.click('#start-button'); await page.locator('.sm-docs').click(); await expect(page.locator('.menu .menu-item')).toHaveText(['One & two.txt']); await pick(page, 'One & two'); await expect(active(page).locator('.title-text')).toContainText('One & two.txt');
  await launch(page, 'taskbar', { tab: 'start' }); await page.getByRole('button', { name: 'Customize...' }).click(); const box = page.locator('.window.dialog'); await box.getByRole('button', { name: 'Clear List' }).last().click(); expect(await page.evaluate(() => XP.os.settings.get('recentDocs'))).toEqual([]);
  await box.getByLabel('List my most recently opened documents').uncheck(); await box.getByLabel('Small icons').check(); await box.getByLabel(/Number of programs/).fill('2'); await box.getByRole('button', { name: 'OK' }).click(); await active(page).getByRole('button', { name: 'Cancel' }).click(); expect(await page.evaluate(() => XP.os.settings.get('startLarge'))).toBe(true);
  await set(page, 'startDocs', false); await set(page, 'startLarge', false); await set(page, 'startCount', 2); await page.click('#start-button'); await expect(page.locator('.sm-docs')).toHaveCount(0); await expect(page.locator('.sm-left .sm-big')).toHaveCount(5); expect((await page.locator('.sm-left .sm-big').first().boundingBox()).height).toBeLessThan(30);
});
test('the classic Start menu opens, works by keyboard and closes like the other one', async ({ page }) => {
  await desk(page); await launch(page, 'taskbar', { tab: 'start' }); await active(page).getByLabel('Classic Start menu').check(); await expect(active(page).locator('.start-pic')).toHaveClass(/one/); await active(page).getByRole('button', { name: 'OK' }).click();
  const start = page.locator('#start-button'), menu = page.locator('.classic-start'); await start.click(); await expect(menu).toBeVisible(); await expect(start).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('.start-menu')).toHaveCount(0);
  await start.click(); await expect(menu).toHaveCount(0); await expect(start).toHaveAttribute('aria-expanded', 'false'); await page.keyboard.press('Control+Escape'); await expect(menu).toBeVisible(); await page.keyboard.press('p'); await expect(page.locator('.menu')).toHaveCount(2); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(menu).toHaveCount(0); await expect(start).toBeFocused();
  await start.click(); await pick(page, 'Settings'); await pick(page, 'Control Panel'); await expect(active(page)).toHaveAttribute('data-app', 'control'); await expect(menu).toHaveCount(0);
  await start.click(); await pick(page, 'Turn Off'); await expect(page.locator('.power-dialog')).toBeVisible(); await page.keyboard.press('Escape'); await start.click(); await page.mouse.click(800, 200); await expect(menu).toHaveCount(0);
  await start.click({ button: 'right' }); await pick(page, 'Properties'); await expect(active(page).getByLabel('Classic Start menu')).toBeChecked();
});
test('Calculator: Scientific view by mouse and keyboard, and it is remembered', async ({ page }) => {
  await desk(page); await launch(page, 'calculator'); const w = active(page), out = w.locator('.calc-screen'), k = (x) => w.locator(`[data-k="${x}"]`), small = (await w.boundingBox()).width;
  await page.keyboard.type('12'); await w.getByRole('menuitem', { name: 'View' }).click(); await pick(page, 'Scientific'); await expect(out).toHaveText('12'); expect((await w.boundingBox()).width).toBeGreaterThan(small + 100);
  await page.keyboard.press('Escape'); await page.keyboard.type('2+3*4='); await expect(out).toHaveText('14'); await page.keyboard.type('(2+3)*4='); await expect(out).toHaveText('20');
  await page.keyboard.type('.5is'); await expect(out).toHaveText('30'); await expect(w.getByLabel('Inv')).not.toBeChecked(); await w.getByLabel('Radians').check(); await k('pi').click(); await k('cos').click(); await expect(out).toHaveText('-1');
  await page.keyboard.press('Escape'); await page.keyboard.type('255'); await w.getByLabel('Hex').check(); await expect(out).toHaveText('FF'); await expect(k('sin')).toBeDisabled(); await expect(w.getByLabel('Radians')).toBeHidden(); await page.keyboard.type('+c='); await expect(out).toHaveText('10B'); await w.getByLabel('Byte').check(); await expect(out).toHaveText('B'); await page.keyboard.press('F8'); await expect(out).toHaveText('1011'); await expect(k('2')).toBeDisabled(); await page.keyboard.press('F6');
  await w.getByRole('menuitem', { name: 'View' }).click(); await pick(page, 'Digit Grouping'); await page.keyboard.press('Escape'); await page.keyboard.type('1234567'); await expect(out).toHaveText('1,234,567'); await page.keyboard.type('/0='); await expect(out).toContainText('zero');
  await page.evaluate(() => XP.os.wm.active.close()); await launch(page, 'calculator'); await expect(active(page).locator('.sci-keys')).toBeVisible();
});
test('Calculator: the statistics box feeds Ave, Sum and s', async ({ page }) => {
  await desk(page); await set(page, 'calcView', 'scientific'); await launch(page, 'calculator'); const w = page.locator('[data-app="calculator"]'), k = (x) => w.locator(`[data-k="${x}"]`), box = page.locator('.window.dialog'); await expect(k('ave')).toBeDisabled(); await k('sta').click(); await expect(box).toBeVisible();
  for (const n of ['2', '4', '9']) { await k(n).click(); await k('dat').click(); } await expect(box.getByRole('option')).toHaveText(['2', '4', '9']); await k('ave').click(); await expect(w.locator('.calc-screen')).toHaveText('5'); await box.getByRole('option', { name: '4' }).click(); await box.getByRole('button', { name: 'CD', exact: false }).first().click(); await expect(box).toContainText('n=2'); await k('sum').click(); await expect(w.locator('.calc-screen')).toHaveText('11');
  await box.getByRole('option', { name: '9' }).click(); await box.getByRole('button', { name: /^LOAD/ }).click(); await expect(w.locator('.calc-screen')).toHaveText('9'); await box.locator('.win-btn.close, [aria-label="Close"]').first().click(); await expect(k('ave')).toBeDisabled(); await k('sta').click(); await page.evaluate(() => XP.os.wm.windows.find((x) => x.appId === 'calculator').close()); await expect(page.locator('.window')).toHaveCount(0);
});
test('Calculator: Scientific view fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 }); await desk(page); await set(page, 'calcView', 'scientific'); await launch(page, 'calculator');
  const bad = await active(page).evaluate((w) => { const b = w.getBoundingClientRect(), out = []; const els = [...w.querySelectorAll('.calc-key, .sci-row label')].filter((e) => e.offsetWidth); els.forEach((e, i) => { const r = e.getBoundingClientRect(); if (r.left < b.left || r.right > b.right || e.scrollWidth > e.clientWidth + 1) out.push(e.textContent); for (const f of els.slice(i + 1)) { const q = f.getBoundingClientRect(); if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.push(`${e.textContent}/${f.textContent}`); } }); return out; });
  expect(bad).toEqual([]); await active(page).locator('[data-k="F"]').scrollIntoViewIfNeeded(); await expect(active(page).locator('[data-k="F"]')).toBeInViewport({ ratio: 1 });
});
