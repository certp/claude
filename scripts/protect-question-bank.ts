import { createCipheriv, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { normalizePath, type Plugin } from 'vite';

import { CERTS } from '../src/catalog/certificates';
import {
  BANK_FORMAT,
  bankContext,
  type ProtectedQuestionBank,
} from '../src/catalog/protected-question-bank';
import type { CertId, Question } from '../src/catalog/types';

export function protectQuestionBank(
  source: string,
  cert: CertId,
  origin: string,
): ProtectedQuestionBank {
  const key = randomBytes(32);
  const { qs } = JSON.parse(source) as { qs: Question[] };
  const records = qs.map((question) => {
    const meta = {
      id: question.id,
      topic: question.topic,
      m: question.m,
      keys: question.o.map(({ k }) => k),
    };
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(bankContext(cert, origin, meta));
    const ciphertext = Buffer.concat([
      cipher.update(gzipSync(JSON.stringify(question))),
      cipher.final(),
    ]);

    return {
      meta,
      iv: iv.toString('base64'),
      payload: Buffer.concat([ciphertext, cipher.getAuthTag()]).toString('base64'),
    };
  });

  return { format: BANK_FORMAT, origin, key: key.toString('base64'), records };
}

export function protectedQuestionBankPlugin(): Plugin {
  const origin = process.env.QUESTION_BANK_ORIGIN ?? '';
  if (origin && (!/^https?:\/\//.test(origin) || new URL(origin).origin !== origin)) {
    throw new Error('QUESTION_BANK_ORIGIN must be an HTTP(S) origin without a path.');
  }
  const banks = new Map(
    CERTS.map(({ id }) => [
      normalizePath(fileURLToPath(new URL('../data/' + id + '.json', import.meta.url))),
      id,
    ]),
  );

  return {
    name: 'protected-question-bank',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      const cert = banks.get(id);
      if (!cert) return;

      return JSON.stringify(protectQuestionBank(readFileSync(id, 'utf8'), cert, origin));
    },
  };
}
