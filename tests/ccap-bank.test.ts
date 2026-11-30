import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { BLUEPRINTS } from '../src/catalog/certificates.ts';
import { loadQuestionBank } from '../src/catalog/question-bank.ts';
import { MEMORY_CERTS } from '../src/memory/ledger.ts';

test('Professional practice bank preserves source IDs, choice keys and set membership', async () => {
  const bank = await loadQuestionBank('ccap');
  assert.equal(bank.qs.length, 113);
  assert.equal(Object.keys(bank.byId).length, 113);
  assert.equal(bank.qs.filter((q) => q.m === 2).length, 45);
  assert.equal(bank.qs.filter((q) => q.m === 1).length, 68);
  assert.deepEqual(
    BLUEPRINTS.ccap.domains.map((d) => bank.qs.filter((q) => q.topic === d.id).length),
    [20, 20, 20, 20, 20, 13],
  );
  assert.equal(bank.qs.filter((q) => q.e?.includes('bị cắt ngắn')).length, 112);
  assert.equal(BLUEPRINTS.ccap.source, '');
  assert.deepEqual(MEMORY_CERTS, ['ccaf', 'ccao', 'ccdf', 'ccap']);
  for (const q of bank.qs) {
    assert.equal(q.a.length, q.m);
    assert.equal(q.o.length, q.m === 2 ? 5 : 4);
    assert.equal(new Set(q.o.map((o) => o.k)).size, q.o.length);
    assert.ok(q.a.every((key) => q.o.some((o) => o.k === key)));
    assert.equal(q.v?.o.length, q.o.length);
    assert.ok(q.e?.includes('chưa được kiểm chứng độc lập'));
  }
  for (const id of ['ccarp-q105', 'ccarp-q108', 'ccarp-q109']) {
    assert.equal(bank.byId[id], undefined);
  }
});
