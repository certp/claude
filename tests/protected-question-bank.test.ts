import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { protectQuestionBank } from '../scripts/protect-question-bank';
import { openProtectedBank } from '../src/catalog/protected-question-bank';

const origin = 'https://example.com';
const source = {
  qs: [
    {
      id: 'one',
      topic: 'd1',
      m: 1,
      q: 'Synthetic question one.',
      o: [{ k: 'a', h: 'Yes' }],
      a: ['a'],
    },
    {
      id: 'two',
      topic: 'd2',
      m: 1,
      q: 'Synthetic question two.',
      o: [{ k: 'b', h: 'No' }],
      a: ['b'],
    },
  ],
};

test('each question is independently encrypted and only the requested record is decoded', async () => {
  const bank = protectQuestionBank(JSON.stringify(source), 'ccaf', origin);
  const second = protectQuestionBank(JSON.stringify(source), 'ccaf', origin);
  assert.notEqual(bank.key, second.key);
  assert.notEqual(bank.records[0].iv, bank.records[1].iv);
  assert.ok(!JSON.stringify(bank).includes(source.qs[0].q));
  const bytes = Buffer.from(bank.records[1].payload, 'base64');
  bytes[0] ^= 1;
  bank.records[1].payload = bytes.toString('base64');
  const reader = await openProtectedBank(bank, 'ccaf', origin);
  assert.deepEqual(await reader.read('one'), source.qs[0]);
  await assert.rejects(reader.read('two'));
  assert.deepEqual(
    reader.metadata.map(({ id }) => id),
    ['one', 'two'],
  );
});

test('protected records reject copied origins, file URLs, wrong certificate and tampering', async () => {
  const bank = protectQuestionBank(JSON.stringify(source), 'ccaf', origin);
  await assert.rejects(openProtectedBank(bank, 'ccaf', 'https://other.example'));
  await assert.rejects(openProtectedBank(bank, 'ccaf', 'null'));
  const wrong = await openProtectedBank(bank, 'ccao', origin);
  await assert.rejects(wrong.read('one'));
  bank.records[0].meta.topic = 'd9';
  const tampered = await openProtectedBank(bank, 'ccaf', origin);
  await assert.rejects(tampered.read('one'));
});
