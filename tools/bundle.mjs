// Builds dist/Windows-XP-preview.html: the whole site in one file that opens with
// a double-click, no server needed. The deployed site does not use this file.
import { build } from 'esbuild';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p, enc = 'utf8') => readFile(join(root, p), enc);
let html = await read('index.html');

const { outputFiles } = await build({ entryPoints: [join(root, 'js/main.js')], bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', minifySyntax: true, minifyWhitespace: true, write: false });
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const pictures = {};
for (const f of await readdir(join(root, 'assets/wallpapers'))) {
  if (f.endsWith('.webp')) pictures[`assets/wallpapers/${f}`] = `data:image/webp;base64,${await read(`assets/wallpapers/${f}`, 'base64')}`;
}
// Pictures that Hammad supplied for the local copy. local/ is not in the public repository, and without it the site keeps its own.
for (const f of await readdir(join(root, 'local')).catch(() => [])) { const type = { webp: 'webp', jpg: 'jpeg' }[f.split('.').at(-1)]; if (type) pictures[`local/${f}`] = `data:image/${type};base64,${await read(`local/${f}`, 'base64')}`; }
for (const f of await readdir(join(root, 'local/sounds')).catch(() => [])) if (f.endsWith('.wav')) pictures[`local/sounds/${f}`] = `data:audio/wav;base64,${await read(`local/sounds/${f}`, 'base64')}`; // named after the event
const icons = {}; // local/icons/<name>-<size>.png, used in place of the drawn icon of that name
for (const f of await readdir(join(root, 'local/icons')).catch(() => [])) { const m = f.match(/^(.+)-(\d+)\.png$/); if (m) (icons[m[1]] ||= []).push([+m[2], `data:image/png;base64,${await read(`local/icons/${f}`, 'base64')}`]); }
for (const l of Object.values(icons)) l.sort((a, b) => a[0] - b[0]);
pictures['assets/old/windows98.html'] = `data:text/html;base64,${await read('assets/old/windows98.html', 'base64')}`;

for (const [tag, file, media] of [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"(?: media="([^"]+)")?>/g)]) {
  let css = await read(file);
  for (const [whole, path] of [...css.matchAll(/url\((\.\.\/assets\/[^)]+)\)/g)]) css = css.replaceAll(whole, `url(data:image/png;base64,${await read(path.slice(3), 'base64')})`);
  html = html.replace(tag, () => `<style${media ? ` media="${media}"` : ''}>\n${css}</style>`);
}
html = html.replace(/  <!-- modules:[\s\S]*?<!-- \/modules -->\n/, ''); // everything is in the one script
const icon = `data:image/svg+xml;base64,${await read('assets/favicon.svg', 'base64')}`;
html = html.replace('assets/favicon.svg', () => icon);
html = html.replace('<script type="module" src="js/main.js"></script>', () => `<script>globalThis.XP_ASSETS=${JSON.stringify(pictures)};globalThis.XP_ICONS=${JSON.stringify(icons)};</script>\n<script>${js}</script>`);

html = html.replace('  <script src="js/recover.js"></script>\n', ''); // one file cannot be half updated

const left = html.match(/(?:src|href)="(?:js|css|assets)\/[^"]*"/g);
if (left) throw new Error(`Not inlined: ${left.join(', ')}`);
await mkdir(join(root, 'dist'), { recursive: true });
await writeFile(join(root, 'dist/Windows-XP-preview.html'), html);
console.log(`dist/Windows-XP-preview.html  ${(html.length / 1024 / 1024).toFixed(2)} MB`);
