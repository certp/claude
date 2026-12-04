import assert from 'node:assert/strict';

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'vite-plus/test';

import { formatQuestionStem, resolveChoiceReferences } from '#/catalog/question-format.ts';
import { displayedQuestion } from '#/core/question-session.ts';
import { same } from '#/core/utils.ts';
import { ExamReviewContent } from '#/exam/ExamReview.tsx';
import {
  examReviewStatus as statusForGrade,
  examReviewIds as idsForGrades,
  answerLetters,
} from '#/exam/review.ts';
import {
  QuestionCard,
  Feedback,
  AnswerTip,
  Explanation,
} from '#/practice/question/QuestionCard.tsx';

import { readAuditQuestions } from './source-bank.ts';

const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));

const questionHTML = (q, number, options) =>
  render(QuestionCard, { question: q, number, ...options });

const answerTipHTML = (q) => render(AnswerTip, { question: q });

const feedbackHTML = (q, selected) => render(Feedback, { question: q, selected });

const questions = [
  {
    id: 'multi',
    m: 2,
    q: 'Multiple answer',
    a: ['a', 'c'],
    o: [
      { k: 'a', h: 'Alpha' },
      { k: 'b', h: 'Beta' },
      { k: 'c', h: 'Gamma' },
    ],
    qualityFlags: ['content', 'answer'],
    e: 'Multi-answer explanation',
    tip: {
      kind: 'cue',
      text: 'Compare the context <before> choosing.',
      contrast: 'Do not use this for <other> cases.',
      cues: [
        { key: 'a', phrase: 'Alpha' },
        { key: 'c', phrase: 'Gamma' },
      ],
    },
  },
  {
    id: 'single',
    m: 1,
    q: 'Single answer',
    a: ['d'],
    o: [
      { k: 'd', h: 'Delta' },
      { k: 'e', h: 'Epsilon' },
    ],
  },
  {
    id: 'blank',
    m: 1,
    q: 'Unanswered',
    a: ['f'],
    o: [{ k: 'f', h: 'Foxtrot' }],
    qualityFlags: ['answer'],
    tip: { kind: 'caution', text: 'Uncertain source answer', cues: [] },
  },
];
const bank = {
  cert: 'mock',
  qs: questions,
  byId: Object.fromEntries(questions.map((q) => [q.id, q])),
};
const EXM = {
  ids: questions.map((q) => q.id),
  ans: { multi: ['a'], single: ['d'] },
  optionOrders: { multi: [2, 1, 0] },
};
const snapshot = JSON.stringify(EXM);

const grades = Object.fromEntries(questions.map((q) => [q.id, same(EXM.ans[q.id] || [], q.a)]));

const examReviewStatus = (q, selected) => statusForGrade(selected, same(selected, q.a));

const examReviewIds = (_bank, ids, answers, filter) =>
  idsForGrades(
    ids,
    answers,
    filter,
    Object.fromEntries(ids.map((id) => [id, same(answers[id] || [], bank.byId[id].a)])),
  );

const makeReview = (filter) => ({
  examReviewStatus,
  examReviewIds,
  answerLetters,
  examReviewHTML: (cert, n, correct, un, ids, activeId) => {
    const session = ids.length ? EXM : { ...EXM, ids: [] };
    const reviewedIds = filter ? idsForGrades(session.ids, session.ans, filter, grades) : [];
    const id = activeId && reviewedIds.includes(activeId) ? activeId : reviewedIds[0];

    return render(ExamReviewContent, {
      cert,
      grades,
      session,
      report: { total: n, correct, unanswered: un },
      filter,
      reviewedIds,
      id,
      question: id ? displayedQuestion(bank.byId[id], session) : null,
      memoryTagFor: () => null,
    });
  },
});

const review = makeReview('all');

const markup = review.examReviewHTML({ id: 'mock' }, 3, 1, 1, EXM.ids, 'multi');
const correct = makeReview('correct').examReviewHTML({ id: 'mock' }, 3, 1, 1, ['single'], 'single');
const blank = makeReview('unanswered').examReviewHTML({ id: 'mock' }, 3, 1, 1, ['blank'], 'blank');
const formatted = {
  ...questions[0],
  q: '<p>Context: <br class="stem-line">(1) first <br class="stem-line">(2) second. </p><p class="stem-paragraph">What next?</p>',
  v: {
    q: '<p>Context: <br class="stem-line">(1) một </p><p class="stem-paragraph">Tiếp theo?</p>',
    o: ['Alpha', 'Beta', 'Gamma'],
  },
};

test('review status, shuffled choices, feedback and read-only rendering', () => {
  assert.equal(
    review.examReviewStatus(questions[0], ['a']),
    'incorrect',
    'Partially correct multi-answer choices must still be incorrect',
  );
  assert.equal(
    review.examReviewStatus(questions[0], ['c', 'a']),
    'correct',
    'Exact multi-answer set is correct regardless of selection order',
  );
  assert.equal(review.examReviewStatus(questions[2], []), 'unanswered');
  assert.deepEqual(review.examReviewIds(bank, EXM.ids, EXM.ans, 'all'), EXM.ids);
  assert.deepEqual(review.examReviewIds(bank, EXM.ids, EXM.ans, 'correct'), ['single']);
  assert.deepEqual(review.examReviewIds(bank, EXM.ids, EXM.ans, 'incorrect'), ['multi']);
  assert.deepEqual(review.examReviewIds(bank, EXM.ids, EXM.ans, 'unanswered'), ['blank']);
  assert.deepEqual(review.examReviewIds(bank, EXM.ids, EXM.ans, 'missed'), ['multi', 'blank']);

  const shuffled = displayedQuestion(questions[0], EXM);
  assert.equal(
    review.answerLetters(shuffled, ['a']),
    'C',
    'Selected letter must follow the submitted option order',
  );
  assert.equal(
    review.answerLetters(shuffled, questions[0].a),
    'A, C',
    'Correct letters must follow the submitted option order',
  );
  assert.equal(review.answerLetters(shuffled, []), 'Không chọn');
  assert.equal(
    review.answerLetters(displayedQuestion(questions[0], {}), ['a']),
    'A',
    'Legacy saved exams without optionOrders must remain readable',
  );

  assert.match(markup, /data-status="incorrect"/);
  assert.match(markup, /Bạn chọn:<\/b> C/);
  assert.match(markup, /Đáp án đúng:<\/b> A, C/);
  assert.match(
    markup,
    /<button\b(?=[^>]*\sdata-opt="a")(?=[^>]*\sdisabled="")(?=[^>]*\saria-pressed="true")(?=[^>]*\sclass="[^"]*\bopt\b[^"]*\bright\b[^"]*")[^>]*>/,
    'A selected correct option must remain visibly selected',
  );
  assert.match(
    markup,
    /<button\b(?=[^>]*\sdata-opt="c")(?=[^>]*\sdisabled="")(?=[^>]*\saria-pressed="false")(?=[^>]*\sclass="[^"]*\bopt\b[^"]*\bright\b[^"]*")[^>]*>/,
    'An unselected correct option must not appear selected',
  );
  assert.match(markup, /class="choice-flag chosen[^"]*">Bạn đã chọn/);
  assert.match(markup, /class="choice-flag correct[^"]*">Đáp án đúng/);
  assert.match(markup, /Multi-answer explanation/);
  assert.match(markup, /Mẹo nhận diện đáp án/);
  assert.match(markup, /Compare the context &lt;before&gt; choosing\./);
  assert.match(markup, /Phân biệt với câu dễ nhầm:/);
  assert.match(markup, /Do not use this for &lt;other&gt; cases\./);
  assert.match(markup, /chỉ trong ngữ cảnh câu này/);
  assert.match(feedbackHTML(shuffled, ['a']), /Phân biệt với câu dễ nhầm:/);
  const ocrTip = answerTipHTML({
    tip: {
      kind: 'cue',
      text: 'Command example',
      cues: [{ key: 'a', phrase: '/ compact', label: '/compact' }],
    },
  });
  assert.match(ocrTip, /<code>\/compact<\/code>/);
  assert.doesNotMatch(ocrTip, /\/ compact/);
  assert.match(markup, /<code>Alpha<\/code>.*<code>Gamma<\/code>/);
  assert.match(feedbackHTML(shuffled, ['a']), /Mẹo nhận diện đáp án/);
  assert.match(feedbackHTML(shuffled, ['a', 'c']), /<code>Alpha<\/code>.*<code>Gamma<\/code>/);
  assert.equal(answerTipHTML(questions[1]), '', 'Legacy banks without tips must still work');
  assert.doesNotMatch(
    questionHTML(questions[0], 1, { mode: 'learn' }),
    /answer-tip|Mẹo nhận diện đáp án/,
    'Learning questions must hide tips until checking or revealing answers',
  );
  assert.match(markup, /Câu trước/);
  assert.match(markup, /Câu tiếp/);
  assert.match(markup, /data-review-filter="unanswered"/);
  assert.match(markup, /aria-pressed="true"/);

  assert.match(correct, /data-status="correct"/);
  assert.match(correct, /Bạn chọn:<\/b> A/);
  assert.doesNotMatch(correct, /answer-tip/, 'Questions without tips must not show an empty tip');
  assert.match(blank, /data-status="unanswered"/);
  assert.match(blank, /Bạn chọn:<\/b> Không chọn/);
  assert.match(
    blank,
    /<button\b(?=[^>]*\sdata-opt="[^"]+")(?=[^>]*\sdisabled="")(?=[^>]*\saria-pressed="false")[^>]*>/,
  );
  assert.match(blank, /Lưu ý khi làm câu này/);
  assert.match(blank, /Uncertain source answer/);
  assert.doesNotMatch(
    blank,
    /tip-keywords|Mẹo nhận diện đáp án|tip-contrast/,
    'Caution must not recommend a keyword',
  );
  const empty = review.examReviewHTML({ id: 'mock' }, 3, 1, 1, [], undefined);
  assert.match(empty, /Không có câu hỏi trong bộ lọc này/);
  assert.equal(makeReview(null).examReviewHTML({ id: 'mock' }, 3, 1, 1, [], undefined), '');
});

test('question quality warnings appear only in allowed modes', () => {
  // Warnings are visible before answering in learning and after submission in review.
  const qualityLearn = questionHTML(questions[0], 1, { mode: 'learn' });
  assert.match(
    qualityLearn,
    /class="qtext rich[^"]*"[^]*Nội dung có thể bị lỗi[^]*Đáp án có thể sai[^]*class="opts[^"]*"/,
  );
  assert.match(
    markup,
    /class="qtext rich[^"]*"[^]*Nội dung có thể bị lỗi[^]*Đáp án có thể sai[^]*class="opts[^"]*"/,
  );
  assert.match(blank, /class="quality-tag answer[^"]*"/);
  assert.doesNotMatch(blank, /class="quality-tag content[^"]*"/);
  assert.doesNotMatch(
    correct,
    /class="quality-tag/,
    'Untagged questions must not display empty warnings',
  );
  const contentOnly = { ...questions[0], qualityFlags: ['content'] };
  assert.match(questionHTML(contentOnly, 1, { mode: 'learn' }), /Nội dung có thể bị lỗi/);
  assert.doesNotMatch(questionHTML(contentOnly, 1, { mode: 'learn' }), /Đáp án có thể sai/);
  assert.doesNotMatch(questionHTML(questions[1], 1, { mode: 'learn' }), /class="quality-tag/);
});

test('localized rich question layout', () => {
  // Render the semantic reading layout without changing any source text.
  const makeRenderer = (language) => ({
    questionHTML: (q, number, options) =>
      render(QuestionCard, {
        question:
          language === 'vi'
            ? { ...q, q: q.v.q, o: q.o.map((choice, i) => ({ k: choice.k, h: q.v.o[i] })) }
            : q,
        number,
        ...options,
      }),
  });

  for (const mode of ['learn', 'exam', 'review']) {
    const rendered = questionHTML(formatted, 1, { mode });
    assert.match(rendered, /class="stem-items"/);
    assert.equal((rendered.match(/class="stem-item"/g) || []).length, 2);
    assert.match(rendered, /<p class="stem-ask">What next\?<\/p>/);
  }
  const viRenderer = makeRenderer('vi').questionHTML;
  assert.match(
    viRenderer(formatted, 1, { mode: 'learn' }),
    /class="stem-item-label">\(1\)<\/strong> một/,
  );
  assert.match(viRenderer(formatted, 1, { mode: 'learn' }), /<p class="stem-ask">Tiếp theo\?<\/p>/);
  const vietnamese = viRenderer(formatted, 1, { mode: 'learn' });
  assert.doesNotMatch(vietnamese, /What next\?/);
  const english = makeRenderer('en').questionHTML(formatted, 1, { mode: 'learn' });
  assert.doesNotMatch(english, /Tiếp theo\?/);
  assert.doesNotMatch(vietnamese, /btn-peek/);
  assert.doesNotMatch(english, /btn-peek/);
});

test.skipIf(process.env.QUESTION_BANK_SOURCE === 'synthetic')(
  'all original question stems preserve content and literal quotations',
  () => {
    const ccaf = readAuditQuestions('ccaf');
    const example = ccaf.find((q) => q.id === '297');

    const stripMarkup = (value) => value.replace(/<[^>]*>/g, '');

    // The only visible text changes allowed are redundant quote pairs wrapping
    // examples that now have their own visual block. Audit every EN/VI stem.
    const quoteExceptions = {
      219: [
        ['responds: "', 'responds: '],
        ['phản hồi: "', 'phản hồi: '],
        ['deadline?"', 'deadline?'],
      ],
      1477: [
        ['currently reads: "', 'currently reads: '],
        ['hiện có nội dung: "', 'hiện có nội dung: '],
        ['return a table."', 'return a table.'],
      ],
    };
    const affected = [];
    for (const cert of ['ccaf', 'ccao', 'ccdf']) {
      const bank = readAuditQuestions(cert);
      for (const q of bank) {
        for (const [lang, stem] of [
          ['en', q.q],
          ['vi', q.v.q],
        ]) {
          const original = stripMarkup(stem);
          let expected = original;
          if (cert === 'ccaf' && quoteExceptions[q.id]) {
            for (const [before, after] of quoteExceptions[q.id])
              expected = expected.replace(before, after);
            assert.equal(
              original.length - expected.length,
              2,
              'Expected exactly two outer quotes: ' + q.id + ' ' + lang,
            );
            affected.push(q.id + ' ' + lang);
          }
          assert.equal(
            stripMarkup(formatQuestionStem(stem)),
            expected,
            'Rendered text changed: ' + cert + ' ' + q.id + ' ' + lang,
          );
        }
      }
    }
    assert.deepEqual(affected.sort(), ['1477 en', '1477 vi', '219 en', '219 vi']);
    for (const stem of [
      ccaf.find((q) => q.id === '1477').q,
      ccaf.find((q) => q.id === '1477').v.q,
    ]) {
      const rendered = formatQuestionStem(stem);
      assert.match(rendered, /"research-assistant"/);
      assert.doesNotMatch(rendered, /: "\s*<\/p>|table\."\s*<\/div>/);
      assert.equal((rendered.match(/class="stem-item"/g) || []).length, 4);
    }
    const quotedReply = formatQuestionStem(ccaf.find((q) => q.id === '219').q);
    assert.match(quotedReply, /"Can you help me with the report\?"/);
    assert.match(quotedReply, /class="stem-items"><div class="stem-item">I'd be happy to help!/);
    for (const stem of [
      '<p>Example: "<br class="stem-line">Step 1: keep an unmatched opening quote.</p>',
      '<p>Example: <br class="stem-line">Step 1: use "literal text". <br class="stem-line">Step 2: finish.</p>',
      '<p>Example: “<br class="stem-line">Step 1: finish."</p>',
      '<p>Example: "<br class="stem-line">Step 1: use "literal". <br class="stem-line">Step 2: finish."</p>',
    ])
      assert.equal(
        stripMarkup(formatQuestionStem(stem)),
        stripMarkup(stem),
        'Preserve ambiguous or literal quotes',
      );
    const curly = '<p>Example: “<br class="stem-line">Step 1: finish.”</p>';
    assert.equal(stripMarkup(formatQuestionStem(curly)), 'Example: Step 1: finish.');
    for (const stem of [example.q, example.v.q]) {
      const rendered = formatQuestionStem(stem);
      assert.equal((rendered.match(/class="stem-item"/g) || []).length, 2);
      assert.equal((rendered.match(/stem-request-label/g) || []).length, 2);
      assert.match(rendered, /class="stem-ask"/);
    }
    const requirements = ccaf.find((q) => q.id === '1443');
    assert.equal(
      (formatQuestionStem(requirements.v.q).match(/class="stem-item"/g) || []).length,
      3,
    );
    assert.equal(formatQuestionStem('<p>What is next?</p>'), '<p>What is next?</p>');
  },
);

test('question styling and active exam do not leak answers', () => {
  // Verify the real JSX includes the required rich-text utility variants.
  const styledStem = questionHTML(formatted, 1, { mode: 'learn' });
  assert.match(styledStem, /class="qtext rich[^"]*font-bold/);
  assert.ok(styledStem.includes('[&amp;_.stem-ask]:font-bold'));
  assert.ok(styledStem.includes('[&amp;_.stem-item+.stem-item]:border-t'));
  assert.ok(styledStem.includes('[&amp;_.stem-request-label]:block'));
  assert.ok(styledStem.includes('[&amp;_.en]:border-t-0'));
  const preSubmit = questionHTML(questions[0], 1, { selected: ['a'], mode: 'exam' });
  assert.doesNotMatch(
    preSubmit,
    /quality-tag|Nội dung có thể bị lỗi|Đáp án có thể sai/,
    'Active exams must not expose editorial warnings',
  );
  assert.doesNotMatch(
    preSubmit,
    /Bạn đã chọn|Đáp án đúng|answer-tip|Mẹo nhận diện đáp án|Compare the context|Phân biệt với câu dễ nhầm|Do not use this/,
    'The exam must never reveal selected/correct review labels before submission',
  );
  assert.equal(JSON.stringify(EXM), snapshot, 'Review must not modify answers or option order');
});

test('memory tags appear during learning and review only', () => {
  const memoryTag = React.createElement(
    'span',
    { className: 'memory-tag' },
    'Hay sai · Sai 2 · Đúng 0',
  );
  assert.match(
    questionHTML(questions[0], 1, { mode: 'learn', memoryTag }),
    /Hay sai · Sai 2 · Đúng 0/,
  );
  assert.doesNotMatch(questionHTML(questions[0], 1, { mode: 'exam', memoryTag }), /memory-tag/);
  assert.match(
    questionHTML(questions[0], 1, { mode: 'review', memoryTag }),
    /Hay sai · Sai 2 · Đúng 0/,
  );
});

test('choice labels and bilingual explanations agree after shuffling and grading', () => {
  const question = {
    ...questions[0],
    id: 'synthetic-references',
    a: ['B'],
    m: 1,
    o: [
      { k: 'A', h: 'First choice' },
      { k: 'B', h: 'Second choice' },
      { k: 'C', h: 'Third choice' },
    ],
    e: '<p>Practice answer: [[choice:B]]</p><p>[[choice:A]] is wrong.</p>',
    v: {
      q: 'Translated question',
      o: ['First translation', 'Second translation', 'Third translation'],
      e: '<p>Đáp án tham khảo: [[choice:B]]</p><p>[[choice:A]] không đúng.</p>',
    },
  };
  const shuffled = displayedQuestion(question, { optionOrders: { [question.id]: [1, 2, 0] } });
  const active = questionHTML(shuffled, 1, { mode: 'exam' });
  const graded = questionHTML(shuffled, 1, {
    mode: 'review',
    showResult: true,
    selected: ['B'],
  });

  for (const html of [active, graded]) {
    assert.match(html, /class="mark[^"]*">A<\/span>[\s\S]*?Second choice/);
    assert.match(html, /class="mark[^"]*">C<\/span>[\s\S]*?First choice/);
    assert.doesNotMatch(html, /Ký hiệu đề gốc|Original choice/);
  }
  const feedback = feedbackHTML(shuffled, ['B']);
  assert.match(feedback, /Đáp án đúng: <b>A<\/b>/);
  assert.match(feedback, /Practice answer: A/);
  assert.match(feedback, /C is wrong/);
  const vi = render(Explanation, { question: { ...shuffled, e: question.v.e } });
  assert.match(vi, /Đáp án tham khảo: A/);
  assert.match(vi, /C không đúng/);
  assert.doesNotMatch(vi, /\[\[choices?:|Ký hiệu đề gốc/);
  assert.equal(question.e, '<p>Practice answer: [[choice:B]]</p><p>[[choice:A]] is wrong.</p>');
});

test('explicit references support groups and arbitrary stable keys without changing literal text', () => {
  const options = [{ k: 'C' }, { k: 'A' }, { k: 'option-2' }, { k: 'B' }];
  const source =
    '<p>A request calls tool B; <code>A–C</code>. [[choice:option-2]]; [[choices:B,C]].</p>';
  assert.equal(
    resolveChoiceReferences(source, options),
    '<p>A request calls tool B; <code>A–C</code>. C; A, D.</p>',
  );
  for (const invalid of [
    '[[choice:missing]]',
    '[[choice:A,B]]',
    '[[choices:A,A]]',
    '[[choices:A]]',
    '[[choice:A]',
  ]) {
    assert.equal(resolveChoiceReferences(invalid, options), null);
  }
  const invalid = render(Explanation, { question: { ...questions[0], e: '[[choice:missing]]' } });
  assert.match(invalid, /tham chiếu đáp án không hợp lệ/);
  assert.doesNotMatch(invalid, /\[\[choice:/);
});

test('explanations render only the selected solution and never fall back', () => {
  const en = render(Explanation, {
    question: { ...questions[0], e: 'English explanation marker' },
  });
  const viQuestion = { ...questions[0], e: 'Vietnamese explanation marker' };
  const vi = render(Explanation, { question: viQuestion });

  assert.match(en, /English explanation marker/);
  assert.doesNotMatch(en, /Vietnamese explanation marker/);
  assert.match(vi, /Vietnamese explanation marker/);
  assert.doesNotMatch(vi, /English explanation marker/);
  const missing = render(Explanation, {
    question: { ...questions[0], e: undefined, missingExplanation: true },
  });
  assert.match(missing, /Chưa có lời giải bằng ngôn ngữ này/);
  assert.doesNotMatch(missing, /English explanation marker|Multi-answer explanation/);
  const feedback = render(Feedback, { question: viQuestion, selected: ['a'] });
  assert.match(feedback, /Vietnamese explanation marker/);
  assert.doesNotMatch(feedback, /English explanation marker/);
});

test('revealed questions without explanations have a compact localized empty state', () => {
  for (const e of [undefined, '', '   ']) {
    const question = { ...questions[1], e };
    const explanation = render(Explanation, { question });
    assert.match(explanation, /data-explanation-empty="true"/);
    assert.match(explanation, /Chưa có lời giải bằng ngôn ngữ này/);
    assert.doesNotMatch(explanation, /answer-tip|Multi-answer explanation/);
    const feedback = feedbackHTML(question, ['d']);
    assert.match(feedback, /Đáp án đúng:/);
    assert.match(feedback, /data-explanation-empty="true"/);
  }
  assert.match(correct, /data-explanation-empty="true"/);
  assert.doesNotMatch(questionHTML(questions[1], 1, { mode: 'exam' }), /data-explanation-empty/);
});

test('explanation loading and errors do not appear as missing content', () => {
  const question = { ...questions[1], missingExplanation: true };
  const loading = render(Explanation, { question, loading: true });
  assert.match(loading, /Đang tải giải thích/);
  assert.doesNotMatch(loading, /data-explanation-empty/);
  const failed = render(Explanation, { question, error: new Error('offline') });
  assert.match(failed, /Không thể tải giải thích/);
  assert.doesNotMatch(failed, /data-explanation-empty/);
});

test('bilingual question renders English first and one selectable option per stable key', () => {
  const question = {
    ...questions[0],
    translation: {
      q: 'Vietnamese stem',
      choices: { c: 'Vietnamese C', a: 'Vietnamese A', b: 'Vietnamese B' },
    },
  };
  const html = questionHTML(displayedQuestion(question, EXM), 1, {
    mode: 'learn',
    selected: ['a'],
  });
  assert.match(html, /Multiple answer[^]*question-translation[^]*Vietnamese stem/);
  assert.match(html, /data-opt="c"[^]*Gamma[^]*choice-translation[^]*Vietnamese C/);
  assert.equal((html.match(/data-opt=/g) || []).length, 3);
  assert.equal((html.match(/choice-translation/g) || []).length, 3);
});
