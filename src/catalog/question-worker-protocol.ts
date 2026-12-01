import type { Answers, CertId, QuestionGrades, QuestionMetadata, QuestionView } from './types';

export type WorkerRequest =
  | { cert: CertId; operation: 'metadata' }
  | { cert: CertId; operation: 'question'; id: string; reveal: boolean }
  | { cert: CertId; operation: 'grade'; answers: Answers };

export type WorkerValue = QuestionMetadata[] | QuestionView | QuestionGrades;

export type WorkerMessage = (WorkerRequest & { requestId: number }) | { cancel: number };

export type WorkerResponse =
  | { requestId: number; value: WorkerValue }
  | { requestId: number; error: string };

export type WorkerCodes = [number, number, number, number];

export type WireMessage =
  | [number, number]
  | [number, number, CertId]
  | [number, number, CertId, string, boolean]
  | [number, number, CertId, Answers];

declare const __QUESTION_WORKER_CODES__: WorkerCodes;

export function workerCodec(codes: WorkerCodes) {
  const [metadata, question, grade, cancel] = codes;
  if (new Set(codes).size !== 4) throw new Error('Duplicate worker opcode');

  return {
    encode(message: WorkerMessage): WireMessage {
      if ('cancel' in message) return [cancel, message.cancel];
      const { requestId, cert } = message;
      switch (message.operation) {
        case 'metadata':
          return [metadata, requestId, cert];
        case 'question':
          return [question, requestId, cert, message.id, message.reveal];
        case 'grade':
          return [grade, requestId, cert, message.answers];
      }
    },
    decode(message: WireMessage): WorkerMessage {
      const [op, requestId, cert, data, reveal] = message;
      if (!Number.isSafeInteger(requestId)) throw new Error('Invalid worker request ID');
      if (op === cancel && message.length === 2) return { cancel: requestId };
      if (!cert || !['ccaf', 'ccao', 'ccdf', 'ccap'].includes(cert))
        throw new Error('Invalid certificate');
      if (op === metadata && message.length === 3)
        return { requestId, cert, operation: 'metadata' };
      if (
        op === question &&
        typeof data === 'string' &&
        typeof reveal === 'boolean' &&
        message.length === 5
      )
        return { requestId, cert, operation: 'question', id: data, reveal };
      if (op === grade && data && typeof data === 'object' && message.length === 4)
        return { requestId, cert, operation: 'grade', answers: data };

      throw new Error('Unsupported worker request');
    },
  };
}

export const wire = workerCodec(
  typeof __QUESTION_WORKER_CODES__ === 'undefined' ? [1, 2, 3, 4] : __QUESTION_WORKER_CODES__,
);
