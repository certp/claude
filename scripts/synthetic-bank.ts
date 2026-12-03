import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { PROJECT_ROOT } from './question-source.ts';

export { syntheticQuestion } from './synthetic-records.ts';

export function generateSyntheticBank(root = PROJECT_ROOT) {
  const name = process.platform === 'win32' ? 'ci-tools.exe' : 'ci-tools';
  const binary = fileURLToPath(new URL('../tools/ci/target/release/' + name, import.meta.url));
  execFileSync(binary, ['synthetic-generate', root], { stdio: 'pipe' });
}
