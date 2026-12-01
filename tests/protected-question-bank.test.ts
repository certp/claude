import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { protectQuestionBank } from '../scripts/protect-question-bank';
import { decodeProtectedQuestionBank } from '../src/catalog/protected-question-bank';

const origin = 'https://example.com';
const source = { qs: [{ id: 'synthetic-1', q: 'Synthetic question for encryption testing.' }] };

test('protected bank round-trips without embedding plaintext and uses fresh keys and IVs', async () => {
  const bank = protectQuestionBank(JSON.stringify(source), 'ccaf', origin);
  const second = protectQuestionBank(JSON.stringify(source), 'ccaf', origin);
  assert.notEqual(bank.key, second.key);
  assert.notEqual(bank.iv, second.iv);
  assert.ok(!JSON.stringify(bank).includes(source.qs[0].q));
  assert.deepEqual(await decodeProtectedQuestionBank(bank, 'ccaf', origin), source);
});

test('protected bank rejects copied origins, file URLs, wrong certificate and tampering', async () => {
  const bank = protectQuestionBank(JSON.stringify(source), 'ccaf', origin);
  await assert.rejects(decodeProtectedQuestionBank(bank, 'ccaf', 'https://other.example'));
  await assert.rejects(decodeProtectedQuestionBank(bank, 'ccaf', 'null'));
  await assert.rejects(decodeProtectedQuestionBank(bank, 'ccao', origin));
  const bytes = Buffer.from(bank.payload, 'base64');
  bytes[0] ^= 1;
  await assert.rejects(
    decodeProtectedQuestionBank({ ...bank, payload: bytes.toString('base64') }, 'ccaf', origin),
  );
});
