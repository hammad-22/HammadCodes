import test from 'node:test';
import assert from 'node:assert/strict';
import { readFont, faceName } from '../../js/core/user-fonts.js';
import { blank, buildFont, pack } from '../../js/core/eudc.js';

const box = blank().fill(1, 600, 1900), make = (family, style) => buildFont({ 41: pack(box) }, family, style).buffer;

test('a font file says its family, style, kind and version', () => {
  const f = readFont(make('Box Letters', 'Bold Italic'), 'x.ttf');
  assert.deepEqual({ ...f, copyright: '' }, { family: 'Box Letters', bold: true, italic: true, kind: 'TrueType', version: '1.0', copyright: '' });
  assert.equal(faceName(f), 'Box Letters Bold Italic'); assert.equal(faceName(readFont(make('Box Letters', 'Regular'))), 'Box Letters');
});
test('a family name cannot carry style rules with it', () => {
  assert.equal(readFont(make('Bad"; } body { color: red', 'Regular')).family, 'Bad body color: red');
});
test('what is not a font is turned away, and a web font goes by its file name', () => {
  assert.equal(readFont(new ArrayBuffer(4)), null); assert.equal(readFont(new TextEncoder().encode('just a text file, not a font').buffer, 'a.ttf'), null);
  const web = new Uint8Array(40); web.set([0x77, 0x4f, 0x46, 0x32]); assert.deepEqual((({ family, bold }) => ({ family, bold }))(readFont(web.buffer, 'Night_Sign-Bold.woff2')), { family: 'Night Sign', bold: true });
  const cut = make('Box Letters', 'Regular').slice(0, 300); assert.equal(readFont(cut, 'Cut short.ttf')?.family, 'Cut short');
});
