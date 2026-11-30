import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
for (const cert of Object.keys(QUESTION_COUNTS)) {
  const bankChunks = chunks.filter((name) => new RegExp('^' + cert + '-[\\w-]+\\.js$').test(name));
  assert.equal(bankChunks.length, 1, 'Expected one hashed bank chunk for ' + cert);
  for (const mode of ['learn', 'exam']) {
    const directory = join(output, cert, mode);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'index.html'), html);
  }
  console.log('Bundled question bank: ' + bankChunks[0]);
}
writeFileSync(join(output, '.nojekyll'), '');
writeFileSync(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('PASS: seven static SPA entry points, hashed question banks, no server output');
