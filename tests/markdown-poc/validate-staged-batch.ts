import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { parseMarkdownRecord } from './source-record.ts';
import { validateRecordCandidate } from './validate-candidate.ts';

const root = fileURLToPath(new URL('../../questions/', import.meta.url));
const stage = join(root, 'migration/markdown/ccao/batch-001');
let records = 0;
let ready = 0;
let fields = 0;
let accepted = 0;
let passed = false;

try {
  const manifest = JSON.parse(readFileSync(join(stage, 'manifest.json'), 'utf8'));
  const { certificate, sourceRevision, ids, review, format } = manifest;
  if (
    certificate !== 'ccao' ||
    format !== 'question-markdown-v1' ||
    review !== 'self-review' ||
    typeof sourceRevision !== 'string' ||
    !/^[0-9a-f]{40}$/.test(sourceRevision) ||
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 30 ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id))
  )
    throw new Error('Invalid migration manifest');
  const index = JSON.parse(readFileSync(join(root, 'data/ccao/index.json'), 'utf8'));
  if (!isDeepStrictEqual(ids, index.slice(0, ids.length)))
    throw new Error('Unexpected batch order');
  const expected = ['manifest.json', ...ids.map((id) => id + '.md')].sort();
  if (!isDeepStrictEqual(readdirSync(stage).sort(), expected))
    throw new Error('Unexpected staging files');

  for (const id of ids) {
    const path = 'data/ccao/' + id + '.json';
    const pinned = execFileSync('git', ['show', sourceRevision + ':' + path], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const current = readFileSync(join(root, path), 'utf8');
    if (pinned !== current) throw new Error('Original source changed');
    const result = validateRecordCandidate(
      JSON.parse(pinned),
      parseMarkdownRecord(readFileSync(join(stage, id + '.md'), 'utf8')),
    );
    records++;
    fields += result.fields;
    accepted += result.accepted;
    if (result.passed) ready++;
  }
  passed = records === ids.length && ready === records && accepted === fields;
} catch {
  // Never emit exceptions or private paths and content from the candidate.
}

console.log(
  'MARKDOWN_STAGED ' +
    (passed ? 'PASS' : 'BLOCKED') +
    ' records=' +
    records +
    ' ready=' +
    ready +
    ' fields=' +
    fields +
    ' accepted=' +
    accepted,
);
if (!passed) process.exitCode = 1;
