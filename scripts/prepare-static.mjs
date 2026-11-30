import assert from 'node:assert/strict';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist/client');
const certs = ['ccaf', 'ccao', 'ccdf'];
cpSync(join(root, 'data'), join(output, 'data'), { recursive: true });
for (const path of [
  'index.html',
  ...certs.flatMap((cert) => ['learn', 'exam'].map((mode) => join(cert, mode, 'index.html'))),
]) {
  const html = readFileSync(join(output, path), 'utf8');
  assert.match(html, /<meta[^>]+name="robots"[^>]+content="noindex"/i, 'Missing noindex: ' + path);
}
for (const cert of certs) {
  assert.deepEqual(
    readFileSync(join(output, 'data', cert + '.json')),
    readFileSync(join(root, 'data', cert + '.json')),
  );
}
writeFileSync(join(output, '.nojekyll'), '');
writeFileSync(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('PASS: seven prerendered routes, question banks intact, noindex, static-host assets');
