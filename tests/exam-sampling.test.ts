import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test, beforeEach, afterEach, vi } from 'vite-plus/test';

import { certById } from '../src/catalog/certificates.ts';
import { BLUEPRINTS } from '../src/catalog/certificates.ts';
import { createQuestionBank } from '../src/catalog/question-bank.ts';
import { startExam, retakeExam } from '../src/exam/exam-actions.ts';
import { ExamIntro } from '../src/exam/ExamIntro.tsx';
import {
  weightedExamQuotas,
  weightedExamIds,
  normalizeExamDomains,
  examSelection,
  examDomainQuotas,
  scopedExamIds,
  balancedExamOrder,
  retryExamIds,
} from '../src/exam/sampling.ts';

beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => null }));
afterEach(() => vi.unstubAllGlobals());
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = Object.fromEntries(
  Object.keys(BLUEPRINTS).map((cert) => [
    cert,
    createQuestionBank(
      cert,
      JSON.parse(readFileSync(join(root, 'data', cert + '.json'), 'utf8')).qs,
    ),
  ]),
);

// For counts c_i, the minimum number of equal adjacent pairs is
// max(0, 2*max(c_i)-n-1). An evenly spread dominant domain also
// achieves the theoretical minimum maximum run length.
function assertBalanced(sequence, message) {
  const counts = new Map();
  let adjacent = 0,
    run = 0,
    longest = 0,
    previous;
  for (const topic of sequence) {
    counts.set(topic, (counts.get(topic) || 0) + 1);
    if (topic === previous) {
      adjacent++;
      run++;
    } else run = 1;
    longest = Math.max(longest, run);
    previous = topic;
  }
  const max = Math.max(0, ...counts.values());
  const minimum = Math.max(0, 2 * max - sequence.length - 1);
  assert.equal(adjacent, minimum, message + ': avoidable same-domain adjacency');
  assert.equal(
    longest,
    Math.ceil(max / (sequence.length - max + 1)),
    message + ': avoidable long domain run',
  );
}

const official = {
  ccaf: [16, 11, 12, 12, 9],
  ccao: [8, 13, 7, 10, 7, 9, 6],
  ccdf: [8, 17, 2, 1, 9, 6, 4, 6],
  ccap: [9, 9, 12, 10, 9, 9, 5],
};

for (const [cert, blueprint] of Object.entries(BLUEPRINTS)) {
  test(`${cert}: configured weighted distribution and randomized samples`, () => {
    assert.ok(
      Math.abs(blueprint.domains.reduce((sum, d) => sum + d.weight, 0) - 100) < 1e-9,
      cert + ': configured weights must total 100%',
    );
    const bank = DATA[cert].qs.filter((q) => q.topic !== 'review');
    const byId = new Map(bank.map((q) => [q.id, q]));
    const pools = Object.fromEntries(
      blueprint.domains.map((d) => [d.id, bank.filter((q) => q.topic === d.id).map((q) => q.id)]),
    );
    const quotas = weightedExamQuotas(cert, blueprint.items, pools);
    assert.deepEqual(
      blueprint.domains.map((d) => quotas[d.id]),
      official[cert],
      cert + ': mock must use the largest-remainder group distribution',
    );
    for (const n of [10, 20, 30, blueprint.items, bank.length]) {
      const expected = weightedExamQuotas(cert, n, pools);
      for (let run = 0; run < 25; run++) {
        const ids = weightedExamIds(DATA[cert], n);
        assert.equal(ids.length, n, cert + ': incorrect sample size');
        assert.equal(new Set(ids).size, n, cert + ': duplicate questions');
        assert.ok(
          ids.every((id) => byId.has(id)),
          cert + ': out-of-scope or nonexistent question was sampled',
        );
        const actual = Object.fromEntries(blueprint.domains.map((d) => [d.id, 0]));
        for (const id of ids) actual[byId.get(id).topic]++;
        assert.deepEqual(actual, expected, cert + ': weighted composition does not match quotas');
        assertBalanced(
          ids.map((id) => byId.get(id).topic),
          cert + ' official ' + n,
        );
      }
    }
  });
}

test('redistributes quotas for depleted domains', () => {
  // A depleted domain must not block the requested total sample size.
  const synthetic = {
    d1: ['x'],
    d2: Array.from({ length: 30 }, (_, i) => String(i)),
    d3: [],
    d4: [],
    d5: [],
  };
  const quotas = weightedExamQuotas('ccaf', 20, synthetic);
  assert.equal(quotas.d1, 1);
  assert.equal(
    Object.values(quotas).reduce((sum, n) => sum + n, 0),
    20,
  );
});

for (const [cert, blueprint] of Object.entries(BLUEPRINTS)) {
  test(`${cert}: all domain combinations, legacy selection and retry ordering`, () => {
    const all = normalizeExamDomains(DATA[cert]);
    const bank = DATA[cert].qs;
    const byId = new Map(bank.map((q) => [q.id, q]));
    assert.deepEqual(
      normalizeExamDomains(DATA[cert], undefined, all[0]),
      [all[0]],
      'legacy single-domain migration',
    );
    assert.deepEqual(
      normalizeExamDomains(DATA[cert], undefined, ''),
      all,
      'legacy all-domain migration',
    );
    assert.deepEqual(normalizeExamDomains(DATA[cert], []), [], 'explicit empty selection');
    assert.deepEqual(normalizeExamDomains(DATA[cert], ['invalid']), all, 'stale domain migration');
    assert.deepEqual(
      normalizeExamDomains(DATA[cert], [all[1], all[0], all[1], 'invalid']),
      all.slice(0, 2),
    );
    const empty = examSelection(DATA[cert], []);
    assert.equal(empty.total, 0);
    assert.deepEqual(scopedExamIds(cert, 10, empty), []);

    const renderIntro = (domains) =>
      renderToStaticMarkup(
        React.createElement(ExamIntro, {
          cert: certById(cert),
          bank: DATA[cert],
          session: { phase: 'intro', domains },
        }),
      );

    const emptyMarkup = renderIntro([]);
    assert.doesNotMatch(
      emptyMarkup,
      /<button\b(?=[^>]*\sdata-exam-domain="([^"]+)")(?=[^>]*\saria-pressed="true")[^>]*>/,
    );
    assert.match(emptyMarkup, /<button\b(?=[^>]*\sid="btn-start")(?=[^>]*\sdisabled="")[^>]*>/);
    assert.equal(startExam(DATA[cert], { phase: 'intro', domains: [] }), null);
    assert.deepEqual(retakeExam(cert, { phase: 'result', domains: [all[0]], size: '10' }), {
      phase: 'intro',
      domains: [all[0]],
      size: '10',
    });
    for (let mask = 1; mask < 1 << all.length; mask++) {
      const selected = all.filter((_, i) => mask & (1 << i));
      const scope = examSelection(DATA[cert], selected);
      const markup = renderIntro(scope.domains);
      const selectedDomains = Array.from(
        markup.matchAll(
          /<button\b(?=[^>]*\sdata-exam-domain="([^"]+)")(?=[^>]*\saria-pressed="true")[^>]*>/g,
        ),
        (match) => match[1],
      );
      assert.deepEqual(selectedDomains, selected);
      for (const requested of [10, 20, 30, blueprint.items, scope.total]) {
        const n = Math.min(requested, scope.total);
        const expected = examDomainQuotas(cert, n, scope);
        const ids = scopedExamIds(cert, n, scope);
        assert.equal(ids.length, n);
        assert.equal(new Set(ids).size, n);
        assert.ok(ids.every((id) => selected.includes(byId.get(id).topic)));
        assertBalanced(
          ids.map((id) => byId.get(id).topic),
          cert + ' mixed ' + selected.join('/') + ' ' + n,
        );
        const retry = retryExamIds(DATA[cert], ids);
        assert.deepEqual(new Set(retry), new Set(ids));
        assert.equal(retry.length, ids.length);
        assertBalanced(
          retry.map((id) => byId.get(id).topic),
          cert + ' retry',
        );
        for (const d of blueprint.domains) {
          assert.equal(ids.filter((id) => byId.get(id).topic === d.id).length, expected[d.id]);
        }
        if (!scope.all && n >= selected.length) assert.ok(selected.every((id) => expected[id] > 0));
        if (n === scope.total)
          assert.deepEqual(
            new Set(ids),
            new Set(bank.filter((q) => selected.includes(q.topic)).map((q) => q.id)),
          );
        if (scope.all) assert.deepEqual(expected, weightedExamQuotas(cert, n, scope.pools));
      }
    }
  });
}

test('interleaving is balanced and never mutates input', () => {
  // Exhaustively cover small synthetic distributions (including empty groups,
  // ties, single domains, and heavily skewed mixes). Check exact membership,
  // optimal adjacency/run length, and that caller-owned arrays are not mutated.
  for (let mask = 0; mask < 6 ** 4; mask++) {
    let digits = mask;
    const groups = Array.from({ length: 4 }, (_, i) => {
      const n = digits % 6;
      digits = Math.floor(digits / 6);
      return Array.from({ length: n }, (_, j) => i + ':' + j);
    });
    const snapshot = JSON.stringify(groups);
    const result = balancedExamOrder(groups);
    assert.deepEqual([...result].sort(), groups.flat().sort());
    assert.equal(JSON.stringify(groups), snapshot);
    assertBalanced(
      result.map((id) => id.split(':')[0]),
      'synthetic ' + mask,
    );
  }

  // Deterministically exercise different random choices, avoiding flaky
  // probabilistic assertions while proving the order is not fixed.
  const makeInterleave = (randomize) => (groups) => balancedExamOrder(groups, randomize);

  const groups = [
    ['a1', 'a2'],
    ['b1', 'b2'],
    ['c1', 'c2'],
  ];
  const forward = makeInterleave((xs) => xs.slice())(groups);
  const reverse = makeInterleave((xs) => xs.slice().reverse())(groups);
  assert.notDeepEqual(forward, reverse);
  assertBalanced(
    forward.map((id) => id[0]),
    'forward random choices',
  );
  assertBalanced(
    reverse.map((id) => id[0]),
    'reverse random choices',
  );
});

test('exam start captures the selected question language', () => {
  const session = startExam(DATA.ccaf, { phase: 'intro', size: '10' }, 'en');
  assert.equal(session?.language, 'en');
  assert.equal(session?.ids.length, 10);
});
