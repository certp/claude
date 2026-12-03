import assert from 'node:assert/strict';

import { isReleaseVersion } from '../src/core/semver.ts';

export type Bump = 'patch' | 'minor' | 'major';

const types = 'build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test';
const headerPattern = new RegExp('^(' + types + ')(?:\\([^()\\r\\n]+\\))?(!)?: (\\S[^\\r\\n]*)
const rank: Record<Bump, number> = { patch: 0, minor: 1, major: 2 };

// Only the fragments pending when this policy was introduced are grandfathered.
const legacy: Record<string, Bump> = {
  'changelog/canvas-text-selection.md': 'minor',
  'changelog/question-sync-127fdbf34295a60a1e4aafa6a846278ecd55a8ca.md': 'patch',
  'changelog/release-policy.md': 'patch',
  'changelog/responsive-reading-workspace.md': 'minor',
  'changelog/supersede-stale-deployment-approvals.md': 'patch',
  'changelog/synthetic-question-bank.md': 'minor',
};

export function bumpFromTitle(title: string): Bump {
  const match = headerPattern.exec(title);
  assert.ok(match, 'Use a Conventional Commit title, with ! for breaking changes');

  return match[2] ? 'major' : match[1] === 'feat' ? 'minor' : 'patch';
}

export function fragmentBump(path: string, allowLegacy = false): Bump {
  const match = /^changelog\/(patch|minor|major)-[a-z0-9][a-z0-9-]*\.md$/.exec(path);
  if (match) return match[1] as Bump;
  if (allowLegacy && Object.hasOwn(legacy, path)) return legacy[path];
  throw new Error('Use changelog/<patch|minor|major>-<name>.md: ' + path);
}

export function nextReleaseVersion(previous: string, pending: string[]) {
  assert.ok(isReleaseVersion(previous), 'Invalid stable VERSION');
  assert.ok(pending.length > 0, 'A release requires pending changelog entries');
  let bump: Bump = 'patch';
  for (const path of pending) {
    const candidate = fragmentBump(path, true);
    if (rank[candidate] > rank[bump]) bump = candidate;
  }
  const [major, minor, patch] = previous.split('.').map(BigInt);
  if (bump === 'major') return [major + 1n, 0n, 0n].join('.');
  if (bump === 'minor') return [major, minor + 1n, 0n].join('.');

  return [major, minor, patch + 1n].join('.');
}
);
const rank: Record<Bump, number> = { patch: 0, minor: 1, major: 2 };

// Only the fragments pending when this policy was introduced are grandfathered.
const legacy: Record<string, Bump> = {
  'changelog/canvas-text-selection.md': 'minor',
  'changelog/question-sync-127fdbf34295a60a1e4aafa6a846278ecd55a8ca.md': 'patch',
  'changelog/release-policy.md': 'patch',
  'changelog/responsive-reading-workspace.md': 'minor',
  'changelog/supersede-stale-deployment-approvals.md': 'patch',
  'changelog/synthetic-question-bank.md': 'minor',
};

export function bumpFromTitle(title: string): Bump {
  const match = headerPattern.exec(title);
  assert.ok(match, 'Use a Conventional Commit title, with ! for breaking changes');

  return match[2] ? 'major' : match[1] === 'feat' ? 'minor' : 'patch';
}

export function fragmentBump(path: string, allowLegacy = false): Bump {
  const match = /^changelog\/(patch|minor|major)-[a-z0-9][a-z0-9-]*\.md$/.exec(path);
  if (match) return match[1] as Bump;
  if (allowLegacy && Object.hasOwn(legacy, path)) return legacy[path];
  throw new Error('Use changelog/<patch|minor|major>-<name>.md: ' + path);
}

export function nextReleaseVersion(previous: string, pending: string[]) {
  assert.ok(isReleaseVersion(previous), 'Invalid stable VERSION');
  assert.ok(pending.length > 0, 'A release requires pending changelog entries');
  let bump: Bump = 'patch';
  for (const path of pending) {
    const candidate = fragmentBump(path, true);
    if (rank[candidate] > rank[bump]) bump = candidate;
  }
  const [major, minor, patch] = previous.split('.').map(BigInt);
  if (bump === 'major') return [major + 1n, 0n, 0n].join('.');
  if (bump === 'minor') return [major, minor + 1n, 0n].join('.');

  return [major, minor, patch + 1n].join('.');
}
