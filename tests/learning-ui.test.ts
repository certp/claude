import assert from 'node:assert/strict';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'vite-plus/test';

import type { QuestionBank } from '../src/catalog/types';
import { LearnProgressPanel } from '../src/learn/LearnProgressPanel';
import { emptyMemoryLedger } from '../src/memory/ledger';
import { MemoryTag } from '../src/memory/MemoryTag';
import { buildMemoryIndex } from '../src/memory/statistics';
import { MemoryContext } from '../src/memory/useMemory';

const now = 1700000000000;
const bank: QuestionBank = { cert: 'ccaf', qs: [], byId: {} };
const empty = { index: buildMemoryIndex(emptyMemoryLedger()), error: false, now };

test('learning progress renders both segments and accessible counts, including empty rounds', () => {
  for (const n of [10, 0]) {
    const ok = n ? 1 : 0;
    const ko = n ? 1 : 0;
    const model = {
      s: {
        order: [],
        idx: 0,
        ans: {},
        checked: {},
        shuffle: false,
        optionOrders: null,
        retry: !!n,
      },
      st: { ok, ko, left: n - ok - ko },
      n,
      setExamDeadline: () => {},
      exit: () => {},
    };
    const html = renderToStaticMarkup(
      createElement(
        MemoryContext.Provider,
        { value: empty },
        createElement(LearnProgressPanel, { bank, model }),
      ),
    );
    assert.equal((html.match(/class="[^"]*\bstats\b[^"]*"/g) ?? []).length, 1);
    assert.match(html, /Thi khi nào/);
    assert.doesNotMatch(html, /exam-risk-review/);
    assert.match(html, /id="memory-overview"/);
    assert.match(html, /role="progressbar"/);
    assert.ok(html.includes('aria-valuenow="' + (n ? 20 : 0) + '"'));
    const label = n ? '2/10 đã học, đúng 1, sai 1, còn 8' : '0/0 đã học, đúng 0, sai 0, còn 0';
    assert.ok(html.includes('aria-valuetext="' + label + '"'));
    for (const outcome of ['correct', 'incorrect']) {
      assert.match(
        html,
        new RegExp('data-progress="' + outcome + '"[^>]*style="width:' + (n ? 10 : 0) + '%"'),
      );
    }
    assert.equal(html.includes('id="btn-retry-exit"'), !!n);
    assert.doesNotMatch(html, /id="memory-review-(due|focus)"|NaN/);
  }
});

test('memory tag reflects history and exam readiness without relying on navigation', () => {
  const events = [40, 30, 0].map((minutes, i) => ({
    id: 'review-' + i,
    cert: 'ccaf' as const,
    questionId: '1',
    correct: true,
    at: now - minutes * 60_000,
    mode: 'learn' as const,
  }));
  const snapshot = { ...empty, index: buildMemoryIndex({ ...emptyMemoryLedger(), events }) };

  const render = (value: typeof empty, deadline?: number) =>
    renderToStaticMarkup(
      createElement(
        MemoryContext.Provider,
        { value },
        createElement(MemoryTag, { cert: 'ccaf', id: '1', deadline }),
      ),
    );

  assert.match(render(empty), /Đúng 0/);
  assert.match(render(snapshot, now + 3_600_000), /Dự kiến nhớ đến giờ thi/);
  assert.match(render(snapshot, now + 72 * 3_600_000), /Cần ôn trước thi/);
  assert.match(render(snapshot), /Đúng 3/);
  assert.match(render({ ...empty, error: true }), /Không đọc được thống kê/);
});
