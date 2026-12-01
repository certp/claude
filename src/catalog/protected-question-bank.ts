import type { CertId, Question } from './types';

export const BANK_FORMAT = 'aes-256-gcm+gzip-question-v2';

export type QuestionMetadata = Pick<Question, 'id' | 'topic' | 'm'> & {
  keys: string[];
};

export interface ProtectedQuestionRecord {
  meta: QuestionMetadata;
  iv: string;
  payload: string;
}

export interface ProtectedQuestionBank {
  format: typeof BANK_FORMAT;
  origin: string;
  key: string;
  records: ProtectedQuestionRecord[];
}

function decodeBase64(value: string) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

export function bankContext(cert: CertId, origin: string, meta: QuestionMetadata) {
  return new TextEncoder().encode(JSON.stringify([BANK_FORMAT, cert, origin, meta]));
}

export async function openProtectedBank(
  bank: ProtectedQuestionBank,
  cert: CertId,
  origin = globalThis.location?.origin,
) {
  if (
    bank.format !== BANK_FORMAT ||
    !origin ||
    !/^https?:\/\//.test(origin) ||
    (bank.origin && bank.origin !== origin)
  ) {
    throw new Error('Bộ câu hỏi chỉ hoạt động trên trang web được phép.');
  }
  const key = await crypto.subtle.importKey('raw', decodeBase64(bank.key), 'AES-GCM', false, [
    'decrypt',
  ]);
  const records = new Map(bank.records.map((record) => [record.meta.id, record]));
  if (records.size !== bank.records.length) throw new Error('Duplicate question ID');

  return {
    metadata: bank.records.map(({ meta }) => meta),
    async read(id: string): Promise<Question> {
      const record = records.get(id);
      if (!record) throw new Error('Unknown question ID');
      const plaintext = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: decodeBase64(record.iv),
          additionalData: bankContext(cert, bank.origin, record.meta),
        },
        key,
        decodeBase64(record.payload),
      );
      const stream = new Blob([plaintext]).stream().pipeThrough(new DecompressionStream('gzip'));
      const question = (await new Response(stream).json()) as Question;
      if (
        question.id !== record.meta.id ||
        question.topic !== record.meta.topic ||
        question.m !== record.meta.m ||
        JSON.stringify(question.o.map(({ k }) => k)) !== JSON.stringify(record.meta.keys)
      ) {
        throw new Error('Invalid question metadata');
      }

      return question;
    },
  };
}
