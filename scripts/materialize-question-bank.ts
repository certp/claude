import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertSyntheticAggregates, questionSource } from './question-source.ts';

const assembler = fileURLToPath(
  new URL('../questions/scripts/assemble-banks.mjs', import.meta.url),
);
const output = fileURLToPath(new URL('../data/', import.meta.url));
const files = [
  'src/catalog/private/codec.ts',
  'scripts/private/protection.ts',
  'scripts/private/build-material.ts',
];

const inputs = files.map((file) => ({
  source: fileURLToPath(new URL('../questions/engine/' + file, import.meta.url)),
  target: fileURLToPath(new URL('../' + file, import.meta.url)),
}));

if (!existsSync(assembler) || inputs.some(({ source }) => !existsSync(source))) {
  throw new Error('Missing private question bank v2. Run git submodule update --init --checkout.');
}

const source = questionSource();

if (!process.argv.includes('--engine-only')) {
  execFileSync(process.execPath, [assembler, output], { stdio: 'inherit' });
  if (source === 'synthetic') assertSyntheticAggregates(undefined, true);
}

for (const { source, target } of inputs) {
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}
