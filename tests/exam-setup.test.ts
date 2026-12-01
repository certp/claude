import assert from 'node:assert/strict';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'vite-plus/test';

import { BLUEPRINTS, certById } from '../src/catalog/certificates';
import type { ExamIntroSession, QuestionBank } from '../src/catalog/types';
import { startExam } from '../src/exam/exam-actions';
import { ExamIntro } from '../src/exam/ExamIntro';

const questions = [...Array<string>(35).fill('d1'), ...Array<string>(4).fill('d2')].map(
  (topic, i) => ({
    id: String(i),
    topic,
    q: 'Question',
    m: 1,
    a: ['a'],
    o: [{ k: 'a', h: 'A' }],
  }),
);
const bank: QuestionBank = {
  cert: 'ccaf',
  qs: questions,
  byId: Object.fromEntries(questions.map((question) => [question.id, question])),
};

test('exam builder previews exactly the questions that starting an exam will allocate', () => {
  // Intentionally uneven availability to exercise capped domain allocation.
  for (const domains of [undefined, ['d2'], ['d1', 'd2'], []]) {
    for (const size of ['10', '20', '30', 'OFFICIAL', 'ALL']) {
      const session: ExamIntroSession = { phase: 'intro', domains, size };
      const html = renderToStaticMarkup(
        createElement(ExamIntro, {
          cert: certById('ccaf')!,
          bank,
          session,
          onDomainsChange: () => {},
          onSizeChange: () => {},
          onStart: () => {},
        }),
      );
      const run = startExam(bank, session);
      assert.match(html, /id="exam-setup-domains"/);
      assert.match(html, /<button\b(?=[^>]*\sdata-exam-domain="d3")(?=[^>]*\sdisabled="")[^>]*>/);
      assert.doesNotMatch(html, /type="checkbox"|<dialog|NaN|Infinity/);
      assert.equal(
        /<button\b(?=[^>]*\sid="btn-start")(?=[^>]*\sdisabled="")[^>]*>/.test(html),
        run === null,
      );
      assert.match(html, new RegExp('Bắt đầu thi · ' + (run?.ids.length ?? 0) + ' câu'));
      const selectedSize = html.match(
        /<button\b(?=[^>]*\sdata-exam-size="([^"]+)")(?=[^>]*\saria-pressed="true")[^>]*>/,
      );
      assert.equal(selectedSize?.[1], size);
      for (const domain of BLUEPRINTS.ccaf.domains) {
        const count = run?.ids.filter((id) => bank.byId[id].topic === domain.id).length ?? 0;
        const quota = new RegExp('data-domain-quota="' + domain.id + '"[^>]*>' + count + '</span>');
        assert.match(html, quota);
        assert.equal(html.includes('data-domain-segment="' + domain.id + '"'), count > 0);
      }
    }
  }
});
