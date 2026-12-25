// Builds dist/HammadOS-preview.html: the whole site in one file that opens with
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

for (const [tag, file, media] of [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"(?: media="([^"]+)")?>/g)]) {
  const css = await read(file);
  html = html.replace(tag, () => `<style${media ? ` media="${media}"` : ''}>\n${css}</style>`);
}
const icon = `data:image/svg+xml;base64,${await read('assets/favicon.svg', 'base64')}`;
html = html.replace('assets/favicon.svg', () => icon);
html = html.replace('<script type="module" src="js/main.js"></script>', () => `<script>globalThis.HAMMADOS_ASSETS=${JSON.stringify(pictures)};</script>\n<script>${js}</script>`);

const left = html.match(/(?:src|href)="(?:js|css|assets)\/[^"]*"/g);
if (left) throw new Error(`Not inlined: ${left.join(', ')}`);
await mkdir(join(root, 'dist'), { recursive: true });
await writeFile(join(root, 'dist/HammadOS-preview.html'), html);
console.log(`dist/HammadOS-preview.html  ${(html.length / 1024 / 1024).toFixed(2)} MB`);
