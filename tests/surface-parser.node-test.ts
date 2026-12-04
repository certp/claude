import assert from 'node:assert/strict';
import { test } from 'node:test';

import { richTextRuns } from '../src/catalog/surface-parser.ts';
import { referenceRichTextRuns } from './fixtures/reference-rich-text.ts';
import './fixtures/init-surface-parser.ts';

const samples = [
  '',
  '<p>Việt 日本語 café e\u0301 😀 &amp; &AMP; &#128512; &#xD800; &#0; &#x110000;</p>',
  '<pre>  x &lt; y\n  z</pre><ol><li>first</li><li><b>second</b></li></ol>',
  '<table><tr><th>Heading</th><td><em>Cell</em></td></tr></table>',
  '<!-- hidden --><p>A<br>B<hr>C<img src="no">D</p>',
  '<div><ol><li><ul><li>Nested</li></ul></li><li>Second</li></ol></div>',
  '<B>Upper</b><a_x>Bad</a_x><b/>plain <a incomplete',
  '<p>\uFEFF \u0085 \u2028 \u00A0</p>&#x000000000000000000000000041; &#1#2; &unknown;',
  '\ud800 lone surrogate \udc00',
  '<!-- open comment <p>visible',
  '<p><b>mismatched</p>plain</b>',
  '<p>Long ' + 'Việt &amp; 日本語 😀 '.repeat(300) + '</p>',
];

test('WASM parser preserves complete runs including Unicode and malformed markup', () => {
  for (const html of samples) {
    assert.deepEqual(richTextRuns(html), referenceRichTextRuns(html));
  }
});

test('synthetic microbenchmark includes host/wasm transfer and output decoding', () => {
  const iterations = 300;
  const workload = samples.slice(1);

  const measure = (parse: typeof richTextRuns) => {
    const start = performance.now();
    let count = 0;
    for (let i = 0; i < iterations; i++) {
      for (const html of workload) count += parse(html).length;
    }

    return { duration: performance.now() - start, count };
  };

  measure(referenceRichTextRuns);
  measure(richTextRuns);
  const ts: number[] = [];
  const wasm: number[] = [];
  for (let round = 0; round < 5; round++) {
    const a = round % 2 === 0 ? measure(referenceRichTextRuns) : measure(richTextRuns);
    const b = round % 2 === 0 ? measure(richTextRuns) : measure(referenceRichTextRuns);
    assert.equal(a.count, b.count);
    ts.push((round % 2 === 0 ? a : b).duration);
    wasm.push((round % 2 === 0 ? b : a).duration);
  }
  ts.sort((a, b) => a - b);
  wasm.sort((a, b) => a - b);
  console.log('SURFACE_PARSER_BENCH ts_ms=' + ts[2].toFixed(2) + ' wasm_ms=' + wasm[2].toFixed(2));
});
