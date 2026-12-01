import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { BLUEPRINTS } from '../src/catalog/certificates.ts';
import { loadSourceQuestionBank } from '../src/catalog/question-bank.ts';
import { MEMORY_CERTS } from '../src/memory/ledger.ts';

test('Professional practice bank preserves source IDs, choice keys and domain membership', async () => {
  const bank = await loadSourceQuestionBank('ccap');
  assert.equal(bank.qs.length, 113);
  assert.equal(Object.keys(bank.byId).length, 113);
  assert.equal(bank.qs.filter((q) => q.m === 2).length, 45);
  assert.equal(bank.qs.filter((q) => q.m === 1).length, 68);
  assert.deepEqual(
    BLUEPRINTS.ccap.domains.map((d) => bank.qs.filter((q) => q.topic === d.id).length),
    [9, 9, 15, 16, 25, 21, 18],
  );
  assert.equal(bank.qs.filter((q) => q.v?.e?.includes('bị cắt ngắn')).length, 112);
  assert.equal(BLUEPRINTS.ccap.items, 63);
  assert.deepEqual(
    BLUEPRINTS.ccap.domains.map((d) => d.weight),
    [17, 13, 19, 16, 14, 14, 7],
  );
  assert.match(BLUEPRINTS.ccap.source, /1794946331/);
  assert.equal(bank.qs.filter((q) => q.qualityFlags?.includes('content')).length, 9);
  assert.ok(bank.qs.every((q) => BLUEPRINTS.ccap.domains.some((d) => d.id === q.topic)));
  assert.deepEqual(MEMORY_CERTS, ['ccaf', 'ccao', 'ccdf', 'ccap']);
  for (const q of bank.qs) {
    assert.equal(q.a.length, q.m);
    assert.equal(q.o.length, q.m === 2 ? 5 : 4);
    assert.equal(new Set(q.o.map((o) => o.k)).size, q.o.length);
    assert.ok(q.a.every((key) => q.o.some((o) => o.k === key)));
    assert.equal(q.v?.o.length, q.o.length);
    assert.ok(q.e?.includes('Source answer not independently verified'));
    assert.ok(q.v?.e?.includes('chưa được kiểm chứng độc lập'));
    assert.ok(q.e?.includes('Key takeaway:'));
    assert.ok(q.v?.e?.includes('Ghi nhớ:'));
    assert.ok(!q.e?.includes('Ghi nhớ:'));
    assert.ok(!q.v?.e?.includes('Key takeaway:'));
    if (q.qualityFlags?.includes('content')) {
      assert.ok(q.e?.includes('The question is incomplete'));
      assert.ok(q.v?.e?.includes('Đề thiếu dữ kiện'));
    }
  }
  for (const id of ['ccarp-q105', 'ccarp-q108', 'ccarp-q109']) {
    assert.equal(bank.byId[id], undefined);
  }
});
