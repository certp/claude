import assert from 'node:assert/strict';

import { assertDeployable } from './question-source.ts';

const directory = process.argv[2];
assert.ok(directory, 'Deployment output directory is required');
assertDeployable(directory);
