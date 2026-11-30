import type { PracticeMode, QuestionBank } from '../catalog/types';
import { loadLearn } from '../learn/learn-session';
import { loadExam } from '../exam/exam-session';
import { createSessionStore } from './session-store';
import { KEY, LS } from './storage';

export function createPracticeSession(bank: QuestionBank, mode: PracticeMode) {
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
