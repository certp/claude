import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { BLUEPRINTS } from '../src/catalog/certificates.ts';
import { QUESTION_COUNTS } from '../src/catalog/question-counts.ts';
import type { CertId } from '../src/catalog/types.ts';
import { PROJECT_ROOT, SYNTHETIC_MARKER, SYNTHETIC_PREFIX } from './question-source.ts';

export const SYNTHETIC_SEED = 109;

export function syntheticQuestion(cert: CertId, index: number, seed = SYNTHETIC_SEED) {
  const id = SYNTHETIC_PREFIX + cert + '-' + String(index + 1).padStart(4, '0');
  const domains = BLUEPRINTS[cert].domains;
  const domain = domains[index % domains.length].id;
  const value = (Math.imul(index + 1, 2654435761) ^ seed) >>> 0;
  const choiceIds = ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, index === 0 ? 4 : 3 + (value % 4));
  const correctChoiceIds = [choiceIds[value % choiceIds.length]];
  if (index % 5 === 4) correctChoiceIds.push(choiceIds[(value + 1) % choiceIds.length]);
  const long = index % 11 === 3;
  const rich = index % 7 === 2;
  const labels = correctChoiceIds.join(', ');
  const en = 'Synthetic fixture ' + id + ': select the test labels ' + labels + '.';
  const vi = 'Câu hỏi giả ' + id + ': chọn các nhãn thử ' + labels + '.';
  const english = long ? en + ' The robot checks a different colored tile.'.repeat(18) : en;
  const vietnamese = long ? vi + ' Rô-bốt kiểm tra một ô màu khác nhau.'.repeat(18) : vi;
  const marker =
    correctChoiceIds.length === 1
      ? '[[choice:' + correctChoiceIds[0] + ']]'
      : '[[choices:' + correctChoiceIds.join(',') + ']]';

  const choices = (locale: 'en' | 'vi') =>
    Object.fromEntries(
      choiceIds.map((key) => [
        key,
        (locale === 'en' ? 'Test label ' : 'Nhãn thử ') +
          key +
          (long ? (' — ' + id + ' Unicode: café, Việt, 日本語.').repeat(5) : ''),
      ]),
    );

  return {
    id,
    domain,
    choiceIds,
    correctChoiceIds,
    questions: {
      en: {
        stem: rich
          ? '<p>' +
            english +
            '</p><ul><li>Blue</li><li>Red</li></ul><pre><code>count &lt; 4</code></pre>'
          : english,
        choices: choices('en'),
      },
      vi: { stem: vietnamese, choices: choices('vi') },
    },
    explanations: {
      en: {
        html: '<p>The fixture expects ' + marker + ' for ' + id + '.</p>',
        tip: { text: 'Synthetic hint: compare the fictional labels.' },
      },
      ...(index % 17 === 16
        ? {}
        : { vi: { html: '<p>Đáp án giả mong đợi ' + marker + ' cho ' + id + '.</p>' } }),
    },
  };
}

export function generateSyntheticBank(root = PROJECT_ROOT, seed = SYNTHETIC_SEED) {
  for (const path of ['questions/.git', 'questions/data', 'data', 'dist', 'public/banks']) {
    assert.ok(!existsSync(join(root, path)), 'Synthetic generation requires a clean workspace');
  }
  assert.ok(!existsSync(join(root, SYNTHETIC_MARKER)), 'Synthetic bank already exists');
  for (const [cert, count] of Object.entries(QUESTION_COUNTS)) {
    const directory = join(root, 'questions', 'data', cert);
    mkdirSync(directory, { recursive: true });
    const records = Array.from({ length: count }, (_, index) =>
      syntheticQuestion(cert as CertId, index, seed),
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
