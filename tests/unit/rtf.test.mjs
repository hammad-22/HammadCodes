import test from 'node:test';
import assert from 'node:assert/strict';
import { fromRtf, fromText, isRtf, paragraph, picture, run, toRtf, toText, tabStops, nextStop } from '../../js/core/rtf.js';
const doc = [paragraph([run('Hello ', { b: true, size: 24, font: 'Georgia' }), run('world', { i: true, u: true, color: '#cc0000' })], { align: 'center' }), paragraph(), paragraph([run('back\\slash {braces} tab\there')], { bullet: true }), paragraph([run('caf\u00e9 \u201cquotes\u201d \u4f60 \ud83d\ude00 5?', { s: true })], { align: 'right' })];
test('rich text survives a save and an open', () => { const text = toRtf(doc); assert.ok(isRtf(text)); assert.ok(/^[\x00-\x7f]*$/.test(text)); assert.deepEqual(fromRtf(text), doc); assert.equal(toRtf(fromRtf(text)), text); });
test('plain text survives too', () => { const t = 'one\n\n  two\nthree'; assert.equal(toText(fromText(t)), t); assert.equal(toText(fromRtf(toRtf(fromText(t)))), t); });
test('reads a file written by another program', () => { const d = fromRtf("{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0\\fswiss Tahoma;}{\\f1 Verdana;}}{\\colortbl;\\red0\\green128\\blue255;}{\\*\\generator Msftedit 5.41;}{\\info{\\author Nobody}}\\f0\\fs20 It\\'92s \\b bold\\b0  and \\cf1\\f1 blue\\cf0\\par\nnext\\par}"); assert.equal(toText(d), 'It\u2019s bold and blue\nnext\n'); assert.deepEqual(d[0].runs.map((r) => [r.text, r.b, r.font, r.color]), [['It\u2019s ', false, 'Tahoma', '#000000'], ['bold', true, 'Tahoma', '#000000'], [' and ', false, 'Tahoma', '#000000'], ['blue', false, 'Verdana', '#0080ff']]); });
test('damaged rich text never throws', () => { const text = toRtf(doc); for (let i = 0; i < text.length; i += 7) { fromRtf(text.slice(0, i)); fromRtf(text.slice(i)); } fromRtf('{\\rtf1 }}}}{{{'); });
test('tab stops are kept, tidied and stepped through', () => {
  const d = [paragraph([run('a\tb\tc')], { left: 0.5, tabs: [1.25, 3] }), paragraph([run('next')])];
  assert.match(toRtf(d), /\\li720\\tx1800\\tx4320/); assert.deepEqual(fromRtf(toRtf(d)), d);
  assert.deepEqual(tabStops([3, 1, 1.001, -2, 0, 25, NaN]), [1, 3]);
  assert.equal(nextStop([1.25, 3], 0.2), 1.25); assert.equal(nextStop([1.25, 3], 1.25), 3); assert.equal(nextStop([1.25, 3], 3.1), 3.5); assert.equal(nextStop([], 0), 0.5); assert.equal(nextStop([], 0.5), 1);
});
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
test('pictures are kept in the file with their size, and leave plain text alone', () => {
  const d = [paragraph([run('before '), picture(PNG, 200, 80), run(' after')]), paragraph([picture(PNG, 96, 96), picture(PNG, 96, 96)], { align: 'center' })];
  const text = toRtf(d); assert.match(text, /\\pngblip\\picw200\\pich80\\picwgoal3000\\pichgoal1200\n89504e47/); assert.deepEqual(fromRtf(text), d); assert.equal(toRtf(fromRtf(text)), text); assert.equal(toText(d), 'before  after\n');
  assert.equal(picture(PNG, 1, 99999).pic.w, 8); assert.equal(picture(PNG, 1, 99999).pic.h, 2000);
  for (let i = 0; i < text.length; i += 11) { fromRtf(text.slice(0, i)); fromRtf(text.slice(i)); }
});
test('pictures from other programs: Word keeps two copies, and a kind a browser cannot show is passed over', () => {
  const hex = Buffer.from(PNG.split(',')[1], 'base64').toString('hex');
  const d = fromRtf(`{\\rtf1 a{\\*\\shppict{\\pict{\\*\\picprop{\\sp{\\sn x}{\\sv 1}}}\\pngblip\\picwgoal1500\\pichgoal750{\\*\\blipuid abcdef}\r\n${hex}}}{\\nonshppict{\\pict\\wmetafile8 0100}}b{\\pict\\wmetafile8\\picwgoal100 010009000003}c}`);
  assert.deepEqual(d, [paragraph([run('a'), picture(PNG, 100, 50), run('bc')])]);
  const long = 'deadbeef'.repeat(6); assert.equal(toText(fromRtf(`{\\rtf1 ${long} \\u20320?${long}}`)), `${long} \u4f60?${long}`.replace('?', ''));
  assert.equal(toText(fromRtf(`{\\rtf1 \\u20320 a${long}}`)), `\u4f60${long}`);
  assert.equal(toRtf([paragraph([picture('https://example.com/a.png', 10, 10), picture('data:image/svg+xml;base64,PHN2Zz4=', 10, 10)])]).includes('pict'), false);
});
