// Lists every module the page needs as <link rel="modulepreload"> in index.html,
// so the browser fetches them together instead of discovering them import by
// import. Run `npm run preload` after adding or removing a file in js/.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const START = '  <!-- modules: npm run preload -->\n', END = '  <!-- /modules -->\n';

/** Every file reached by import from js/main.js, nearest first. */
export async function modules(entry = 'js/main.js') {
  const seen = new Set([entry]);
  for (const file of seen) {
    const source = await readFile(join(root, file), 'utf8');
    for (const [, path] of source.matchAll(/^(?:import|export)\s(?:[^'";]*\sfrom\s)?'(\.[^']+)'/gm)) seen.add(relative(root, resolve(root, dirname(file), path)));
  }
  return [...seen];
}
export const tags = (list) => START + list.map((f) => `  <link rel="modulepreload" href="${f}">\n`).join('') + END;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(root, 'index.html');
  const html = await readFile(file, 'utf8');
  const list = await modules();
  const from = html.indexOf(START), to = html.indexOf(END);
  const at = html.indexOf('  <script src="js/recover.js">');
  await writeFile(file, from < 0 ? html.slice(0, at) + tags(list) + html.slice(at) : html.slice(0, from) + tags(list) + html.slice(to + END.length));
  console.log(`${list.length} modules listed in index.html`);
}
