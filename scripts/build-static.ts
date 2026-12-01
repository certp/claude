import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

// One ephemeral seed is shared by the client, worker and post-build verifier.
// Never print it or write it into the distribution.
const env = { ...process.env, QUESTION_BUILD_SEED: randomBytes(32).toString('hex') };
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
