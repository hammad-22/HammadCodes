import test from 'node:test';
import assert from 'node:assert/strict';
import { readEml, writeEml } from '../../js/core/eml.js';

test('a message comes back as it was written', () => {
  const m = { from: 'Zoë Ünal <zoe@example.com>', to: 'A B <a@example.com>; c@example.com', cc: '', subject: `Café ☕ ${'très '.repeat(20)}long`, at: Date.UTC(2026, 11, 27, 9, 5, 3), body: 'Hi,\n\nLine – two 🙂\n.\nEnd' };
  const file = writeEml(m), back = readEml(file); assert.ok(file.split('\r\n\r\n')[0].split('\r\n').every((l) => l.length < 100 && /^[\x20-\x7e]*$/.test(l))); assert.match(file, /Date: Sun, 27 Dec 2026 09:05:03 \+0000/);
  assert.equal(back.from, m.from); assert.equal(back.subject, m.subject); assert.equal(back.at, m.at); assert.equal(back.body, m.body); assert.match(back.to, /^A B <a@example\.com>; c@example\.com$/);
});
test('a line break in a header cannot add another header', () => { const f = writeEml({ from: 'a', to: 'b', subject: 'x\r\nBcc: evil@example.com', body: '' }); assert.ok(!/^Bcc/m.test(f)); });
test('mail from other programs: parts, quoted text, base64 and pages', () => {
  const multi = ['From: =?iso-8859-1?Q?Ren=E9_X?= <r@example.com>', 'Subject: =?utf-8?B?SGVs?= =?utf-8?B?bG8=?=', 'Content-Type: multipart/alternative; boundary="q1"', '', '--q1', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: quoted-printable', '', 'Caf=C3=A9 is a long =', 'line', '--q1', 'Content-Type: text/html', '', '<p>No</p>', '--q1--', ''].join('\r\n');
  assert.deepEqual(readEml(multi), { from: 'René X <r@example.com>', to: '', cc: '', subject: 'Hello', at: 0, body: 'Café is a long line' });
  assert.equal(readEml('Subject: a\nContent-Type: text/html\n\n<style>x</style><p>One &amp; two</p><script>bad()</script>').body, 'One & two');
  assert.equal(readEml('Subject: a\nContent-Transfer-Encoding: base64\n\nSGk=\n').body, 'Hi'); assert.equal(readEml('just words\n\nmore'), null); assert.equal(readEml(''), null);
});
