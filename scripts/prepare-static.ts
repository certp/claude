import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist/client');
const certs = ['ccaf', 'ccao', 'ccdf'];
for (const path of [
  'index.html',
  ...certs.flatMap((cert) => ['learn', 'exam'].map((mode) => join(cert, mode, 'index.html'))),
]) {
  const html = readFileSync(join(output, path), 'utf8');
  assert.match(html, /<meta[^>]+name="robots"[^>]+content="noindex"/i, 'Missing noindex: ' + path);
}
assert.ok(!existsSync(join(output, 'data')), 'Raw question banks must not be published');
const chunks = readdirSync(join(output, 'assets'));
for (const cert of certs) {
  const bankChunks = chunks.filter((name) => new RegExp('^' + cert + '-[\\w-]+\\.js$').test(name));
  assert.equal(bankChunks.length, 1, 'Expected one hashed bank chunk for ' + cert);
  console.log('Bundled question bank: ' + bankChunks[0]);
}
writeFileSync(join(output, '.nojekyll'), '');
writeFileSync(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(
  'PASS: seven prerendered routes, hashed question bank chunks, noindex, static-host assets',
);
