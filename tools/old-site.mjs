// Makes assets/old/windows98.html: the Windows 98 edition of this site, from the
// git history, in one file for Remote Desktop Connection. Its icons are drawn again
// from this site's own, at 32 pixels in 216 colors, so nothing is loaded from elsewhere,
// and what the site no longer shows (the phone number) is left out.
// Needs the site at http://127.0.0.1:8766. Usage: node tools/old-site.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const FROM = '2c46777'; // the last Windows 98 edition
const { chromium } = createRequire(import.meta.url)('playwright');
const old = (path) => execFileSync('git', ['show', `${FROM}:${path}`], { encoding: 'utf8' });
const ICONS = { 'computer_explorer-4': 'computer', 'notepad-1': 'notepad', 'directory_closed-4': 'folder', 'world-0': 'browser', 'paint_file-4': 'paint', 'minesweeper-0': 'mines', 'console_prompt-0': 'cmd', 'notepad_file-1': 'text', 'document-0': 'resume', 'recycle_bin_full-4': 'recycle-full', 'msg_warning-0': 'warning', 'user_computer-1': 'about', 'camera3-0': 'camera', 'executable_script-0': 'run', 'address_book-0': 'contact', 'message_envelope_open-0': 'mail', 'loudspeaker_rays-0': 'volume', 'file_lines-0': 'file', 'display_properties-0': 'display', 'write_wordpad-0': 'wordpad', 'windows_slanted-1': 'logo', 'help_book_big-0': 'help' };

const browser = await chromium.launch(), page = await browser.newPage(); await page.goto('http://127.0.0.1:8766/?boot=skip'); await page.waitForSelector('#icon-defs', { state: 'attached' });
const pixels = await page.evaluate(async (map) => {
  const { icon } = await import('/js/core/icons.js'), defs = document.querySelector('#icon-defs defs').outerHTML, out = {};
  for (const [name, mine] of Object.entries(map)) {
    const el = icon(mine, 48); el.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); el.insertAdjacentHTML('afterbegin', defs);
    const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(el))}`; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32);
    for (let i = 0; i < d.data.length; i += 4) { const solid = d.data[i + 3] > 127; for (let k = 0; k < 3; k++) d.data[i + k] = solid ? Math.round(d.data[i + k] / 51) * 51 : 0; d.data[i + 3] = solid ? 255 : 0; }
    x.putImageData(d, 0, 0); out[name] = c.toDataURL();
  }
  return out;
}, ICONS);
await browser.close();

let html = old('index.html'); const swap = (find, put, times) => { const n = html.split(find).length - 1; if (times ? n !== times : !n) throw new Error(`${n} of: ${find}`); html = html.replaceAll(find, () => put); };
for (const [name, url] of Object.entries(pixels)) swap(`https://win98icons.alexmeub.com/icons/png/${name}.png`, url);
for (const name of ['capitalone', 'resortpass']) swap(`assets/logos/${name}-16bit.svg`, `data:image/svg+xml;base64,${Buffer.from(old(`assets/logos/${name}-16bit.svg`)).toString('base64')}`);
html = html.replace(/ \| \(?\d{3}\)?[-. ]+\d{3}[-. ]+\d{4}/g, '');
swap('<link rel="stylesheet" href="style.css">', `<style>\n${old('style.css')}\n</style>`, 1);
// What a page in a frame may not do itself: a message box, printing, and mail.
const HELPERS = `
  window.alert = (text) => {
    const box = document.createElement('div'); box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', text);
    box.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center';
    box.innerHTML = '<div class="window" style="position:static;display:block;width:270px"><div class="title-bar"><div class="title-bar-text">Windows 98</div></div><div class="window-body" style="padding:14px;text-align:center"><p style="margin-bottom:14px"></p><button class="win98-btn" style="min-width:76px">OK</button></div></div>';
    box.querySelector('p').textContent = text; const ok = box.querySelector('button'); ok.onclick = () => box.remove(); document.body.append(box); ok.focus();
  };
  window.print = () => alert('This computer has no printer. The resume on Windows XP can be printed.');
  if (window.name === 'quiet') window.AudioContext = window.webkitAudioContext = undefined;
  addEventListener('click', (e) => { if (e.target.closest('a[href^="mailto:"]')) { e.preventDefault(); parent.postMessage({ remote: 'mail' }, '*'); } });
  addEventListener('keydown', (e) => { if (e.key === 'F11') { e.preventDefault(); parent.postMessage({ remote: 'full' }, '*'); } });
`;
swap('<script src="script.js"></script>', `<script>${HELPERS}</script>\n    <script>\n${old('script.js').replace(/<\/script/gi, '<\\/script')}\n</script>`, 1);
if (/\d{3}[-. )]+\d{3}[-. ]+\d{4}/.test(html.replace(/base64,[\w+/=]+/g, ''))) throw new Error('A phone number is left.');
if (/(?:src|href)="(?!https:\/\/|data:|mailto:)/.test(html) || /win98icons/.test(html)) throw new Error('Something is still loaded from outside.');
mkdirSync('assets/old', { recursive: true }); writeFileSync('assets/old/windows98.html', html); console.log(`assets/old/windows98.html  ${(html.length / 1024).toFixed(0)} KB`);
