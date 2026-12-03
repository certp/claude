import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const name = process.platform === 'win32' ? 'ci-tools.exe' : 'ci-tools';
const binary = fileURLToPath(new URL('../tools/ci/target/release/' + name, import.meta.url));
const result = spawnSync(binary, process.argv.slice(2), { stdio: 'inherit' });
if (result.error) {
  console.error('Build the native CI tools with Cargo before running this command.');
}
process.exitCode = result.status ?? 1;
