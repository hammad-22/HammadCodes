// Command prompt parsing: quotes, redirection and wildcards. Pure functions.

/** Splits a line into words. Quotes group words and are removed. */
export function tokenize(line) {
  const out = [];
  let cur = '', quoted = false, any = false;
  for (const ch of line) {
    if (ch === '"') { quoted = !quoted; any = true; } else if (/\s/.test(ch) && !quoted) { if (any || cur) out.push(cur); cur = ''; any = false; } else cur += ch;
  }
  if (any || cur) out.push(cur);
  return out;
}

/** { cmd, args, rest, redirect: { file, append } | null, error } */
export function parseLine(line) {
  let quoted = false, at = -1;
  for (let i = 0; i < line.length; i++) { if (line[i] === '"') quoted = !quoted; else if (line[i] === '>' && !quoted) { at = i; break; } }
  let redirect = null, body = line;
  if (at >= 0) {
    const append = line[at + 1] === '>';
    const target = tokenize(line.slice(at + (append ? 2 : 1)));
    if (target.length !== 1 || target[0].includes('>')) return { cmd: '', args: [], rest: '', redirect: null, error: 'The syntax of the command is incorrect.' };
    redirect = { file: target[0], append };
    body = line.slice(0, at);
  }
  body = body.trimStart();
  const m = /^(cd|chdir|md|mkdir|rd|rmdir|dir|echo|type|del|cls)(?=[.\\/])/i.exec(body); // cd.. and cd\ need no space
  const first = m ? m[1] : /^"[^"]*"?|^\S+/.exec(body)?.[0] || '';
  const rest = body.slice(first.length);
  return { cmd: first.replace(/"/g, '').toLowerCase(), args: tokenize(rest), rest: rest.replace(/^[ .](?=.|$)/, ''), redirect, error: '' };
}

export const wildcard = (pattern) => new RegExp(`^${pattern.normalize('NFC').toLowerCase().replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, 'u');

/** Finds the path fragment under the caret for Tab completion. */
export function completionTarget(line) {
  const open = (line.match(/"/g) || []).length % 2 === 1;
  const start = open ? line.lastIndexOf('"') : Math.max(line.lastIndexOf(' ') + 1, 0);
  const word = line.slice(start).replace(/"/g, '');
  const cut = Math.max(word.lastIndexOf('\\'), word.lastIndexOf('/')) + 1;
  return { start, dir: word.slice(0, cut), stem: word.slice(cut) };
}

/** Where two lists of lines differ, as FC shows it: [[lines of a], [lines of b]] with the nearest equal line at each end. */
export function differences(a, b) {
  const out = []; let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && a[i] === b[j]) { i++; j++; continue; }
    // The nearest place where both go on alike for two lines, or both end.
    let to = [a.length, b.length];
    search: for (let d = 1; d <= a.length - i + b.length - j; d++) for (let x = Math.max(0, d - (b.length - j)); x <= Math.min(d, a.length - i); x++) {
      const p = i + x, q = j + d - x; if (p < a.length && a[p] === b[q] && (a[p + 1] === b[q + 1])) { to = [p, q]; break search; }
    }
    const from = i && j ? 1 : 0; out.push([a.slice(i - from, to[0] + 1), b.slice(j - from, to[1] + 1)]); [i, j] = to;
  }
  return out;
}
