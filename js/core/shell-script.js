// What cmd.exe does around its commands: variables, &, &&, || and pipes, IF,
// FOR, and batch files with labels. No DOM; the host supplies the commands.
import { parseLine } from './console-lang.js';

const HIDE = 0xe000; // ^x hides x from the parser until the command runs
const mask = (s) => s.replace(/\^(.)/g, (_, c) => String.fromCharCode(HIDE + c.charCodeAt(0)));
const bare = (s) => s.replace(/[\ue000-\ue07f]/g, (c) => String.fromCharCode(c.charCodeAt(0) - HIDE));

/** Puts in %NAME%, and in a batch file %1 to %9, %* and %%. An unknown name stays as typed at the prompt and is empty in a file. */
export function expand(line, get, args = null) {
  return line.replace(/%%|%\*|%~?[0-9]|%([^%\s=:&|<>()][^%=:]*)%/g, (all, name) => {
    if (all === '%%') return args ? '%' : all;
    if (name === undefined) { if (!args) return all; if (all === '%*') return args.slice(1).join(' '); const v = args[+all.at(-1)] ?? ''; return all[1] === '~' ? v.replace(/^"(.*)"$/, '$1') : v; }
    return get(name) ?? (args ? '' : all);
  });
}
/** Splits at &, &&, || and |, outside quotes and brackets: [{ op, pipe: [text] }]. */
export function splitChain(line) {
  const out = [{ op: '&', pipe: [''] }]; let quoted = false, depth = 0;
  for (let i = 0; i < line.length; i++) {
    const c = line[i], two = line.slice(i, i + 2);
    if (c === '"') quoted = !quoted; else if (!quoted && c === '(') depth++; else if (!quoted && c === ')') depth--;
    if (quoted || depth > 0 || !'&|'.includes(c)) { out.at(-1).pipe.push(out.at(-1).pipe.pop() + c); continue; }
    if (two === '&&' || two === '||') { out.push({ op: two, pipe: [''] }); i++; } else if (c === '&') out.push({ op: '&', pipe: [''] }); else out.at(-1).pipe.push('');
  }
  return out;
}
/** Whole number arithmetic for SET /A: + - * / % and brackets, with names. */
export function sum(text, get) {
  const t = text.match(/\d+|[a-z_]\w*|[-+*/%()]/gi) || []; let i = 0;
  if (t.join('') !== text.replace(/\s/g, '')) throw new Error('Missing operator.');
  const atom = () => { const x = t[i++]; if (x === '(') { const v = add(); if (t[i++] !== ')') throw new Error('Unbalanced parenthesis.'); return v; } if (x === '-') return -atom(); if (x === '+') return atom(); if (/^\d/.test(x || '')) return +x; if (/^[a-z_]/i.test(x || '')) return parseInt(get(x), 10) || 0; throw new Error('Missing operand.'); };
  const mul = () => { let v = atom(); while (['*', '/', '%'].includes(t[i])) { const op = t[i++], w = atom(); if (op !== '*' && !w) throw new Error('Divide by zero error.'); v = op === '*' ? v * w : op === '/' ? Math.trunc(v / w) : v % w; } return v; };
  const add = () => { let v = mul(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + mul() : v - mul(); return v; };
  const v = add(); if (i < t.length) throw new Error('Missing operator.'); return v | 0;
}
/** Lines of a batch file. A bracket left open joins the lines that follow it. */
export function parseBatch(text) {
  const lines = []; let open = '', depth = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    if (!depth && /^(@?rem\b|:)/i.test(line)) { lines.push(line); continue; }
    if (depth && /^(rem\b|::)/i.test(line)) continue;
    open = open ? `${open}${/\($/.test(open) || /^\)/.test(line) ? ' ' : ' & '}${line}` : line;
    let q = false; depth = 0; for (const c of open) { if (c === '"') q = !q; else if (!q && c === '(') depth++; else if (!q && c === ')') depth = Math.max(0, depth - 1); }
    if (!depth) { lines.push(open); open = ''; }
  }
  if (open) lines.push(open);
  return lines;
}
/** The part of `s` inside its first pair of brackets, and what follows. */
function group(s) { let d = 0, q = false; for (let i = 0; i < s.length; i++) { if (s[i] === '"') q = !q; else if (!q && s[i] === '(') d++; else if (!q && s[i] === ')' && !--d) return [s.slice(1, i), s.slice(i + 1)]; } return [s.slice(1), '']; }
const strip = (s) => s.replace(/^"(.*)"$/, '$1');

/**
 * host: { command(parsed, input) gives lines or throws; print(text); prompt();
 * write(redirect, lines); read(name) gives batch text or null; exists(path);
 * glob(pattern); ask(text) for SET /P; key() for PAUSE; tick() lets the page breathe;
 * dynamic(name) for CD, DATE, TIME and RANDOM }
 */
export function createScript(host, vars) {
  let level = 0, stop = false, count = 0;
  const key = (n) => Object.keys(vars).find((k) => k.toLowerCase() === n.toLowerCase());
  const get = (n) => { const k = key(n); return k !== undefined ? vars[k] : n.toLowerCase() === 'errorlevel' ? String(level) : host.dynamic?.(n.toUpperCase()); };
  const put = (n, v) => { const k = key(n) ?? n; if (v === '') delete vars[k]; else vars[k] = v; };

  async function set(rest) {
    const math = /^\s*\/a\s+(.*)$/i.exec(rest), asked = /^\s*\/p\s+"?([^=]+)=(.*?)"?\s*$/i.exec(rest);
    if (math) { const m = /^"?\s*([a-z_]\w*)\s*([-+*/%]?)=(.*?)"?$/i.exec(math[1]); const v = sum(m ? (m[2] ? `${m[1]}${m[2]}(${m[3]})` : m[3]) : math[1], get); if (m) put(m[1], String(v)); return m && frames.length ? [] : [String(v)]; }
    if (asked) { const v = await host.ask(asked[2]); if (v) put(asked[1].trim(), v); return []; }
    const t = strip(rest.trim()), at = t.indexOf('='); if (at > 0) { put(t.slice(0, at).trim(), t.slice(at + 1)); return []; }
    const list = Object.keys(vars).filter((k) => k.toLowerCase().startsWith(t.toLowerCase())).sort((a, b) => a.localeCompare(b)); if (!list.length) throw new Error(`Environment variable ${t} not defined`);
    return list.map((k) => `${k}=${vars[k]}`);
  }
  const frames = [];
  async function branch(body) { // IF
    let t = body.trim(), not = false; const fold = /^\/i\s+/i.exec(t); if (fold) t = t.slice(fold[0].length);
    const n = /^not\s+/i.exec(t); if (n) { not = true; t = t.slice(n[0].length); }
    let yes, m;
    if ((m = /^exist\s+("[^"]*"|\S+)\s*/i.exec(t))) yes = host.exists(bare(strip(m[1])));
    else if ((m = /^errorlevel\s+(\d+)\s*/i.exec(t))) yes = level >= +m[1];
    else if ((m = /^defined\s+(\S+)\s*/i.exec(t))) yes = get(m[1]) !== undefined;
    else if ((m = /^("[^"]*"|[^\s=]*)\s*==\s*("[^"]*"|\S*)\s*/.exec(t))) yes = fold ? m[1].toLowerCase() === m[2].toLowerCase() : m[1] === m[2];
    else if ((m = /^("[^"]*"|\S+)\s+(equ|neq|lss|leq|gtr|geq)\s+("[^"]*"|\S+)\s*/i.exec(t))) { const num = [m[1], m[3]].every((x) => /^-?\d+$/.test(x)), a = num ? +m[1] : m[1], b = num ? +m[3] : m[3]; yes = { equ: a === b, neq: a !== b, lss: a < b, leq: a <= b, gtr: a > b, geq: a >= b }[m[2].toLowerCase()]; }
    else throw new Error('The syntax of the command is incorrect.');
    t = t.slice(m[0].length); let then = t, other = '';
    if (t.startsWith('(')) { const [inside, after] = group(t); then = inside; const e = /^\s*else\s+(.*)$/i.exec(after); if (e) other = e[1].startsWith('(') ? group(e[1])[0] : e[1]; }
    return yes !== not ? chain(then) : other ? chain(other) : true;
  }
  async function loop(body) { // FOR
    const m = /^\s*(\/l\s+)?%([a-z])\s+in\s*(\(.*)$/i.exec(body); if (!m) throw new Error('The syntax of the command is incorrect.');
    const [inside, after] = group(m[3]), d = /^\s*do\s+(.*)$/i.exec(after); if (!d) throw new Error('The syntax of the command is incorrect.');
    const words = inside.match(/"[^"]*"|[^\s,;]+/g) || []; let list;
    if (m[1]) { const [a, by, z] = words.map(Number); if (words.length !== 3 || [a, by, z].some((x) => !Number.isFinite(x))) throw new Error('The syntax of the command is incorrect.'); list = { *[Symbol.iterator]() { for (let i = a; by >= 0 ? i <= z : i >= z; i += by) yield String(i); } }; } else list = words.flatMap((w) => (/[*?]/.test(w) ? host.glob(bare(strip(w))) : [w]));
    const run = d[1].startsWith('(') ? group(d[1])[0] : d[1];
    for (const v of list) { if (stop || frames.at(-1)?.jump) break; await chain(run.replace(new RegExp(`%~?${m[2]}(?![a-z0-9]*%)`, 'g'), () => v)); }
    return true;
  }
  /** Runs one command. Returns its lines, or null when it failed. */
  async function single(text, input, last) {
    const p = parseLine(text); for (const k of ['cmd', 'rest', 'error']) p[k] = bare(p[k]); p.args = p.args.map(bare); if (p.redirect) p.redirect.file = bare(p.redirect.file);
    if (!p.cmd && !p.error) return input || [];
    if (++count % 40 === 0) await host.tick?.();
    try {
      if (p.error) throw new Error(p.error);
      const frame = frames.at(-1), quiet = [];
      let lines = quiet;
      if (p.cmd === 'rem' || p.cmd === 'setlocal' || p.cmd === 'endlocal') { /* nothing to do */ }
      else if (p.cmd === 'set') lines = await set(p.rest);
      else if (p.cmd === 'pause') { host.print('Press any key to continue . . .'); await host.key(); }
      else if (p.cmd === 'echo' && /^(on|off)$/i.test(p.rest.trim())) { if (frame) frame.echo = /on/i.test(p.rest); }
      else if (p.cmd === 'echo' && !p.rest.trim() && !/^\s*echo[.:]/i.test(text)) lines = [`ECHO is ${frame?.echo === false ? 'off' : 'on'}.`];
      else if (p.cmd === 'goto' && frame) frame.jump = (p.args[0] || '').replace(/^:/, '').toLowerCase();
      else if (p.cmd === 'shift' && frame) frame.args.splice(1, 1);
      else if (p.cmd === 'exit' && frame && /^\/b$/i.test(p.args[0] || '')) { level = +p.args[1] || 0; frame.jump = 'eof'; return quiet; }
      else if (p.cmd === 'call') { const words = text.trim().slice(4).trim().match(/"[^"]*"|\S+/g) || []; await call(words.map(bare)); return quiet; }
      else {
        const file = host.read(p.cmd);
        if (file !== null && file !== undefined) { const words = text.trim().match(/"[^"]*"|\S+/g) || []; await batch(file, words.map(bare)); if (frame) frame.jump = 'eof'; return quiet; } // without CALL a batch file does not come back
        lines = await host.command(p, input) || quiet; if (host.level !== undefined) { level = host.level; host.level = undefined; if (last && level) { for (const l of lines) host.print(l); return null; } }
      }
      if (!['rem', 'goto', 'set', 'shift', 'pause', 'echo', 'if'].includes(p.cmd)) level = 0;
      if (p.redirect) { host.write(p.redirect, lines); return []; }
      if (last) { for (const l of lines) host.print(l); return []; }
      return lines;
    } catch (e) { level = 1; for (const l of e.message.split('\n')) host.print(l); return null; }
  }
  /** A line that may hold several commands. Returns whether the last one worked. */
  async function chain(line) {
    let ok = true; const head = /^\s*@?\s*(if|for)\s+/i.exec(line);
    if (head) { const rest = line.slice(head[0].length); try { return await (head[1].toLowerCase() === 'if' ? branch(rest) : loop(rest)); } catch (e) { level = 1; for (const l of e.message.split('\n')) host.print(l); return false; } }
    const parts = splitChain(line);
    for (const [i, part] of parts.entries()) {
      if (stop || frames.at(-1)?.jump) break; if ((part.op === '&&' && !ok) || (part.op === '||' && ok)) continue;
      if (part.pipe.length === 1 && /^\s*(if|for)\s+/i.test(part.pipe[0])) return chain(parts.slice(i).map((q, k) => (k ? q.op : '') + q.pipe.join('|')).join(''));
      if (part.pipe.length === 1 && /^\s*\(/.test(part.pipe[0])) { ok = await chain(group(part.pipe[0].trim())[0]); continue; }
      let lines = null; ok = true;
      for (const [k, t] of part.pipe.entries()) { if (stop) return false; lines = await single(t.trim().replace(/^@/, ''), lines, k === part.pipe.length - 1); if (lines === null) { ok = false; break; } }
    }
    return ok;
  }
  async function call(words) {
    if (words[0]?.startsWith(':')) { const f = frames.at(-1); if (!f) throw new Error('Invalid attempt to call batch label outside of batch script.'); await batch(f.text, [f.args[0], ...words.slice(1)], words[0].slice(1).toLowerCase()); return; }
    const file = host.read(strip(words[0] || '')); if (file !== null && file !== undefined) await batch(file, words); else await chain(words.join(' '));
  }
  async function batch(text, args, from = '') {
    if (frames.length > 30) throw new Error('Batch files are nested too deeply.');
    const lines = parseBatch(text), frame = { text, args, echo: frames.at(-1)?.echo ?? true, jump: from }; frames.push(frame); let i = 0;
    try {
      while (!stop) {
        if (frame.jump) { const to = frame.jump; frame.jump = ''; if (to === 'eof') break; i = lines.findIndex((l) => new RegExp(`^:\\s*${to.replace(/[^\w-]/g, '\\$&')}(\\s|$)`, 'i').test(l)); if (i < 0) throw new Error(`The system cannot find the batch label specified - ${to}`); }
        if (i >= lines.length) break;
        const line = lines[i++]; if (line.startsWith(':')) { if (++count % 40 === 0) await host.tick?.(); continue; }
        const now = expand(mask(line), get, frame.args); if (frame.echo && !now.startsWith('@')) { host.print(); host.print(host.prompt() + bare(now)); }
        await chain(now);
      }
    } finally { frames.pop(); }
  }
  return {
    get, put, get running() { return frames.length > 0; }, get echo() { return frames.at(-1)?.echo ?? true; },
    /** Runs a line typed at the prompt. */
    async run(line) { stop = false; const now = expand(mask(line), get); await chain(now); const stopped = stop; stop = false; return !stopped; },
    /** Runs a batch file that was opened from a folder. */
    async file(text, args) { stop = false; try { await batch(text, args); } catch (e) { host.print(e.message); } const stopped = stop; stop = false; return !stopped; },
    stop() { stop = true; },
  };
}
