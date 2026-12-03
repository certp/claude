import assert from 'node:assert/strict';

import { assertQuestionBuild } from './question-source.ts';

const directory = process.argv[2];
assert.ok(directory, 'Deployment output directory is required');
const source = process.argv[3] ?? 'real';
assert.ok(
  source === 'real' || source === 'synthetic' || source === 'preview',
  'Unknown deployment source',
);
assertQuestionBuild(directory, source);
