import type { PracticeMode, QuestionBank, LearnSession, ExamSession } from '#/catalog/types.ts';
import { createSessionStore, type SessionStore } from '#/core/session-store.ts';
import { KEY, LS } from '#/core/storage.ts';
import { loadExam } from '#/exam/exam-session.ts';
import { loadLearn } from '#/learn/learn-session.ts';

type PracticeSession =
  | { mode: 'learn'; store: SessionStore<LearnSession> }
  | { mode: 'exam'; store: SessionStore<ExamSession> };

export function createPracticeSession(bank: QuestionBank, mode: PracticeMode): PracticeSession {
  const key = KEY(bank.cert, mode);

  return mode === 'learn'
    ? {
        mode,
        store: createSessionStore(
          () => loadLearn(bank),
          (next) => LS.set(key, next),
        ),
      }
    : {
        mode,
        store: createSessionStore(
          () => loadExam(bank),
          (next) => LS.set(key, next),
        ),
      };
}
