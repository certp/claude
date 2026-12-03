import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';

import { isReleaseVersion } from '../src/core/semver.ts';
import { compileQuestionBanks } from './compile-question-banks.ts';
import { deriveBuildMaterial } from './private/build-material.ts';
import { questionSource } from './question-source.ts';

const version = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim();
if (!isReleaseVersion(version)) throw new Error('Invalid release VERSION: ' + version);

// One ephemeral seed is shared by the client, worker and post-build verifier.
// Never print it or write it into the distribution.
const env = {
  ...process.env,
  QUESTION_BUILD_SEED: randomBytes(32).toString('hex'),
  VITE_APP_BUILD_ID: version + '+' + randomUUID(),
};
questionSource();
rmSync(new URL('../dist/', import.meta.url), { recursive: true, force: true });
compileQuestionBanks(deriveBuildMaterial(env.QUESTION_BUILD_SEED).masks);
const build = spawnSync('vp', ['build'], {
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (build.status !== 0) process.exit(build.status ?? 1);
const verify = spawnSync(process.execPath, ['scripts/prepare-static.ts'], {
  env,
  stdio: 'inherit',
});
process.exitCode = verify.status ?? 1;
