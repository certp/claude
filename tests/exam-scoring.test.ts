import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'vite-plus/test';

import { certById } from '../src/catalog/certificates.ts';
import { BLUEPRINTS } from '../src/catalog/certificates.ts';
import { createQuestionBank } from '../src/catalog/question-bank.ts';
import { gradeQuestions, memoryQuestionSource } from '../src/catalog/question-reader';
import { validTopic, topicIds, topicOptions } from '../src/catalog/selectors.ts';
import { KEY } from '../src/core/storage.ts';
import { ExamResultContent } from '../src/exam/ExamResult.tsx';
import { examSelection } from '../src/exam/sampling.ts';
import {
  scoreExam as reportForGrades,
  weakestDomains,
  displayScorePercent,
  passMark,
} from '../src/exam/scoring.ts';

async function scoreExam(bank, ids, answers) {
  const grades = await gradeQuestions(
    memoryQuestionSource(bank.qs),
    Object.fromEntries(ids.map((id) => [id, answers[id] || []])),
  );

  return reportForGrades(bank, ids, answers, grades);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const banks = Object.fromEntries(
  Object.keys(BLUEPRINTS).map((cert) => [
    cert,
    JSON.parse(readFileSync(join(root, 'data', cert + '.json'), 'utf8')).qs,
  ]),
);
// Regression: an old persisted `review` filter must migrate to all domains now
// that all 193 Associate questions have been assigned a primary domain.
const DATA = Object.fromEntries(
  Object.entries(banks).map(([cert, qs]) => [cert, createQuestionBank(cert, qs)]),
);

test('stale review filters migrate and preserve Associate eligibility', () => {
  assert.equal(
    validTopic(DATA.ccao, 'review'),
    '',
    'Old review filter should migrate to all domains',
  );
  assert.equal(validTopic(DATA.ccao, 'd4'), 'd4', 'Valid domain filter must remain intact');
  assert.equal(validTopic(DATA.ccao, 'missing'), '', 'Invalid topic must reset');
  assert.equal(
    topicIds(DATA.ccao).length,
    193,
    'Learning mode must retain all Associate questions',
  );
  assert.equal(
    examSelection(DATA.ccao).total,
    193,
    'Exam mode must include every Associate question',
  );
  assert.equal(
    examSelection(DATA.ccao, undefined, 'review').total,
    193,
    'Legacy exam review scope must migrate to all domains',
  );
  assert.ok(
    !topicOptions(DATA.ccao).some((option) => option.value === 'review'),
    'Learning UI must not offer an empty review filter',
  );
});

for (const [cert, questions] of Object.entries(banks)) {
  test(`${cert}: exact answer sets, domain reports and pass threshold`, async () => {
    const valid = questions.filter((q) => q.topic !== 'review');
    const multi = valid.find((q) => q.a.length > 1);
    const single = valid.find((q) => q.a.length === 1 && q.id !== multi?.id);
    const skipped = valid.find((q) => q.id !== multi?.id && q.id !== single?.id);
    assert.ok(multi && single && skipped, cert + ': need multi, single and skipped examples');

    const ids = [multi.id, single.id, skipped.id];
    const answers = { [multi.id]: multi.a.slice(0, -1), [single.id]: [...single.a] };
    const snapshot = JSON.stringify(answers);
    const report = await scoreExam(DATA[cert], ids, answers);
    assert.equal(JSON.stringify(answers), snapshot, 'Scoring must not mutate submitted answers');
    assert.equal(report.total, 3);
    assert.equal(report.correct, 1, cert + ': multi-choice partial response incorrectly credited');
    assert.equal(report.incorrect, 2);
    assert.equal(report.unanswered, 1);
    assert.equal(report.accuracy, 100 / 3);
    assert.equal(report.targetReached, false);
    assert.equal(report.domains.length, BLUEPRINTS[cert].domains.length);
    assert.equal(
      report.domains.reduce((sum, d) => sum + d.total, 0),
      3,
    );
    assert.equal(
      report.domains.reduce((sum, d) => sum + d.correct, 0),
      1,
    );
    assert.equal(
      report.domains.reduce((sum, d) => sum + d.unanswered, 0),
      1,
    );
    assert.ok(
      report.domains.filter((d) => d.total === 0).every((d) => d.accuracy === null),
      cert + ': untested domain must have null accuracy, not a fabricated zero',
    );

    const full = await scoreExam(DATA[cert], ids, {
      [multi.id]: [...multi.a].reverse(),
      [single.id]: [...single.a],
      [skipped.id]: [...skipped.a],
    });
    assert.equal(
      full.correct,
      3,
      cert + ': exact multi-answer set in reverse order must earn credit',
    );
    assert.equal(full.accuracy, 100);
    assert.equal(full.targetReached, true);
    assert.deepEqual(weakestDomains(full), [], cert + ': no weak domains at 100%');

    const weak = weakestDomains(report);
    assert.ok(weak.length > 0, cert + ': should identify missed domains');
    assert.ok(weak.length <= 3);
    assert.ok(weak.every((d) => d.total > 0 && d.accuracy < 80));
    assert.ok(
      weak.every((d, i) => i === 0 || weak[i - 1].accuracy <= d.accuracy),
      'Weak domains must be ordered by ascending accuracy',
    );

    const zero = await scoreExam(DATA[cert], [], {});
    assert.equal(zero.total, 0);
    assert.equal(zero.accuracy, 0);
    assert.equal(zero.targetReached, false);
    assert.deepEqual(weakestDomains(zero), []);

    // Persisted exams from an earlier release can contain questions marked review.
    const outOfScope = questions.find((q) => q.topic === 'review');
    if (outOfScope) {
      const oldResult = await scoreExam(DATA[cert], [outOfScope.id], {
        [outOfScope.id]: outOfScope.a,
      });
      assert.equal(oldResult.correct, 1);
      assert.equal(oldResult.unclassified, 1);
      assert.equal(
        oldResult.domains.reduce((sum, d) => sum + d.total, 0),
        0,
      );
    }

    const thresholdQs = valid.slice(0, 5);
    const passingAnswers = Object.fromEntries(thresholdQs.slice(0, 4).map((q) => [q.id, q.a]));
    const failingAnswers = Object.fromEntries(thresholdQs.slice(0, 3).map((q) => [q.id, q.a]));
    assert.equal(passMark(5), 4);
    assert.equal(
      (
        await scoreExam(
          DATA[cert],
          thresholdQs.map((q) => q.id),
          passingAnswers,
        )
      ).targetReached,
      true,
    );
    assert.equal(
      (
        await scoreExam(
          DATA[cert],
          thresholdQs.map((q) => q.id),
          failingAnswers,
        )
      ).targetReached,
      false,
    );
  });
}

test('score UI terminology, formatting and storage compatibility', () => {
  assert.equal(displayScorePercent(80), '80');
  assert.equal(displayScorePercent(100 / 3), '33.3');
  assert.equal(displayScorePercent(0), '0');
  const cert = certById('ccaf'),
    question = banks.ccaf[0];
  const session = {
    phase: 'result',
    ids: [question.id],
    ans: {},
    idx: 0,
    start: 1700000000000,
    end: 1700000001000,
  };
  const html = renderToStaticMarkup(
    React.createElement(ExamResultContent, {
      cert,
      bank: DATA.ccaf,
      session,
      grades: { [question.id]: false },
    }),
  );
  assert.match(html, /Kết quả theo từng domain/);
  assert.match(html, /Ưu tiên ôn thêm/);
  assert.match(html, /Chưa đạt mục tiêu luyện tập/);
  assert.match(html, /không phải chuẩn đạt kỳ thi Claude/);
  assert.match(html, /role="progressbar"/);
  const passed = renderToStaticMarkup(
    React.createElement(ExamResultContent, {
      cert,
      bank: DATA.ccaf,
      grades: { [question.id]: true },
      session: { ...session, ans: { [question.id]: question.a } },
    }),
  );
  assert.match(passed, /Đạt mục tiêu luyện tập/);
  assert.doesNotMatch(html, /\b(?:Passed|Failed)\b/);
  assert.equal(KEY('ccaf', 'learn'), 'ccprac.v1.ccaf.learn');
});
