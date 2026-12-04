import { produce } from 'immer';

import { toggleSel } from '#/catalog/question-format.ts';
import type { ExamSession, LearnSession, QuestionBank } from '#/catalog/types.ts';
import type { SessionAction } from '#/core/session-store.ts';

export type QuestionActions = {
  navigate: (idx: number) => boolean;
  selectAnswer: (key: string) => void;
};

// Bind domain operations to the session owner, not to a render-time snapshot.
export function createQuestionActions<T extends LearnSession | ExamSession>(
  bank: QuestionBank,
  update: (action: SessionAction<T>) => boolean,
  reveal = false,
): QuestionActions {
  return {
    navigate(idx) {
      return update((state) => {
        if ('phase' in state && state.phase !== 'run') return null;
        const ids = 'order' in state ? state.order : state.ids;

        return idx >= 0 && idx < ids.length ? { ...state, idx } : null;
      });
    },
    selectAnswer(key) {
      update((state) => {
        if ('phase' in state && state.phase !== 'run') return null;
        const ids = 'order' in state ? state.order : state.ids;
        const id = ids[state.idx];
        if (!id || reveal || ('checked' in state && state.checked[id])) return null;
        return produce(state, (draft: LearnSession | ExamSession) => {
          if ('ans' in draft) draft.ans[id] = toggleSel(bank.byId[id], draft.ans[id] || [], key);
        });
      });
    },
  };
}
