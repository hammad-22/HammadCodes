import { test, expect, desk, launch, menu } from './helpers.mjs';

const items = (page) => page.evaluate(() => XP.os.settings.get('mailItems').map(({ folder, subject, body }) => ({ folder, subject, body })));
/** Notes where mailto links go instead of leaving the page. */
const watch = (page) => page.evaluate(() => { window.sent = []; HTMLAnchorElement.prototype.click = function () { window.sent.push(this.href); }; });

test('Outlook Express: write, hand over to the email app, delete, restore and empty', async ({ page }) => {
  await desk(page); await watch(page); const mail = await launch(page, 'mail'); await expect(mail).toContainText('Inbox - Outlook Express'); await expect(page.locator('.ox-body')).toContainText('Nothing is sent from this page');
  await page.getByRole('button', { name: 'Create Mail' }).click(); const w = page.locator('section.window.active'); await expect(w.getByLabel('To:')).toHaveValue(/^Hammad Shahid <.+@gmail\.com>$/);
  await w.getByRole('button', { name: 'Send', exact: true }).click(); await expect(w).toContainText('Write something first'); expect(await page.evaluate(() => sent)).toEqual([]);
  await w.getByLabel('Subject:').fill('Hello & welcome'); await w.getByLabel('Message', { exact: true }).last().fill('Line one\nLine two?'); await page.keyboard.press('Alt+s');
  await expect(page.locator('.ox-write')).toHaveCount(0); const url = await page.evaluate(() => sent[0]); expect(url).toMatch(/^mailto:[^?]+@gmail\.com\?subject=Hello%20%26%20welcome&body=Line%20one%0D%0ALine%20two%3F$/);
  expect(await items(page)).toEqual([{ folder: 'outbox', subject: 'Hello & welcome', body: 'Line one\nLine two?' }]);
  await page.getByRole('option', { name: /Outbox/ }).click(); await expect(page.locator('.ox-read')).toContainText('cannot see whether you sent it'); await page.locator('.ox-row').click(); await page.keyboard.press('Delete'); await expect(page.locator('.ox-list')).toContainText('no items');
  await page.getByRole('option', { name: /Deleted Items/ }).click(); await page.locator('.ox-row').click({ button: 'right' }); await page.getByRole('menuitem', { name: 'Restore' }).click(); expect((await items(page))[0].folder).toBe('outbox');
  await page.getByRole('option', { name: /Outbox/ }).click(); await page.locator('.ox-row').click(); await page.keyboard.press('Delete'); await menu(page, 'File', 'Empty Deleted Items'); await page.getByRole('button', { name: 'Yes' }).click(); await expect.poll(() => items(page)).toEqual([]);
});

test('Outlook Express: closing asks to save, and drafts survive a reload', async ({ page }) => {
  await desk(page); await launch(page, 'compose'); await page.getByLabel('Subject:').fill('Later'); await page.locator('section.window.active .win-close, section.window.active [aria-label="Close"]').first().click();
  await expect(page.getByText('save changes to this message')).toBeVisible(); await page.getByRole('button', { name: 'Yes' }).click(); await expect(page.locator('.ox-write')).toHaveCount(0);
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); await launch(page, 'mail'); await page.getByRole('option', { name: /Drafts/ }).click(); await expect(page.locator('.ox-folder', { hasText: 'Drafts' })).toContainText('(1)');
  await page.locator('.ox-row').dblclick(); await expect(page.getByLabel('Subject:')).toHaveValue('Later'); await page.getByLabel('Subject:').fill('Later still'); await page.keyboard.press('Control+s'); expect(await items(page)).toEqual([{ folder: 'drafts', subject: 'Later still', body: '' }]);
});

test('Address Book: public links only, and a business card', async ({ page }) => {
  await desk(page); await launch(page, 'addresses'); await page.keyboard.press('Enter'); await expect(page.locator('.ox-card a')).toHaveCount(3); const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save card' }).click()]);
  expect(file.suggestedFilename()).toBe('Hammad Shahid.vcf'); const { readFile } = await import('node:fs/promises'), text = await readFile(await file.path(), 'utf8'); expect(text).toContain('N:Shahid;Hammad;;;'); expect(text).not.toContain('TEL');
});

test('Reversi: play a move, get an answer, undo, and refuse an illegal square', async ({ page }) => {
  await desk(page); await launch(page, 'reversi'); await expect(page.locator('.rv-cell.hint')).toHaveCount(4); await page.locator('.rv-cell').nth(0).click(); await expect(page.locator('.window.active .statusbar')).toContainText('turn over at least one');
  await page.locator('.rv-cell').nth(19).click(); await expect(page.locator('.window.active .statusbar')).toContainText('Black 4, White 1'); await expect(page.locator('.window.active .statusbar')).toContainText('Your turn', { timeout: 5000 }); await expect(page.locator('.rv-cell.white')).toHaveCount(3);
  await page.keyboard.press('Control+z'); await expect(page.locator('.window.active .statusbar')).toContainText('Black 2, White 2'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await expect(page.locator('.rv-cell').nth(26)).toHaveClass(/black/);
  await menu(page, 'Game', 'Show legal moves'); await expect(page.locator('.rv-cell.hint')).toHaveCount(0); await menu(page, 'Game', 'New'); await expect(page.locator('.window.active .statusbar')).toContainText('Black 2, White 2');
});

test('Checkers: move, reply, a double jump with a choice, and undo', async ({ page }) => {
  await desk(page); await launch(page, 'checkers'); const cell = (i) => page.locator('.ck-cell').nth(i), bar = page.locator('.window.active .statusbar'); await expect(page.locator('.ck-cell.hint')).toHaveCount(4);
  await cell(58).click(); await expect(bar).toContainText('cannot move'); await cell(40).click(); await cell(33).click(); await expect(cell(33).locator('.black')).toBeVisible(); await expect(bar).toContainText('Red moved', { timeout: 6000 }); await page.keyboard.press('Control+z'); await expect(cell(40).locator('.black')).toBeVisible();
  await page.evaluate(() => { const w = XP.os.wm.active, g = w.game(); g.board = Array(64).fill(0); Object.assign(g.board, { 51: 1, 42: -1, 26: -1, 24: 0, 28: -1, 1: -1 }); g.board[24] = 0; g.board[35] = 0; g.board[33] = 0; g.board[42] = -1; g.turn = 1; w.redraw(); });
  await expect(bar).toContainText('You must jump'); await cell(51).click(); await cell(33).click(); await expect(page.locator('.piece.red')).toHaveCount(2); await expect(cell(19).locator('.black')).toBeVisible();
});

test('Outlook Express: start page, unread mail, Sent Items, sorting, Find and the panes', async ({ page }) => {
  await desk(page); const now = Date.now(); await page.evaluate((at) => XP.os.settings.set('mailItems', [{ id: 'a', folder: 'outbox', subject: 'Zebra', body: 'stripes', at }, { id: 'b', folder: 'outbox', subject: 'Apple', body: 'pie', at: at - 9e6 }]), now);
  const w = await launch(page, 'mail'), rows = w.locator('.ox-row'), folder = (n) => w.getByRole('option', { name: new RegExp(`^${n}`) }); await expect(rows).toHaveClass(/unread/); await expect(folder('Inbox')).toContainText('(1)'); await expect(rows).not.toHaveClass(/unread/, { timeout: 8000 }); await expect(folder('Inbox')).not.toContainText('(1)');
  await folder('Outbox').click(); await expect(rows.first()).toContainText('Zebra'); await w.getByRole('button', { name: 'Sort by Subject' }).click(); await expect(rows.first()).toContainText('Apple'); await rows.first().click(); await w.getByRole('button', { name: 'I sent it' }).click(); await folder('Sent Items').click(); await expect(rows).toHaveCount(1); await expect(rows).toContainText('Apple');
  await page.keyboard.press('F3'); await page.locator('.window.active input').fill('STRIPES'); await page.keyboard.press('Enter'); await expect(w.locator('.title-text')).toHaveText('Outbox - Outlook Express'); await expect(w.locator('.ox-body')).toHaveText('stripes');
  await folder('Local Folders').click(); await expect(w.locator('.ox-table tr', { hasText: 'Sent Items' }).locator('td').last()).toHaveText('1'); await folder('Outlook Express').click(); await expect(w.getByText('no unread messages')).toBeVisible(); await w.getByLabel(/go directly to my Inbox/).uncheck();
  await folder('Inbox').click(); await menu(page, 'View', 'Preview Pane'); await expect(w.locator('.ox-read')).toBeHidden(); await w.getByRole('button', { name: 'Forward' }).click(); await expect(page.locator('.window.active').getByLabel('Subject:')).toHaveValue('Fw: Welcome to Outlook Express'); await page.evaluate(() => XP.os.wm.active.close());
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-state', 'desktop'); await launch(page, 'mail'); await expect(page.locator('.ox-start h2')).toHaveText('Outlook Express'); await menu(page, 'View', 'Folder List'); await expect(page.locator('.ox-folders')).toBeHidden();
});
