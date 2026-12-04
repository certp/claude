import type { QuestionBank, LearnSession } from '#/catalog/types.ts';
import { KEY, LS } from '#/core/storage.ts';
import { recoverMemorySession } from '#/memory/session-journal.ts';

import { restoreLearningRound } from './learning-round.ts';

export { selectedDomains, selectedMemoryFilters } from './learning-round.ts';

export function loadLearn(bank: QuestionBank): LearnSession {
  const key = KEY(bank.cert, 'learn');
  const saved = recoverMemorySession(key, LS.get<LearnSession>(key));
  const round = restoreLearningRound(bank, saved);
  LS.set(key, round);

  return round;
}
