import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const name = process.platform === 'win32' ? 'ci-tools.exe' : 'ci-tools';

export const nativeToolPath = fileURLToPath(
  new URL('../tools/ci/target/release/' + name, import.meta.url),
);

export function runNative(...args: string[]) {
  execFileSync(nativeToolPath, args, { stdio: 'pipe' });
}
