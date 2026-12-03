import assert from 'node:assert/strict';

import { createClient, eligible } from './client.ts';

const { VERCEL_TOKEN, VERCEL_PROJECT_ID, VERCEL_ORG_ID, GH_TOKEN, GITHUB_REPOSITORY } =
  process.env;
assert.ok(VERCEL_TOKEN && VERCEL_PROJECT_ID && VERCEL_ORG_ID && GH_TOKEN && GITHUB_REPOSITORY);
const client = createClient(VERCEL_TOKEN, VERCEL_PROJECT_ID, VERCEL_ORG_ID);
const keep = process.env.KEEP_URL?.replace(/^https:\/\//, '') ?? '';
const selectedPr = keep ? process.env.PR : undefined;
if (keep) assert.ok(selectedPr && process.env.EXPECTED_HEAD);

async function allowed(pr: string) {
  const response = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/pulls/${pr}`, {
    headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`GitHub PR lookup: ${response.status}`);
  const pull = await response.json();
  if (!keep) return pull.state === 'closed';

  return pull.state === 'open' && pull.head.sha === process.env.EXPECTED_HEAD;
}

for (const deployment of await client.list()) {
  const pr = deployment.meta?.previewPr;
  if (!pr || !/^[1-9][0-9]*$/.test(pr) || (selectedPr && pr !== selectedPr)) continue;
  if (!eligible(deployment, pr, keep) || !(await allowed(pr))) continue;
  assert.match(deployment.uid, /^dpl_[a-zA-Z0-9]+$/);
  const path = `/v13/deployments/${deployment.uid}`;
  const current = await client.request(path);
  if (current.projectId !== VERCEL_PROJECT_ID || !eligible(current, pr, keep)) continue;
  if (!(await allowed(pr))) continue;
  await client.request(path, 'DELETE');
  console.log(`Removed ${deployment.uid} (PR #${pr})`);
}
