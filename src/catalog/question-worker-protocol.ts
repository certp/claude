import { isCopyRequest, isSurfaceRequest } from './question-surface';
import type { PresentationRequest, QuestionPresentation, SurfaceFrame } from './question-surface';
import type {
  Answers,
  CertId,
  DisplayLanguage,
  QuestionGrades,
  QuestionMetadata,
  QuestionView,
} from './types';

export type WorkerRequest =
  | { cert: CertId; operation: 'metadata'; language?: DisplayLanguage }
  | {
      cert: CertId;
      operation: 'question';
      id: string;
      reveal: boolean;
      language?: DisplayLanguage;
      explanationLanguage?: DisplayLanguage;
      presentation?: PresentationRequest;
    }
  | { cert: CertId; operation: 'grade'; answers: Answers };

export type WorkerValue =
  | QuestionMetadata[]
  | QuestionView
  | QuestionGrades
  | QuestionPresentation
  | SurfaceFrame
  | string;

export type WorkerMessage = (WorkerRequest & { requestId: number }) | { cancel: number };

export type WorkerResponse =
  | { requestId: number; value: WorkerValue }
  | { requestId: number; error: string };

export type WorkerCodes = [number, number, number, number];

export type WireMessage =
  | [number, number]
  | [number, number, CertId]
  | [number, number, CertId, DisplayLanguage]
  | [number, number, CertId, string, boolean, DisplayLanguage?, DisplayLanguage?]
  | [number, number, CertId, Answers]
  | [
      number,
      number,
      CertId,
      string,
      boolean,
      DisplayLanguage,
      DisplayLanguage | undefined,
      PresentationRequest,
    ];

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
          return message.language
            ? [metadata, requestId, cert, message.language]
            : [metadata, requestId, cert];
        case 'question':
          if (message.presentation)
            return [
              question,
              requestId,
              cert,
              message.id,
              message.reveal,
              message.language ?? 'en',
              message.explanationLanguage,
              message.presentation,
            ];
          return message.language
            ? message.reveal && message.explanationLanguage
              ? [
                  question,
                  requestId,
                  cert,
                  message.id,
                  message.reveal,
                  message.language,
                  message.explanationLanguage,
                ]
              : [question, requestId, cert, message.id, message.reveal, message.language]
            : [question, requestId, cert, message.id, message.reveal];
        case 'grade':
          return [grade, requestId, cert, message.answers];
      }
    },
    decode(message: WireMessage): WorkerMessage {
      if (!Array.isArray(message)) throw new Error('Invalid worker message');
      const [op, requestId, cert, data, reveal, language, explanationLanguage, presentation] =
        message;
      if (!Number.isSafeInteger(requestId)) throw new Error('Invalid worker request ID');
      if (op === cancel && message.length === 2) return { cancel: requestId };
      if (!cert || !['ccaf', 'ccao', 'ccdf', 'ccap'].includes(cert))
        throw new Error('Invalid certificate');
      if (op === metadata && message.length === 3)
        return { requestId, cert, operation: 'metadata' };
      if (op === metadata && message.length === 4 && (data === 'en' || data === 'vi' || data === 'ja'))
        return { requestId, cert, operation: 'metadata', language: data };
      if (
        op === question &&
        typeof data === 'string' &&
        typeof reveal === 'boolean' &&
        (message.length === 5 ||
          (message.length === 6 && (language === 'en' || language === 'vi' || language === 'ja')) ||
          (message.length === 8 &&
            (language === 'en' || language === 'vi' || language === 'ja') &&
            (explanationLanguage === undefined ||
              explanationLanguage === 'en' ||
              explanationLanguage === 'vi' ||
              explanationLanguage === 'ja') &&
            (reveal || explanationLanguage === undefined) &&
            (presentation === 'presentation' ||
              isSurfaceRequest(presentation) ||
              (isCopyRequest(presentation) &&
                (presentation.copy === 'question' ? !reveal : reveal)))) ||
          (message.length === 7 &&
            reveal &&
            (language === 'en' || language === 'vi' || language === 'ja') &&
            (explanationLanguage === 'en' || explanationLanguage === 'vi' || explanationLanguage === 'ja')))
      )
        return {
          requestId,
          cert,
          operation: 'question',
          id: data,
          reveal,
          ...(language ? { language } : {}),
          ...(explanationLanguage ? { explanationLanguage } : {}),
          ...(presentation ? { presentation } : {}),
        };
      if (op === grade && data && typeof data === 'object' && message.length === 4)
        return { requestId, cert, operation: 'grade', answers: data };

      throw new Error('Unsupported worker request');
    },
  };
}

export const wire = workerCodec(
  typeof __QUESTION_WORKER_CODES__ === 'undefined' ? [1, 2, 3, 4] : __QUESTION_WORKER_CODES__,
);
