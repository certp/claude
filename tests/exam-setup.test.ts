import assert from 'node:assert/strict';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'vite-plus/test';

import { certById } from '../src/catalog/certificates';
import type { QuestionBank } from '../src/catalog/types';
import { ExamIntro } from '../src/exam/ExamIntro';

const questions = ['d1', 'd1', 'd2'].map((topic, i) => ({
  id: String(i),
  topic,
  q: 'Question',
  m: 1,
  a: ['a'],
  o: [{ k: 'a', h: 'A' }],
}));
const bank: QuestionBank = {
  cert: 'ccaf',
  qs: questions,
  byId: Object.fromEntries(questions.map((question) => [question.id, question])),
};

test('exam setup summarizes scope and handles an explicitly empty domain selection', () => {
  for (const domains of [undefined, ['d2'], []]) {
    const html = renderToStaticMarkup(
      createElement(ExamIntro, {
        cert: certById('ccaf')!,
        bank,
        session: { phase: 'intro', domains },
        onDomainsChange: () => {},
        onSizeChange: () => {},
        onStart: () => {},
      }),
    );
    assert.match(html, /id="exam-domain-picker"/);
    assert.match(html, /data-exam-domain="d1"/);
    assert.match(html, /data-exam-domain="d3"[^>]*disabled=""/);
    assert.doesNotMatch(html, /type="checkbox"/);
    assert.equal(/id="btn-start"[^>]*disabled=""/.test(html), domains?.length === 0);
    if (!domains) assert.match(html, /Tất cả domain/);
    else if (domains.length) assert.match(html, /D2<span[^>]*> · 1 câu/);
    else assert.match(html, /Chưa chọn domain/);
  }
});
