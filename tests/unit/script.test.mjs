import test from 'node:test';
import assert from 'node:assert/strict';
import { createScript, expand, splitChain, sum, parseBatch } from '../../js/core/shell-script.js';

/** A small world: files by name, and a few commands. */
async function run(line, files = {}, answers = []) {
  const out = [], vars = { USERNAME: 'Hammad' };
  const host = {
    print: (t = '') => out.push(t), prompt: () => 'C:\\>', read: (n) => files[/\.bat$/i.test(n) ? n : `${n}.bat`] ?? null, exists: (p) => p in files, glob: () => Object.keys(files).filter((f) => f.endsWith('.txt')),
    write: (r, l) => { files[r.file] = (r.append ? files[r.file] || '' : '') + l.map((x) => `${x}\n`).join(''); }, ask: async () => answers.shift() || '', key: async () => {}, tick: async () => {}, dynamic: (n) => (n === 'CD' ? 'C:\\' : undefined),
    command({ cmd, args, rest }, input) { if (cmd === 'echo') return [rest]; if (cmd === 'type') { if (!(args[0] in files)) throw new Error('not found'); return files[args[0]].trimEnd().split('\n'); } if (cmd === 'sort') return [...input].sort(); throw new Error(`'${cmd}' is not recognized`); },
  };
  const s = createScript(host, vars); await s.run(line); return { out, vars, files, s };
}
const text = async (...a) => (await run(...a)).out.filter(Boolean);

test('variables at the prompt and in a file', () => {
  const get = (n) => ({ a: '1' }[n.toLowerCase()]);
  assert.equal(expand('%A% %none% 50% off', get), '1 %none% 50% off'); assert.equal(expand('%a%-%none%-%%-%1-%~2-%*', get, ['x', 'p', '"q r"']), '1--%-p-q r-p "q r"');
});
test('chains and pipes split outside quotes and brackets', () => {
  assert.deepEqual(splitChain('a & b && c || d | e').map((x) => [x.op, x.pipe.map((t) => t.trim())]), [['&', ['a']], ['&', ['b']], ['&&', ['c']], ['||', ['d', 'e']]]); assert.equal(splitChain('echo "a & b" (c & d)').length, 1);
});
test('&, &&, || and pipes', async () => {
  assert.deepEqual(await text('echo a&& echo b || echo c'), ['a', 'b']); assert.deepEqual(await text('bad && echo b || echo c'), ["'bad' is not recognized", 'c']);
  assert.deepEqual(await text('type l.txt | sort', { 'l.txt': 'b\na\nc\n' }), ['a', 'b', 'c']); assert.deepEqual(await text('echo a ^& b ^> c'), ['a & b > c']);
});
test('SET, SET /A and SET /P', async () => {
  const { vars, out } = await run('set X=hello world& set /a N=(2+3)*4-7%4 & set /a N+=1 & set /p Q=Name? & set USERNAME=', {}, ['Ada']);
  assert.equal(vars.X, 'hello world'); assert.equal(vars.N, '18'); assert.equal(vars.Q, 'Ada'); assert.equal('USERNAME' in vars, false); assert.deepEqual(out, ['17', '18']);
  assert.throws(() => sum('4/0', () => ''), /zero/); assert.throws(() => sum('4 4', () => ''), /operator/); assert.throws(() => sum('alert(1);', () => ''), /./);
});
test('IF with ELSE, NOT, EXIST, comparisons and ERRORLEVEL', async () => {
  assert.deepEqual(await text('if 1==1 (echo yes) else (echo no)'), ['yes']); assert.deepEqual(await text('if "a b"=="c" (echo yes) else echo no'), ['no']); assert.deepEqual(await text('if not exist q.txt echo none'), ['none']);
  assert.deepEqual(await text('if 10 gtr 9 echo more & echo both'), ['more', 'both']); assert.deepEqual(await text('bad & if errorlevel 1 echo failed'), ["'bad' is not recognized", 'failed']); assert.deepEqual(await text('if /i AB==ab echo same'), ['same']);
});
test('FOR over words, files and numbers', async () => {
  assert.deepEqual(await text('for %i in (x y) do echo %i!'), ['x!', 'y!']); assert.deepEqual(await text('for %f in (*.txt) do echo %f', { 'a.txt': '', 'b.txt': '' }), ['a.txt', 'b.txt']); assert.deepEqual(await text('for /l %n in (3,-1,1) do echo %n'), ['3', '2', '1']);
});
test('a batch file: labels, a loop, arguments, CALL and SHIFT', async () => {
  const files = { 'count.bat': '@echo off\nset N=1\n:again\necho %1 %N%\nset /a N+=1\nif %N% leq 3 goto again\ncall sub.bat "two words"\necho back\ngoto :eof\necho never', 'sub.bat': 'shift\necho [%~1]\ncall :part x\nexit /b\n:part\necho part %1' };
  assert.deepEqual(await text('count lap', files), ['lap 1', 'lap 2', 'lap 3', '[]', 'part x', 'back']);
});
test('a file shows its commands until ECHO OFF, and brackets span lines', async () => {
  assert.deepEqual(await text('a', { 'a.bat': 'echo hi\n@echo off\nif 1==1 (\n  echo one\n  echo two\n) else (\n  echo three\n)' }), ['C:\\>echo hi', 'hi', 'one', 'two']); assert.equal(parseBatch('for %%i in (a) do (\necho %%i\n)\necho z').length, 2);
});
test('an endless loop can be stopped', async () => {
  const w = await run('echo'); assert.deepEqual(w.out, ['ECHO is on.']);
  let n = 0; const s = createScript({ print() {}, prompt: () => '', read: (f) => (f === 'x' ? '@echo off\n:a\ngoto a' : null), command: () => [], tick: async () => { if (++n > 3) s.stop(); } }, {}); assert.equal(await s.run('x'), false);
});
