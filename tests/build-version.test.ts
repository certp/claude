import assert from 'node:assert/strict';

import { test, vi } from 'vite-plus/test';

import { buildReloadUrl, fetchLatestBuild, isBuildVersion } from '../src/core/build-version';

const version = '0.2.0+12345678-1234-4234-8234-123456789abc';
const url = new URL('https://example.com/claude/version.txt');

test('reads an uncached deployment identifier from the application base', async () => {
  const fetchMock = vi.fn(async () => new Response(version + '\n'));
  vi.stubGlobal('fetch', fetchMock);
  const { signal } = new AbortController();

  assert.equal(await fetchLatestBuild(url, signal), version);
  assert.equal(fetchMock.mock.calls.length, 1);
});

test('ignores invalid responses, HTTP errors and network failures', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response('<html>Not ready</html>'))
    .mockResolvedValueOnce(new Response(version, { status: 404 }))
    .mockRejectedValueOnce(new Error('offline'));
  vi.stubGlobal('fetch', fetchMock);
  const { signal } = new AbortController();
  assert.equal(await fetchLatestBuild(url, signal), null);
  assert.equal(await fetchLatestBuild(url, signal), null);
  assert.equal(await fetchLatestBuild(url, signal), null);
});

test('reload URL preserves route, existing parameters and hash', () => {
  const next = new URL(buildReloadUrl('https://example.com/claude/ccaf/exam/?a=1#q', version));
  assert.equal(next.pathname, '/claude/ccaf/exam/');
  assert.equal(next.searchParams.get('a'), '1');
  assert.ok(next.searchParams.get('_build')?.startsWith(version + '-'));
  assert.equal(next.hash, '#q');
});

test('requires a stable release version and a valid build identifier', () => {
  assert.ok(isBuildVersion(version));
  assert.equal(isBuildVersion('0.2.0'), false);
  assert.equal(isBuildVersion('01.2.0+' + version.split('+')[1]), false);
  assert.equal(isBuildVersion(version + '+extra'), false);
});
