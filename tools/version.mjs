// Stamps js/core/version.js with a fingerprint of every file the page uses, so
// Windows Update can tell a newer copy from the one that is open. `npm run preload` runs it.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
export const STAMP = 'js/core/version.js';
export async function fingerprint() {
  const hash = createHash('sha256'), files = ['index.html'];
  for (const dir of ['js', 'css', 'assets']) for (const f of await readdir(join(root, dir), { recursive: true, withFileTypes: true })) if (f.isFile() && !f.name.startsWith('.')) files.push(join(f.parentPath, f.name).slice(root.length).replaceAll('\\', '/'));
  for (const f of files.filter((n) => n !== STAMP).sort()) hash.update(`${f}\0`).update(await readFile(join(root, f)));
  return hash.digest('hex').slice(0, 12);
}
export const stamped = (v) => `// Written by \`npm run preload\`. A fingerprint of this copy of the site.\nexport const VERSION = '${v}';\n`;
