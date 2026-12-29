import { test, expect, desk, launch } from './helpers.mjs';

const own = (page) => page.addInitScript(() => { const dot = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw=='; globalThis.XP_ASSETS = Object.fromEntries(['local/bliss-1920.webp', 'local/bliss-3840.jpg', 'local/bliss-portrait.webp', 'local/bliss-thumb.webp'].map((k) => [k, dot])); });
const paper = (page) => page.locator('#wallpaper');

test('a local copy with Bliss starts with it, and offers it with the others', async ({ page }) => {
  await own(page); await desk(page); await expect(paper(page)).toHaveAttribute('data-wallpaper', 'bliss'); await expect(paper(page)).toHaveCSS('background-image', /data:image/); await launch(page, 'display', { tab: 'desktop' }); await expect(page.locator('.window[data-app="display"]')).toContainText('Bliss'); await expect(page.locator('.window[data-app="display"]')).toContainText('Meadow');
});
test('the old hill turns into Bliss once, another choice stays, and a copy without the file shows the hill', async ({ page }) => {
  await desk(page); await page.evaluate(() => XP.os.settings.set('wallpaper', 'meadow')); await own(page); await desk(page); await expect(paper(page)).toHaveAttribute('data-wallpaper', 'bliss'); await page.evaluate(() => XP.os.settings.set('wallpaper', 'meadow')); await desk(page); await expect(paper(page)).toHaveAttribute('data-wallpaper', 'meadow');
});
test('without the file the site keeps its own hill', async ({ page }) => { await desk(page); await expect(paper(page)).toHaveAttribute('data-wallpaper', 'meadow'); await page.evaluate(() => XP.os.settings.set('wallpaper', 'bliss')); await expect(paper(page)).toHaveCSS('background-image', /meadow/); });

test('supplied XP sounds play in place of the built-in ones, which stay for events without a file', async ({ page }) => {
  await page.addInitScript(() => { const n = 2205, b = new DataView(new ArrayBuffer(44 + n * 2)), put = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); put(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); put(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 22050, true); b.setUint32(28, 44100, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); put(36, 'data'); b.setUint32(40, n * 2, true); for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.sin(i / 5) * 9000, true);
    globalThis.XP_ASSETS = { 'local/sounds/ding.wav': `data:audio/wav;base64,${btoa(String.fromCharCode(...new Uint8Array(b.buffer)))}` }; globalThis.files = []; const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (Math.abs(this.buffer.duration - 0.1) < 0.005) globalThis.files.push(this.buffer.duration); return start.apply(this, a); }; });
  await desk(page); await page.mouse.click(600, 400); const play = (n) => page.evaluate(async (k) => { const { play: p } = await import('/js/core/sound.js'); return p(k, { always: true }); }, n); expect(await play('ding')).toBe(true); await expect.poll(() => page.evaluate(() => files.length)).toBe(1); expect(await play('question')).toBe(true); await page.waitForTimeout(200); expect(await page.evaluate(() => files.length)).toBe(1);
  await page.evaluate(() => XP.os.settings.set('soundMap', { error: 'ding' })); expect(await play('error')).toBe(true); await expect.poll(() => page.evaluate(() => files.length)).toBe(2);
});
test('supplied sounds play where the viewer lets the page fetch nothing', async ({ page }) => {
  await page.addInitScript(() => { globalThis.fetch = () => Promise.reject(new TypeError('blocked')); globalThis.XP_ASSETS = { 'local/sounds/ding.wav': 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YQIAAAAAAA==' }; globalThis.files = 0; const s = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { globalThis.files += 1; return s.apply(this, a); }; });
  await desk(page); await page.mouse.click(600, 400); await page.evaluate(async () => (await import('/js/core/sound.js')).play('ding', { always: true })); await page.waitForTimeout(250); expect(await page.evaluate(() => files)).toBe(1);
});
test('the first log on after a start plays the startup sound, and one after a log off the logon sound', async ({ page }) => {
  await page.addInitScript(() => { globalThis.asked = []; import('/js/core/sound.js').then((m) => m.heard.on('play', (n) => asked.push(n))); });
  const asked = () => page.evaluate(() => globalThis.asked.splice(0).filter((n) => n !== 'notify')), user = page.locator('.login-user').first();
  await page.goto('/'); await user.waitFor(); expect(await asked()).toEqual([]); await user.click(); await expect(page.locator('#desktop')).toBeVisible(); expect(await asked()).toEqual(['startup']);
  await page.evaluate(() => XP.os.shell.logOff()); await user.waitFor(); expect(await asked()).toEqual(['logoff']); await user.click(); await expect(page.locator('#desktop')).toBeVisible(); expect(await asked()).toEqual(['logon']);
});
