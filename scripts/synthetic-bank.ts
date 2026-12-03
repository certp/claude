import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { REAL_QUESTION_COUNTS } from '../src/catalog/question-counts.ts';
import type { CertId } from '../src/catalog/types.ts';
import { PROJECT_ROOT, questionSource, SYNTHETIC_MARKER } from './question-source.ts';
import { syntheticQuestion } from './synthetic-records.ts';

export { syntheticQuestion } from './synthetic-records.ts';

export function generateSyntheticBank(root = PROJECT_ROOT) {
  if (existsSync(join(root, SYNTHETIC_MARKER))) {
    questionSource(root, 'synthetic');
    return;
  }
  for (const path of ['questions/.git', 'questions/data', 'data', 'dist', 'public/banks']) {
    assert.ok(!existsSync(join(root, path)), 'Synthetic generation requires a clean workspace');
  }
  for (const [cert, count] of Object.entries(REAL_QUESTION_COUNTS)) {
    const directory = join(root, 'questions', 'data', cert);
    mkdirSync(directory, { recursive: true });
    const records = Array.from({ length: count }, (_, index) =>
      syntheticQuestion(cert as CertId, index),
    );
    writeFileSync(
      join(directory, 'index.json'),
      JSON.stringify(records.map(({ id }) => id)) + '\n',
    );
    for (const record of records)
      writeFileSync(join(directory, record.id + '.json'), JSON.stringify(record) + '\n');
  }
  writeFileSync(join(root, SYNTHETIC_MARKER), 'synthetic-v1\n', { flag: 'wx' });
}
