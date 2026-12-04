import { spawnSync } from 'node:child_process';

import { nativeToolPath } from './native-ci-client.ts';

const result = spawnSync(nativeToolPath, process.argv.slice(2), { stdio: 'inherit' });
if (result.error) {
  console.error('Build the native CI tools with Cargo before running this command.');
}
process.exitCode = result.status ?? 1;
