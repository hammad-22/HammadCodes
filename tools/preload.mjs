// Lists every module the page needs as <link rel="modulepreload"> in index.html,
// so the browser fetches them together instead of discovering them import by
// import. Run `npm run preload` after adding or removing a file in js/,
// and before a commit: it also stamps the version that Windows Update compares.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog, fingerprint, LIST, stamped, STAMP } from './version.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const START = '  <!-- modules: npm run preload -->\n', END = '  <!-- /modules -->\n';

/** Every file reached by import from js/main.js, nearest first. */
export async function modules(entries = ['js/main.js']) {
  const seen = new Set(entries);
  for (const file of seen) {
    const source = await readFile(join(root, file), 'utf8');
    for (const [, path] of source.matchAll(/^(?:import|export)\s(?:[^'";]*\sfrom\s)?'(\.[^']+)'/gm)) seen.add(relative(root, resolve(root, dirname(file), path)));
  }
  return [...seen];
}
/** What the boot and sign-in screens need first, then the programs, which can wait their turn. */
export async function plan() {
  const first = await modules(), all = await modules([...first, 'js/shell/desk.js']);
  // Fetched when a program is first opened, so index.html does not ask for these.
  const source = await readFile(join(root, 'js/apps/later.js'), 'utf8'), opened = [...source.matchAll(/import\('\.\/([^']+)'\)/g)].map((m) => `js/apps/${m[1]}`);
  return { first, later: all.slice(first.length), opened: (await modules([...all, ...opened])).slice(all.length) };
}
const tag = (f, low) => `  <link rel="modulepreload" href="${f}"${low ? ' fetchpriority="low"' : ''}>\n`;
export const tags = ({ first, later }) => START + first.map((f) => tag(f)).join('') + later.map((f) => tag(f, true)).join('') + END;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(root, 'index.html');
  const html = await readFile(file, 'utf8');
  const list = await plan();
  const from = html.indexOf(START), to = html.indexOf(END);
  const at = html.indexOf('  <script src="js/recover.js">');
  await writeFile(file, from < 0 ? html.slice(0, at) + tags(list) + html.slice(at) : html.slice(0, from) + tags(list) + html.slice(to + END.length));
  await writeFile(join(root, LIST), await catalog());
  await writeFile(join(root, STAMP), stamped(await fingerprint()));
  console.log(`${list.first.length} modules listed first in index.html, ${list.later.length} after them, ${list.opened.length} when a program is opened`);
}
