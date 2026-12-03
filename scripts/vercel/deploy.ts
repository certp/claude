import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { assertQuestionBuild } from '../question-source.ts';
import { createClient } from './client.ts';

assertQuestionBuild('.vercel/output/static', 'preview');

const token = process.env.VERCEL_TOKEN;
const project = process.env.VERCEL_PROJECT_ID;
const org = process.env.VERCEL_ORG_ID;
const { PR, EXPECTED_HEAD, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
assert.ok(token && project && org && PR && EXPECTED_HEAD && GITHUB_OUTPUT && GITHUB_STEP_SUMMARY);
const client = createClient(token, project, org);
await client.validateProject();
const settings = await client.request(`/v9/projects/${project}`);
assert.ok(
  ['all', 'preview', 'prod_deployment_urls_and_all_previews', 'all_except_custom_domains'].includes(
    settings?.ssoProtection?.deploymentType,
  ),
  'Vercel Authentication must protect previews',
);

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
try {
  const realPack = readdirSync('.vercel/output/static/banks').find((name) =>
    name.startsWith('ccaf-'),
  );
  assert.ok(realPack, 'Expected real encrypted preview pack');
  for (const path of ['/', '/banks/' + realPack]) {
    const response = await fetch(url + path, {
      redirect: 'manual',
      signal: AbortSignal.timeout(30_000),
    });
    const location = response.headers.get('location');
    const authRedirect =
      response.status >= 300 &&
      response.status < 400 &&
      location &&
      new URL(location, url).hostname === 'vercel.com';
    await response.body?.cancel();
    assert.ok(
      response.status === 401 || response.status === 403 || authRedirect,
      'Preview access protection could not be verified',
    );
  }
} catch {
  cli(['remove', url, '--yes']);
  throw new Error('Preview failed anonymous access protection check');
}
if (!currentPr()) {
  cli(['remove', url, '--yes']);
  process.exit(0);
}
appendFileSync(GITHUB_OUTPUT, `url=${url}\n`);
appendFileSync(GITHUB_STEP_SUMMARY, `### PR preview\n\n[Open preview](${url})\n`);
