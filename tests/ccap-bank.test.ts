import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { BLUEPRINTS } from '#/catalog/certificates.ts';
import { loadSourceQuestionBank } from '#/catalog/question-bank.ts';
import { resolveChoiceReferences } from '#/catalog/question-format.ts';
import { MEMORY_CERTS } from '#/memory/ledger.ts';

import { auditQuestion, createAuditBank } from './source-bank.ts';

test('Professional practice bank preserves source IDs, choice keys and domain membership', async () => {
  const source = await loadSourceQuestionBank('ccap');
  const bank = createAuditBank(
    'ccap',
    source.qs.map((record) => auditQuestion(record, 'en')),
  );
  assert.equal(bank.qs.length, 113);
  assert.equal(Object.keys(bank.byId).length, 113);
  assert.equal(bank.qs.filter((q) => q.m === 2).length, 45);
  assert.equal(bank.qs.filter((q) => q.m === 1).length, 68);
  assert.deepEqual(
    BLUEPRINTS.ccap.domains.map((d) => bank.qs.filter((q) => q.topic === d.id).length),
    [9, 9, 15, 16, 25, 21, 18],
  );
  assert.equal(BLUEPRINTS.ccap.items, 63);
  assert.deepEqual(
    BLUEPRINTS.ccap.domains.map((d) => d.weight),
    [17, 13, 19, 16, 14, 14, 7],
  );
  assert.match(BLUEPRINTS.ccap.source, /1794946331/);
  // The reviewed v7.3.14 source correction restored all nine missing contexts.
  assert.equal(bank.qs.filter((q) => q.qualityFlags?.includes('content')).length, 0);
  assert.ok(bank.qs.every((q) => BLUEPRINTS.ccap.domains.some((d) => d.id === q.topic)));
  assert.deepEqual(MEMORY_CERTS, ['ccaf', 'ccao', 'ccdf', 'ccap']);
  for (const q of bank.qs) {
    assert.equal(q.a.length, q.m);
    assert.equal(q.o.length, q.m === 2 ? 5 : 4);
    assert.equal(new Set(q.o.map((o) => o.k)).size, q.o.length);
    assert.ok(q.a.every((key) => q.o.some((o) => o.k === key)));
    assert.equal(q.v?.o.length, q.o.length);
  }
  for (const id of ['ccarp-q105', 'ccarp-q108', 'ccarp-q109']) {
    assert.equal(bank.byId[id], undefined);
  }
});

test('every normalized explanation resolves against every rotation of its options', async () => {
  for (const cert of ['ccaf', 'ccao', 'ccap', 'ccdf'] as const) {
    const bank = await loadSourceQuestionBank(cert);
    for (const question of bank.qs) {
      for (const [locale, { html: explanation }] of Object.entries(question.explanations)) {
        // Explanation locales are optional. Validate only supplied content, not a fallback.
        let references: RegExpMatchArray[] = [];
        if (cert === 'ccap') {
          assert.ok(explanation, 'Professional explanation must contain HTML');
          // Legacy source-derived explanations retain their provenance disclaimer.
          // Independently rewritten mini-lessons use the skill's four heading sections.
          if (!explanation.includes('<h3>')) {
            assert.match(
              explanation,
              locale === 'en'
                ? /not (?:been )?independently verified/
                : /chưa được (?:kiểm chứng|xác minh) độc lập/,
            );
          }
          // Support both legacy paragraph labels and the skill's heading markup.
          // Section order and stable choice coverage matter, not translated heading wording.
          const sections = explanation
            .split(/<p><strong>[^<]+:<\/strong>|<h3>[^<]+<\/h3>/)
            .slice(1);
          assert.equal(sections.length, 4, 'Missing explanation section');
          assert.ok(
            sections.every((section) => section.replace(/<[^>]*>/g, '').trim()),
            'Empty explanation section',
          );
          references = [...sections[1].matchAll(/\[\[choices?:([A-Za-z0-9_,-]+)\]\]/g)];
          const keys = references.flatMap((reference) => reference[1].split(','));
          assert.deepEqual([...new Set(keys)].sort(), [...question.correctChoiceIds].sort());
          const distractorKeys = [
            ...sections[2].matchAll(/\[\[choices?:([A-Za-z0-9_,-]+)\]\]/g),
          ].flatMap((reference) => reference[1].split(','));
          assert.ok(
            question.choiceIds.every(
              (key) => question.correctChoiceIds.includes(key) || distractorKeys.includes(key),
            ),
            'Missing distractor reasoning',
          );
        }
        if (!explanation?.includes('[[choice')) {
          assert.notEqual(cert, 'ccap', 'Professional explanation must reference its answer');
          continue;
        }
        for (let i = 0; i < question.choiceIds.length; i++) {
          const options = [...question.choiceIds.slice(i), ...question.choiceIds.slice(0, i)];
          const rendered = resolveChoiceReferences(
            explanation,
            options.map((k) => ({ k })),
          );
          assert.ok(rendered !== null, 'Invalid authored choice reference');
          assert.doesNotMatch(rendered, /\[\[choices?:/);
          if (cert === 'ccap') {
            const expected = options.flatMap((option, j) =>
              question.correctChoiceIds.includes(option) ? [String.fromCharCode(65 + j)] : [],
            );
            const displayed = references
              .flatMap((reference) =>
                (
                  resolveChoiceReferences(
                    reference[0],
                    options.map((k) => ({ k })),
                  ) ?? ''
                ).split(', '),
              )
              .sort();
            assert.deepEqual([...new Set(displayed)], expected, 'Displayed answer mismatch');
          }
        }
      }
    }
  }
});
