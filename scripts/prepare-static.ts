import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BANK_FORMAT } from '../src/catalog/protected-question-bank.ts';
import { QUESTION_COUNTS } from '../src/catalog/question-bank.ts';

const output = fileURLToPath(new URL('../dist/', import.meta.url));
const html = readFileSync(join(output, 'index.html'), 'utf8');
assert.match(html, /<meta[^>]+name="robots"[^>]+content="noindex"/i);
assert.ok(!existsSync(join(output, 'server')), 'No server build expected');
assert.ok(!existsSync(join(output, 'client')), 'SPA assets belong directly in dist');
assert.ok(!existsSync(join(output, 'data')), 'Raw question banks must not be published');

// GitHub Pages has no SPA rewrite support. Copy only the built HTML shell,
// not the assets, for each supported browser-history URL.
const chunks = readdirSync(join(output, 'assets'));
assert.ok(!chunks.some((name) => name.endsWith('.map')), 'Source maps must not be published');
assert.ok(
  chunks.some((name) => name.startsWith('question-bank.worker-') && name.endsWith('.js')),
  'Expected isolated question worker',
);
const scripts = chunks
  .filter((name) => name.endsWith('.js'))
  .map((name) => readFileSync(join(output, 'assets', name), 'utf8'));
for (const cert of Object.keys(QUESTION_COUNTS)) {
  const bankChunks = chunks.filter((name) => new RegExp('^' + cert + '-[\\w-]+\\.js$').test(name));
  assert.equal(bankChunks.length, 1, 'Expected one hashed bank chunk for ' + cert);
  const chunk = readFileSync(join(output, 'assets', bankChunks[0]), 'utf8');
  assert.ok(chunk.includes(BANK_FORMAT), 'Expected encrypted bank chunk for ' + cert);
  const source = JSON.parse(
    readFileSync(new URL('../data/' + cert + '.json', import.meta.url), 'utf8'),
  ) as { qs: { id: string; q: string; e?: string }[] };
  for (const question of source.qs) {
    for (const value of [question.q, question.e]) {
      if (!value || value.length < 40) continue;
      const escaped = JSON.stringify(value).slice(1, -1);
      assert.ok(
        !scripts.some((script) => script.includes(value) || script.includes(escaped)),
        'Plaintext question content leaked: ' + cert + '/' + question.id,
      );
    }
  }
  for (const mode of ['learn', 'exam']) {
    const directory = join(output, cert, mode);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'index.html'), html);
  }
  console.log('Bundled question bank: ' + bankChunks[0]);
}
writeFileSync(join(output, '.nojekyll'), '');
writeFileSync(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('PASS: static SPA entry points, encrypted hashed question banks, no server output');
