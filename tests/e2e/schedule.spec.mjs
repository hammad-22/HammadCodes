import { test, expect, desk, launch, menu } from './helpers.mjs';

const task = { id: 'a', name: 'Sums', app: 'calculator', when: 'daily', time: '09:00', day: 1, on: true, last: 0 }, put = (page, ...l) => page.evaluate((x) => XP.os.settings.set('tasks', x), l.map((p) => ({ ...task, ...p }))), tasks = (page) => page.evaluate(() => XP.os.settings.get('tasks'));
const at = async (page, time) => { await page.clock.install({ time: new Date(time) }); await desk(page); }, calc = (page) => page.locator('.window[data-app="calculator"]');

test('Properties of a task: a new schedule, limits and comments', async ({ page }) => {
  await at(page, '2026-12-25T08:00:00'); await put(page, {}); const w = await launch(page, 'tasks'); await w.getByRole('option', { name: 'Sums' }).dblclick(); const p = page.locator('.window[data-app="taskprops"]'); await expect(p.getByRole('button', { name: 'Apply' })).toBeDisabled(); await p.getByLabel('Comments:').fill('For the rent'); await p.getByRole('tab', { name: 'Schedule' }).click();
  await p.getByLabel('Schedule Task:').selectOption('weekly'); await p.getByLabel('Friday').check(); await p.getByLabel('Monday').uncheck(); await p.getByLabel('Friday').click(); await expect(p.getByLabel('Friday')).toBeChecked(); await p.getByLabel('Weeks between runs').fill('2'); await p.getByLabel('Weeks between runs').press('Tab'); await expect(p.getByRole('status')).toContainText('every Friday, every 2 weeks. Next run: 12/25/2026');
  await p.getByLabel('Weeks between runs').fill('99'); await p.getByLabel('Weeks between runs').press('Tab'); await expect(p.getByLabel('Weeks between runs')).toHaveValue('2'); await p.getByRole('tab', { name: 'Settings' }).click(); await p.getByLabel('Stop the task if it runs for').check(); await p.getByLabel('Minutes before stopping').fill('3'); await p.getByRole('button', { name: 'OK' }).click();
  expect((await tasks(page))[0]).toMatchObject({ when: 'weekly', days: [5], each: 2, note: 'For the rent', stopAfter: 3 }); await expect(w.getByRole('option', { name: 'Sums' })).toContainText('every Friday');
});

test('a task runs once, is stopped after its limit, goes away, and is in the log', async ({ page }) => {
  await at(page, '2026-12-25T08:58:00'); await put(page, { when: 'once', once: '2026-12-25', remove: true, stopAfter: 2 }); const w = await launch(page, 'tasks'); await page.clock.runFor(130_000); await expect(calc(page)).toHaveCount(1); expect(await tasks(page)).toEqual([]); await page.clock.runFor(125_000); await expect(calc(page)).toHaveCount(0);
  await w.locator('.title-text').click(); await menu(page, 'Advanced', 'View Log'); await expect(page.locator('.notepad-area')).toHaveValue(/"Sums".*Started\.\n"Sums".*Stopped after 2 minutes\.\n"Sums".*Finished\./);
});

test('idle tasks, pausing the scheduler, and tasks missed while the page was closed', async ({ page }) => {
  await at(page, '2026-12-25T08:00:00'); await put(page, { when: 'idle', idle: 3 }, { id: 'b', name: 'Late', app: 'mines', time: '12:00' }); await page.evaluate(() => XP.os.settings.set('taskNotify', true)); await page.mouse.move(300, 300); await page.clock.runFor(170_000); await expect(calc(page)).toHaveCount(0); await page.clock.runFor(20_000); await expect(calc(page)).toHaveCount(1);
  const w = await launch(page, 'tasks'); await menu(page, 'Advanced', 'Pause Task Scheduler'); await expect(w.getByRole('status')).toContainText('paused'); await page.evaluate(() => XP.os.settings.set('taskSeen', Date.now() - 86400000)); await page.reload(); await page.clock.runFor(3000); await expect(page.locator('.balloon')).toContainText('"Late" did not run'); await expect(page.locator('.window[data-app="mines"]')).toHaveCount(0);
});

test('the wizard makes a monthly task and opens its properties', async ({ page }) => {
  await at(page, '2026-12-25T08:00:00'); const w = await launch(page, 'addtask'), next = () => w.getByRole('button', { name: 'Next', exact: true }).click(); await next(); await w.getByLabel('Program', { exact: true }).selectOption('paint'); await next(); await w.getByLabel('Monthly').check(); await next(); await w.getByLabel('On a day of the week').check(); await w.getByLabel('Which week').selectOption('last'); await w.getByLabel('Day of the week', { exact: true }).selectOption('Friday'); await next();
  await expect(w).toContainText('on the last Friday of every month'); await w.getByLabel(/Open advanced properties/).check(); await w.getByRole('button', { name: 'Finish' }).click(); await expect(page.locator('.window[data-app="taskprops"] .title-text')).toHaveText('Paint'); expect((await tasks(page))[0]).toMatchObject({ when: 'monthly', nth: 5, day: 5 });
});
test('a task can be copied, and the list sorted by its columns', async ({ page }) => {
  await at(page, '2026-12-25T08:00:00'); await put(page, { last: 5 }, { id: 'b', name: 'Art', time: '10:00', last: 9 }); const w = await launch(page, 'tasks'), rows = async () => (await w.locator('.ox-row span:nth-child(2)').allTextContents()).slice(1);
  expect(await rows()).toEqual(['Sums', 'Art']); await menu(page, 'Edit', 'Copy'); await page.keyboard.press('Control+v'); await page.keyboard.press('Control+v'); expect(await rows()).toEqual(['Sums', 'Art', 'Copy of Sums', 'Copy of Sums (2)']); expect((await tasks(page)).map((t) => t.last)).toEqual([5, 9, 0, 0]);
  await w.locator('.sched.ox-cols').getByText('Name').click(); expect(await rows()).toEqual(['Art', 'Copy of Sums', 'Copy of Sums (2)', 'Sums']); await w.locator('.sched.ox-cols').getByText('Last Run Time').click(); expect((await rows())[0]).toBe('Art');
  await page.keyboard.press('Alt'); await menu(page, 'View', 'Status Bar'); await expect(w.locator('.statusbar')).toBeHidden();
});
