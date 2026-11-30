import type { PracticeMode, QuestionBank, LearnSession, ExamSession } from '../catalog/types';
import { loadExam } from '../exam/exam-session';
import { loadLearn } from '../learn/learn-session';
import { createSessionStore, type SessionStore } from './session-store';
import { KEY, LS } from './storage';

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
