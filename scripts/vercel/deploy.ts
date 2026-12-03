import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { assertQuestionBuild } from '../question-source.ts';
import { createClient } from './client.ts';

assertQuestionBuild('.vercel/output/static', 'synthetic');

const token = process.env.VERCEL_TOKEN;
const project = process.env.VERCEL_PROJECT_ID;
const org = process.env.VERCEL_ORG_ID;
const { PR, EXPECTED_HEAD, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
assert.ok(token && project && org && PR && EXPECTED_HEAD && GITHUB_OUTPUT && GITHUB_STEP_SUMMARY);
const client = createClient(token, project, org);
await client.validateProject();

function cli(args: string[], cwd = process.cwd()) {
  return execFileSync('npx', ['--yes', 'vercel@48.12.1', ...args, '--token', token!], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}

function currentPr() {
  return (
    execFileSync(
      'gh',
      [
        'api',
        `repos/${process.env.GITHUB_REPOSITORY}/pulls/${PR}`,
        '--jq',
        '.state + " " + .head.sha',
      ],
      { encoding: 'utf8' },
    ).trim() === `open ${EXPECTED_HEAD}`
  );
}

if (!currentPr()) process.exit(0);
writeFileSync('.vercel/project.json', JSON.stringify({ orgId: org, projectId: project }));
writeFileSync(
  '.vercel/output/config.json',
  JSON.stringify({
    version: 3,
    routes: [
      {
        src: '/(.*)',
        headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
        continue: true,
      },
      { handle: 'filesystem' },
      { src: '/([^/]+/[^/]+)/?', dest: '/$1/index.html' },
      { src: '/', dest: '/index.html' },
    ],
  }),
);
const query = new URLSearchParams({
  projectId: project,
  target: 'production',
  state: 'READY',
  limit: '1',
});
const production = await client.request(`/v6/deployments?${query}`);
assert.ok(Array.isArray(production.deployments));
if (!production.deployments.length) {
  const probe = mkdtempSync(join(tmpdir(), 'vercel-bootstrap-'));
  try {
    mkdirSync(join(probe, '.vercel/output/static'), { recursive: true });
    cpSync('.vercel/project.json', join(probe, '.vercel/project.json'));
    writeFileSync(join(probe, '.vercel/output/config.json'), '{"version":3}');
    writeFileSync(
      join(probe, '.vercel/output/static/index.html'),
      '<!doctype html><title>Preview project</title>Reserved for previews.',
    );
    cli(['deploy', '--prod', '--prebuilt', '--yes'], probe);
  } finally {
    rmSync(probe, { recursive: true, force: true });
  }
}
if (!currentPr()) process.exit(0);
const url = cli([
  'deploy',
  '--target=preview',
  '--prebuilt',
  '--yes',
  '--meta',
  `previewPr=${PR}`,
  '--meta',
  `previewHead=${EXPECTED_HEAD}`,
]);
assert.match(url, /^https:\/\/[a-zA-Z0-9-]+\.vercel\.app$/);
const deployment = await client.request(`/v13/deployments/${new URL(url).hostname}`);
if (!deployment || deployment.target === 'production' || deployment.readyState !== 'READY') {
  cli(['remove', url, '--yes']);
  throw new Error('Expected a ready preview deployment');
}
if (!currentPr()) {
  cli(['remove', url, '--yes']);
  process.exit(0);
}
appendFileSync(GITHUB_OUTPUT, `url=${url}\n`);
appendFileSync(GITHUB_STEP_SUMMARY, `### PR preview\n\n[Open preview](${url})\n`);
