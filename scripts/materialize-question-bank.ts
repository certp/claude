import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const files = [
  'data/ccaf.json',
  'data/ccao.json',
  'data/ccap.json',
  'data/ccdf.json',
  'src/catalog/private/codec.ts',
  'scripts/private/protection.ts',
  'scripts/private/build-material.ts',
];

const inputs = files.map((file) => {
  const source = file.startsWith('data/') ? file : 'engine/' + file;

  return {
    source: fileURLToPath(new URL('../questions/' + source, import.meta.url)),
    target: fileURLToPath(new URL('../' + file, import.meta.url)),
  };
});

if (inputs.some(({ source }) => !existsSync(source))) {
  throw new Error('Missing private question bank. Run git submodule update --init --checkout.');
}

for (const { source, target } of inputs) {
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}
