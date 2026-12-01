import type { QuestionMetadata } from './protected-question-bank';
import type { Answers, CertId, Question, QuestionGrades } from './types';

export type WorkerRequest =
  | { cert: CertId; operation: 'metadata' }
  | { cert: CertId; operation: 'question'; id: string; reveal: boolean }
  | { cert: CertId; operation: 'grade'; answers: Answers };

export type WorkerValue = QuestionMetadata[] | Question | QuestionGrades;

export type WorkerResponse =
  | { requestId: number; value: WorkerValue }
  | { requestId: number; error: string };
