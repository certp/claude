import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { protectQuestionBank } from '../scripts/protect-question-bank';
import { openProtectedBank } from '../src/catalog/protected-question-bank';

const origin = 'https://example.com';
const mask = Buffer.alloc(32, 7).toString('base64');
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
  const bank = protectQuestionBank(JSON.stringify(source), 'ccaf', origin, mask);
  const second = protectQuestionBank(JSON.stringify(source), 'ccaf', origin, mask);
  assert.notEqual(bank.share, second.share);
  assert.notEqual(bank.bytes, second.bytes);
  assert.ok(!JSON.stringify(bank).includes(source.qs[0].q));
  const bytes = Buffer.from(bank.bytes, 'base64');
  bytes[bank.index[1][4] + 12] ^= 1;
  bank.bytes = bytes.toString('base64');
  const reader = await openProtectedBank(bank, 'ccaf', origin, mask);
  assert.deepEqual(await reader.read('one'), source.qs[0]);
  await assert.rejects(reader.read('two'));
  assert.deepEqual(
    reader.metadata.map(({ id }) => id),
    ['one', 'two'],
  );
});

test('protected records reject copied origins, file URLs, wrong certificate and tampering', async () => {
  const bank = protectQuestionBank(JSON.stringify(source), 'ccaf', origin, mask);
  await assert.rejects(openProtectedBank(bank, 'ccaf', 'https://other.example', mask));
  await assert.rejects(openProtectedBank(bank, 'ccaf', 'null', mask));
  const wrong = await openProtectedBank(bank, 'ccao', origin, mask);
  await assert.rejects(wrong.read('one'));
  bank.index[0][1] = 'd9';
  const tampered = await openProtectedBank(bank, 'ccaf', origin, mask);
  await assert.rejects(tampered.read('one'));
});
