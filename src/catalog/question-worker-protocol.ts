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
