import { test, expect, desk, launch } from './helpers.mjs';

const app = (page, id) => page.locator(`[data-app="${id}"]`);
test('Messenger: Resume Helper answers from the site, says what it is, and the talk is kept', async ({ page }) => {
  await desk(page); await launch(page, 'messenger'); await app(page, 'messenger').getByRole('button', { name: /Resume Helper/ }).click(); const w = app(page, 'chat'), log = w.getByRole('log'); await expect(log).toContainText('automatic helper, not Hammad');
  await page.keyboard.type('Does Hammad know React? <3'); await page.keyboard.press('Enter'); await expect(log.getByRole('img', { name: 'Heart' })).toBeVisible(); await expect(w.getByRole('status')).toContainText('is typing'); await expect(log).toContainText('React is on the resume'); await expect(w.getByRole('status')).toContainText('Last message received');
  await w.getByRole('button', { name: 'Tell me about the projects' }).click(); await log.getByRole('button', { name: 'My Projects' }).click(); await expect(app(page, 'projects')).toBeVisible();
  await page.reload(); await page.waitForFunction(() => window.XP?.os.shell.state === 'desktop'); await launch(page, 'chat'); await expect(log).toContainText('React is on the resume');
  await page.locator('.menubar-item', { hasText: 'Edit' }).click(); await page.locator('.menu-item', { hasText: 'Clear Conversation' }).click(); await page.keyboard.press('Enter'); await expect(log.locator('.chat-msg')).toHaveCount(1);
});
test('Messenger: emoticons, nudges, status and an alert when the window is away', async ({ page }) => {
  await desk(page); await launch(page, 'chat'); const w = app(page, 'chat'), log = w.getByRole('log'), box = w.getByLabel('Type your message'); await w.getByRole('button', { name: 'Emoticons' }).click(); await w.getByRole('button', { name: 'Thumbs up' }).click(); await expect(box).toHaveValue('(y) ');
  await w.getByRole('button', { name: 'Nudge' }).click(); await expect(log).toContainText('You have just sent a nudge!'); await expect(log).toContainText('I am awake!'); await w.getByRole('button', { name: 'Nudge' }).click(); await expect(log).toContainText('may not send a nudge that often');
  await box.fill('hello'); await page.keyboard.press('Enter'); await page.evaluate(() => XP.os.wm.active.minimize()); await expect(page.locator('.balloon')).toContainText('Resume Helper says:'); await page.locator('.balloon-text').click(); await expect(w).toBeVisible();
  await page.evaluate(() => XP.os.settings.set('msgStatus', 'offline')); await box.fill('hi'); await page.keyboard.press('Enter'); await expect(page.getByRole('alertdialog')).toContainText('while you appear offline');
});
test('the classic Log On window can replace the Welcome screen', async ({ page }) => {
  await desk(page); await launch(page, 'users'); await page.getByRole('button', { name: 'Change the way users log on or off' }).click(); await page.getByLabel('Use the Welcome screen').uncheck(); await page.getByRole('button', { name: 'Apply Options' }).click();
  await page.evaluate(() => { XP.os.shell.logOff(); }); const d = page.getByRole('dialog', { name: 'Log On to Windows' }); await expect(d).toBeVisible(); await expect(d.getByRole('button', { name: 'OK' })).toBeFocused(); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.XP.os.shell.state === 'desktop');
});
