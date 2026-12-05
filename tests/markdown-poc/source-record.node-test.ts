import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseMarkdownRecord } from './source-record.ts';
import { validateRecordCandidate } from './validate-candidate.ts';

const fixture = [
  '---',
  'format: question-markdown-v1',
  'id: "sample"',
  'domain: "d1"',
  'choiceIds: ["B", "A"]',
  'correctChoiceIds: ["B"]',
  'qualityFlags: []',
  'tips: {"ja":{"text":"確認する。"}}',
  '---',
  '',
  '# vi',
  '',
  '## Question',
  '',
  'Đọc **từng** nhãn.',
  '',
  '## B',
  '',
  'Kiểm tra.',
  '',
  '## A',
  '',
  'Bỏ qua.',
  '',
  '## Explanation',
  '',
  '---',
  '',
  '# en',
  '',
  '## Explanation',
  '',
  'Choose [[choice:B]].',
  '',
  '---',
  '',
  '# ja',
  '',
].join('\n');

test('parse sparse locale coverage, optional tips, empty explanations and stable ordering', () => {
  const parsed = parseMarkdownRecord(fixture);
  const original = {
    id: 'sample',
    domain: 'd1',
    choiceIds: ['B', 'A'],
    correctChoiceIds: ['B'],
    qualityFlags: [],
    questions: {
      vi: {
        stem: '<p>Đọc <strong>từng</strong> nhãn.</p>',
        choices: { B: '<p>Kiểm tra.</p>', A: '<p>Bỏ qua.</p>' },
      },
    },
    explanations: {
      vi: { html: '' },
      en: { html: '<p>Choose [[choice:B]].</p>' },
      ja: { tip: { text: '確認する。' } },
    },
  };
  assert.deepEqual(validateRecordCandidate(original, parsed), {
    passed: true,
    fields: 5,
    accepted: 5,
  });
  assert.deepEqual(Object.keys(parsed.questions), ['vi']);
  assert.equal(parsed.explanations.vi.markdown, '');
  assert.equal(parsed.explanations.ja.markdown, undefined);
  assert.deepEqual(parsed, parseMarkdownRecord(fixture.replaceAll('\n', '\r\n')));
});

test('locale delimiter and structural headings inside fenced code stay literal', () => {
  const code = ['```text', '  first', '---', '# en', '## B', '```'].join('\n');
  const parsed = parseMarkdownRecord(fixture.replace('Đọc **từng** nhãn.', code));
  assert.equal(parsed.questions.vi.stem, code);
});

test('reject malformed metadata, missing fields and ambiguous locale boundaries', () => {
  for (const bad of [
    fixture.replace('id: "sample"', 'id: "sample"\nid: "other"'),
    fixture.replace('domain: "d1"', 'domain: "d1"\nextra: true'),
    fixture.replace('correctChoiceIds: ["B"]', 'correctChoiceIds: ["Z"]'),
    fixture.replace('choiceIds: ["B", "A"]', 'choiceIds: ["A", "B"]'),
    fixture.replace('## B\n\nKiểm tra.', '## B'),
    fixture.replace('## A', '## B'),
    fixture.replace('# en', '# vi'),
    fixture.replace('\n---\n\n# en', '\n\n# en'),
    fixture.replace('# ja', '# fr'),
    fixture + '\n---\n',
  ])
    assert.throws(() => parseMarkdownRecord(bad));
});
