import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, address, layOut, marqueeOf, tableOf } from '../../js/core/page-source.js';

test('each block of a page goes on its own line, and formatted text is left alone', () => {
  assert.equal(layOut('<h1>A</h1><p>one <b>two</b></p><hr><ul><li>x</li><li>y</li></ul>'), '<h1>A</h1>\n<p>one <b>two</b></p>\n<hr>\n<ul>\n<li>x</li>\n<li>y</li>\n</ul>');
  assert.equal(layOut('<p>a</p><pre>  <p>b\n\n\n  c</pre><p>d</p>'), '<p>a</p>\n<pre>  <p>b\n\n\n  c</pre>\n<p>d</p>');
});
test('laying out a page twice changes nothing more', () => { for (const t of TEMPLATES) { const once = layOut(t.make('today')); assert.equal(layOut(once), once, t.id); } });
test('an address is completed, and one that runs a script is refused', () => {
  assert.equal(address('www.example.com'), 'http://www.example.com'); assert.equal(address('example.com/a'), 'http://example.com/a'); assert.equal(address('a@b.org'), 'mailto:a@b.org'); assert.equal(address('page two.htm'), 'page two.htm'); assert.equal(address('https://x.y/'), 'https://x.y/');
  for (const bad of ['', ' ', 'javascript:alert(1)', 'JaVa\tScript:alert(1)', ' data:text/html,x', 'vbscript:x']) assert.equal(address(bad), null, bad);
});
test('tables have the cells asked for, and marquee text cannot carry tags', () => {
  const t = tableOf({ rows: 3, cols: 2, border: 1, pad: 4, width: 50 }); assert.equal(t.match(/<td>/g).length, 6); assert.equal(t.match(/<tr>/g).length, 3); assert.match(t, /width="50%"/);
  assert.equal(marqueeOf({ text: '<b>&', way: 'left', how: 'slide' }), '<marquee direction="left" behavior="slide">&lt;b&gt;&amp;</marquee>');
});
