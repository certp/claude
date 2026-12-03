import { readFileSync } from 'node:fs';

import { initializeSurfaceParser } from '../../src/catalog/surface-parser.ts';

initializeSurfaceParser(
  new WebAssembly.Module(
    readFileSync(
      new URL(
        '../../tools/ci/target/wasm32-unknown-unknown/release/surface_parser.wasm',
        import.meta.url,
      ),
    ),
  ),
);
