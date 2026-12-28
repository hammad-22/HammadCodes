import { test, expect, desk, launch } from './helpers.mjs';
import { readFile } from 'node:fs/promises';

const next = (w) => w.getByRole('button', { name: 'Next', exact: true }).click();
const put = (page, files) => page.evaluate((list) => { const { vfs } = XP.os, dir = vfs.mkdir('documents', 'Site'); return Object.fromEntries(list.map(([name, content]) => [name, vfs.create(dir.id, { name, content }).id])); }, files);
const web = (page) => page.locator('.window[data-app="browser"]');

test('HTML Slide Show Wizard writes a page that plays here and after it is downloaded', async ({ page, context }) => {
  await desk(page); await launch(page, 'slidewizard'); const w = page.getByRole('dialog', { name: 'HTML Slide Show Wizard' }).or(page.locator('.window[data-app="slidewizard"]')).first();
  await next(w); await w.getByRole('button', { name: 'Clear All' }).click(); await next(w); await expect(w.getByRole('alert')).toHaveText('Select at least one picture.');
  for (let i = 0; i < 3; i++) await w.getByRole('checkbox').nth(i).check(); const names = (await w.locator('.pw-pic small').allTextContents()).slice(0, 3).map((n) => n.replace(/\.\w+$/, '')); await next(w);
  await w.getByLabel('Slide show name:').fill(''); await next(w); await expect(w.getByRole('alert')).toHaveText('Give the slide show a name.');
  await w.getByLabel('Slide show name:').fill('Trees & <hills>'); await w.getByLabel(/^Advanced/).check(); await next(w);
  await expect(w).toContainText('C:\\Hammad\\My Documents\\My Slide Shows\\Trees & hills'); await w.getByRole('button', { name: 'Finish' }).click();
  await expect(web(page)).toContainText('Done'); await expect(page.getByRole('dialog', { name: 'Trees & <hills> - Microsoft Internet Explorer' })).toBeVisible(); await expect(web(page).locator('.zone')).toContainText('My Computer');
  const show = web(page).frameLocator('iframe'); await expect(show.getByRole('status')).toHaveText(`1 of 3: ${names[0]}`); await show.getByRole('button', { name: 'Next' }).click(); await expect(show.getByRole('status')).toHaveText(`2 of 3: ${names[1]}`);
  await expect.poll(() => show.locator('#picture').evaluate((i) => i.naturalWidth)).toBeGreaterThan(100); await show.locator('#small button').nth(2).click(); await expect(show.getByRole('status')).toHaveText(`3 of 3: ${names[2]}`);
  await web(page).getByRole('menuitem', { name: 'File' }).click(); const got = page.waitForEvent('download'); await page.getByRole('menuitem', { name: 'Save As...' }).click(); const file = await (await got).path();
  const alone = await context.newPage(); await alone.setContent(await readFile(file, 'utf8')); await expect(alone.getByRole('status')).toHaveText(`1 of 3: ${names[0]}`); await alone.getByRole('button', { name: 'Previous' }).click(); await expect(alone.getByRole('status')).toHaveText(`3 of 3: ${names[2]}`);
  expect(await alone.locator('#picture').evaluate((i) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(100); await alone.close();
});
test('a simple slide show has no small pictures and still moves on', async ({ page }) => {
  await desk(page); await launch(page, 'slidewizard'); const w = page.locator('.window[data-app="slidewizard"]'); await next(w); await next(w); await next(w); await expect(w).toContainText('Your slide show is ready'); await w.getByRole('button', { name: 'Finish' }).click();
  const show = web(page).frameLocator('iframe'); await expect(show.getByRole('status')).toContainText('1 of '); await expect(show.locator('#small')).toHaveCount(0); await show.getByRole('button', { name: 'Previous' }).click(); await expect(show.getByRole('status')).toHaveText(/^(\d+) of \1:/);
  await expect.poll(() => show.locator('#picture').evaluate((i) => i.naturalWidth)).toBeGreaterThan(100);
});
test('a page on the disk uses the files beside it, follows links, and Back returns', async ({ page }) => {
  await desk(page); await put(page, [['one.htm', '<title>One</title><link rel="stylesheet" href="look.css"><h1>First</h1><a href="two.html">go on</a> <a href="gone.htm">lost</a><script src="more.js"></script>'], ['two.html', '<title>Two</title><p>Second page</p>'], ['look.css', 'h1 { color: rgb(1, 2, 3); }'], ['more.js', 'document.querySelector("h1").textContent += " page";']]);
  await launch(page, 'browser', { url: 'C:\\Hammad\\My Documents\\Site\\one.htm' }); const b = web(page), f = b.frameLocator('iframe');
  await expect(f.getByRole('heading')).toHaveText('First page'); await expect(f.getByRole('heading')).toHaveCSS('color', 'rgb(1, 2, 3)');
  await f.getByRole('link', { name: 'go on' }).click(); await expect(f.getByText('Second page')).toBeVisible(); await expect(b.getByLabel('Address', { exact: true })).toHaveValue('C:\\Hammad\\My Documents\\Site\\two.html');
  await b.getByRole('button', { name: 'Back', exact: true }).click(); await f.getByRole('link', { name: 'lost' }).click(); await expect(page.getByRole('alertdialog')).toContainText('Cannot find "gone.htm"');
});
test('a page on the disk cannot reach this desktop, the network or a program', async ({ page }) => {
  const asked = []; page.on('request', (r) => { if (r.url().includes('example')) asked.push(r.url()); });
  await desk(page); await put(page, [['bad.htm', '<p id="r">waiting</p><script>var out=[];try{out.push(typeof parent.XP.os)}catch(e){out.push("shut")}try{localStorage.length;out.push("store")}catch(e){out.push("no store")}parent.postMessage({xpLink:"run.bat"},"*");parent.postMessage({xpLink:"javascript:alert(1)"},"*");fetch("https://example.com/x").then(function(){out.push("net")},function(){out.push("no net")}).then(function(){document.getElementById("r").textContent=out.join()})</script>'], ['run.bat', 'echo hi']]);
  const quiet = []; page.removeAllListeners('console'); page.on('console', (m) => quiet.push(m.text()));
  await launch(page, 'browser', { url: 'C:\\Hammad\\My Documents\\Site\\bad.htm' }); await expect(web(page).frameLocator('iframe').locator('#r')).toHaveText('shut,no store,no net'); await expect(page.locator('.window[data-app="cmd"]')).toHaveCount(0); expect(asked).toEqual([]);
});
test('web pages open in Internet Explorer, and Source shows the text in Notepad', async ({ page }) => {
  await desk(page); const ids = await put(page, [['page.htm', '<title>Hello</title><p>Hi there</p>']]);
  await page.evaluate((id) => XP.os.files.open(XP.os.vfs.get(id)), ids['page.htm']); await expect(web(page).frameLocator('iframe').getByText('Hi there')).toBeVisible();
  await web(page).getByRole('menuitem', { name: 'View' }).click(); await page.getByRole('menuitem', { name: 'Source' }).click(); const pad = page.locator('.window[data-app="notepad"]'); await expect(pad.getByRole('textbox')).toHaveValue(/Hi there/);
  await page.evaluate((id) => XP.os.vfs.update(id, '<title>Hello</title><p>Changed</p>'), ids['page.htm']); await web(page).getByRole('button', { name: 'Refresh' }).click(); await expect(web(page).frameLocator('iframe').getByText('Changed')).toBeVisible();
  await page.evaluate((id) => XP.os.vfs.remove(id), ids['page.htm']); await web(page).getByRole('button', { name: 'Refresh' }).click(); await expect(web(page)).toContainText('The page cannot be displayed');
});
