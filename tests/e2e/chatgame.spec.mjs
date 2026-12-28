import { test, expect, desk, launch, menu } from './helpers.mjs';

const app = (page, id) => page.locator(`.window[data-app="${id}"]`);
test('Messenger: a whole game of Tic Tac Toe, by mouse and by keyboard', async ({ page }) => {
  await desk(page); await launch(page, 'messenger'); await app(page, 'messenger').getByRole('button', { name: 'Start Tic Tac Toe' }).click();
  const w = app(page, 'chat'), log = w.getByRole('log'), game = w.getByRole('region', { name: 'Tic Tac Toe' }), cell = (r, c) => game.getByRole('button', { name: `Row ${r}, column ${c}` }); await expect(log).toContainText('has accepted'); await expect(cell(2, 2)).toBeFocused(); await expect(game.getByRole('status')).toHaveText('It is your turn. You are X.');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter'); await expect(cell(1, 1)).toHaveAccessibleName('Row 1, column 1: X'); await expect(game.getByRole('status')).toHaveText('Resume Helper is thinking.'); await expect(game.getByRole('status')).toHaveText('It is your turn. You are X.');
  for (let i = 0; i < 4 && !/won|draw/.test(await game.getByRole('status').textContent()); i++) { await game.getByRole('button', { name: /: empty/ }).first().click(); await expect(game.getByRole('status')).toHaveText(/your turn|won|draw/); }
  await expect(game.getByRole('status')).toHaveText(/won|draw/); await expect(log).toContainText(/Tic Tac Toe ended|won the game/); await expect(game).toContainText(/(You 1|Helper 1|draws 1)/);
  await game.getByRole('button', { name: 'New Game' }).click(); await expect(game.getByRole('button', { name: /: O/ })).toHaveCount(1); // the other side starts every second game
  await menu(page, 'Actions', 'Quit Tic Tac Toe'); await expect(game).toHaveCount(0); await expect(log).toContainText('You have left the game'); await expect(w.getByLabel('Type your message')).toBeFocused();
});
test('Messenger: Send a File says what it is, and Whiteboard opens', async ({ page }) => {
  await desk(page); await page.evaluate(() => { XP.os.vfs.create('documents', { name: 'words.txt', content: 'one two three\nfour' }); }); await launch(page, 'chat'); const w = app(page, 'chat'), log = w.getByRole('log');
  await w.getByRole('button', { name: 'Send File' }).click(); const d = page.getByRole('dialog', { name: 'Send a File to Resume Helper' }); await d.getByText('words.txt').dblclick(); await expect(log).toContainText('You have sent "words.txt"'); await expect(log).toContainText('has 4 words on 2 lines');
  await page.evaluate(() => { const v = XP.os.vfs, p = v.children('pictures').flatMap((x) => (x.type === 'folder' ? v.children(x.id) : [x])).find((x) => x.content?.startsWith('asset:')); v.copy(p.id, 'documents'); window.pic = p.name; });
  await w.getByRole('button', { name: 'Send File' }).click(); await d.getByText(await page.evaluate(() => window.pic)).dblclick(); await expect(log).toContainText(/is \d+ by \d+ pixels/); await log.getByRole('button', { name: 'Open the picture' }).click(); await expect(app(page, 'viewer')).toBeVisible();
  await page.evaluate(() => XP.launch('chat')); await menu(page, 'Actions', 'Start Whiteboard'); await expect(app(page, 'whiteboard')).toBeVisible();
});
test('Add Network Place Wizard: a folder on this computer, a web site, and mistakes', async ({ page }) => {
  await desk(page); await launch(page, 'addplace'); const w = app(page, 'addplace'), next = w.getByRole('button', { name: 'Next' }); await next.click(); await w.getByLabel('A folder on this computer').check(); await next.click();
  await next.click(); await expect(w.getByRole('alert')).toContainText('does not appear to be valid'); await w.getByLabel('Internet or network address:').fill('C:\\Nowhere'); await next.click(); await expect(w.getByRole('alert')).toContainText('does not appear to be valid');
  await w.getByRole('button', { name: 'View some examples' }).click(); await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
  await w.getByRole('button', { name: 'Browse...' }).click(); const d = page.getByRole('dialog', { name: 'Browse For Folder' }); await d.getByRole('button', { name: 'OK' }).click(); await expect(w.getByLabel('Internet or network address:')).toHaveValue(/Shared Documents$/);
  await next.click(); await expect(w.getByLabel('Type a name for this network place:')).toHaveValue('Shared Documents'); await next.click(); await expect(w).toContainText('You have successfully created this network place'); await w.getByRole('button', { name: 'Finish' }).click();
  await expect(page.locator('.window.active').getByLabel('Address', { exact: true })).toHaveValue(/Shared Documents$/); expect(await page.evaluate(() => XP.os.vfs.childNamed('network', 'Shared Documents').app.args.folder)).toBe('shared');
  await launch(page, 'addplace'); await next.click(); await next.click(); await w.getByLabel('Internet or network address:').fill('www.example.com/photos'); await next.click(); await expect(w.getByLabel('Type a name for this network place:')).toHaveValue('example.com'); await next.click(); await w.getByLabel('Open this network place').uncheck(); await w.getByRole('button', { name: 'Finish' }).click();
  expect(await page.evaluate(() => XP.os.vfs.childNamed('network', 'example.com.url').content)).toMatch(/^https?:\/\/www\.example\.com\/photos$/);
});
